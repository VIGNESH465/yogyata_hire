"""Phase 10 service logic for offer lifecycle, expiry sync, locking, and onboarding handoff."""

from __future__ import annotations

from datetime import date
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings, get_settings
from app.models.application import JobApplication
from app.models.enums import (
    ApplicationStatus,
    NotificationEventType,
    OfferStatus,
    OnboardingStatus,
    RecruiterApprovalStatus,
    UserRole,
)
from app.models.job import Job
from app.models.offer import Offer, OfferHistory
from app.models.onboarding import OnboardingRecord
from app.models.user import User
from app.schemas.offer import (
    OfferCreate,
    OfferHistoryResponse,
    OfferResponse,
    OfferUpdate,
)
from app.services.exceptions import (
    AuthorizationError,
    ConflictError,
    NotFoundError,
    ValidationError,
)
from app.services.notification_service import create_notification
from app.utils.datetime_utils import ensure_utc, utc_now

ALLOWED_OFFER_TRANSITIONS: dict[OfferStatus, frozenset[OfferStatus]] = {
    OfferStatus.DRAFT: frozenset({OfferStatus.SENT, OfferStatus.WITHDRAWN}),
    OfferStatus.SENT: frozenset(
        {
            OfferStatus.ACCEPTED,
            OfferStatus.DECLINED,
            OfferStatus.EXPIRED,
            OfferStatus.WITHDRAWN,
        }
    ),
    OfferStatus.ACCEPTED: frozenset(),
    OfferStatus.DECLINED: frozenset(),
    OfferStatus.EXPIRED: frozenset(),
    OfferStatus.WITHDRAWN: frozenset(),
}

TERMINAL_OFFER_STATUSES: frozenset[OfferStatus] = frozenset(
    {
        OfferStatus.ACCEPTED,
        OfferStatus.DECLINED,
        OfferStatus.EXPIRED,
        OfferStatus.WITHDRAWN,
    }
)

ACTIVE_OFFER_STATUSES: frozenset[OfferStatus] = frozenset(
    {
        OfferStatus.DRAFT,
        OfferStatus.SENT,
        OfferStatus.ACCEPTED,
    }
)


def _assert_approved_recruiter(user: User) -> None:
    if user.role != UserRole.RECRUITER:
        raise AuthorizationError("Recruiter access is required.")
    profile = user.recruiter_profile
    if profile is None or profile.approval_status != RecruiterApprovalStatus.APPROVED:
        raise AuthorizationError("Recruiter account must be approved by an administrator.")


def _validate_offer_transition(current_status: OfferStatus, target_status: OfferStatus) -> None:
    if current_status in TERMINAL_OFFER_STATUSES:
        raise ConflictError(
            f"Offer is in terminal '{current_status.value}' status and cannot transition to '{target_status.value}'."
        )
    allowed = ALLOWED_OFFER_TRANSITIONS.get(current_status, frozenset())
    if target_status not in allowed:
        raise ConflictError(
            f"Invalid offer status transition from '{current_status.value}' to '{target_status.value}'."
        )


def _load_offer(db: Session, offer_id: UUID, *, for_update: bool = False) -> Offer:
    stmt = (
        select(Offer)
        .options(
            selectinload(Offer.job).selectinload(Job.recruiter_profile),
            selectinload(Offer.candidate),
            selectinload(Offer.history),
        )
        .execution_options(populate_existing=True)
        .where(Offer.id == offer_id)
    )
    if for_update:
        stmt = stmt.with_for_update()
    offer = db.execute(stmt).scalar_one_or_none()
    if offer is None:
        raise NotFoundError("Offer not found.")
    return offer


def _load_application_locked(db: Session, application_id: UUID) -> JobApplication:
    application = db.execute(
        select(JobApplication)
        .options(
            selectinload(JobApplication.job).selectinload(Job.recruiter_profile),
            selectinload(JobApplication.candidate),
        )
        .execution_options(populate_existing=True)
        .where(JobApplication.id == application_id)
        .with_for_update()
    ).scalar_one_or_none()
    if application is None:
        raise NotFoundError("Application not found.")
    return application


def _record_history(
    db: Session,
    *,
    offer: Offer,
    from_status: str | None,
    to_status: OfferStatus,
    changed_by_user_id: UUID | None,
    note: str | None = None,
) -> None:
    db.add(
        OfferHistory(
            offer_id=offer.id,
            from_status=from_status,
            to_status=to_status.value,
            changed_by_user_id=changed_by_user_id,
            note=note,
        )
    )


def _sync_expiry_if_needed(db: Session, offer: Offer, *, commit: bool = True) -> bool:
    """Silently expire an overdue SENT offer (records history; emits NO notification)."""
    if offer.status == OfferStatus.SENT and ensure_utc(offer.expires_at) <= utc_now():
        previous = offer.status.value
        offer.status = OfferStatus.EXPIRED
        _record_history(
            db,
            offer=offer,
            from_status=previous,
            to_status=OfferStatus.EXPIRED,
            changed_by_user_id=None,
            note="Offer expired automatically past expires_at.",
        )
        db.flush()
        if commit:
            db.commit()
        return True
    return False


def _sync_application_active_offers(
    db: Session,
    application_id: UUID,
    *,
    exclude_offer_id: UUID | None = None,
) -> None:
    """Ensure no other active/accepted offer exists (silently expiring overdue SENT offers first)."""
    stmt = (
        select(Offer)
        .where(
            Offer.application_id == application_id,
            Offer.status.in_(ACTIVE_OFFER_STATUSES),
        )
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if exclude_offer_id is not None:
        stmt = stmt.where(Offer.id != exclude_offer_id)

    active_offers = db.execute(stmt).scalars().all()
    for existing in active_offers:
        if _sync_expiry_if_needed(db, existing, commit=False):
            continue
        raise ConflictError(
            f"An active or accepted offer already exists for this application (status: '{existing.status.value}')."
        )


def _to_history_response(entry: OfferHistory, *, candidate_view: bool) -> OfferHistoryResponse:
    if candidate_view:
        safe_note = (
            "Offer withdrawn."
            if entry.to_status == OfferStatus.WITHDRAWN.value
            else entry.note
        )
        return OfferHistoryResponse(
            id=entry.id,
            from_status=entry.from_status,
            to_status=entry.to_status,
            changed_by_user_id=None,
            note=safe_note,
            created_at=entry.created_at,
        )
    return OfferHistoryResponse.model_validate(entry)


def _to_response(offer: Offer, *, candidate_view: bool = False) -> OfferResponse:
    company_name = (
        offer.job.recruiter_profile.company_name
        if offer.job and offer.job.recruiter_profile
        else None
    )
    ordered_history = sorted(
        offer.history,
        key=lambda h: (ensure_utc(h.created_at), str(h.id)),
        reverse=True,
    )
    return OfferResponse(
        id=offer.id,
        application_id=offer.application_id,
        job_id=offer.job_id,
        company_name=company_name,
        candidate_user_id=offer.candidate_user_id,
        candidate_name=offer.candidate.full_name if offer.candidate else None,
        job_title=offer.job_title,
        compensation_amount=float(offer.compensation_amount),
        compensation_currency=offer.compensation_currency,
        compensation_period=offer.compensation_period,
        bonus_details=offer.bonus_details,
        employment_type=offer.employment_type,
        work_location=offer.work_location,
        start_date=offer.start_date,
        expires_at=offer.expires_at,
        terms=offer.terms,
        status=offer.status,
        sent_at=offer.sent_at,
        responded_at=offer.responded_at,
        withdrawn_at=offer.withdrawn_at,
        candidate_note=offer.candidate_note,
        history=[_to_history_response(h, candidate_view=candidate_view) for h in ordered_history],
        created_at=offer.created_at,
        updated_at=offer.updated_at,
    )


def _sync_batch_expiry_and_reload(db: Session, offer_ids: list[UUID]) -> list[Offer]:
    if not offer_ids:
        return []
    rows = (
        db.execute(
            select(Offer)
            .where(Offer.id.in_(offer_ids))
            .execution_options(populate_existing=True)
        )
        .scalars()
        .all()
    )
    changed = False
    for row in rows:
        if _sync_expiry_if_needed(db, row, commit=False):
            changed = True
    if changed:
        db.commit()

    return (
        db.execute(
            select(Offer)
            .options(
                selectinload(Offer.job).selectinload(Job.recruiter_profile),
                selectinload(Offer.candidate),
                selectinload(Offer.history),
            )
            .execution_options(populate_existing=True)
            .where(Offer.id.in_(offer_ids))
            .order_by(Offer.created_at.desc(), Offer.id.desc())
        )
        .scalars()
        .all()
    )


def create_offer(
    db: Session,
    recruiter: User,
    payload: OfferCreate,
    settings: Settings | None = None,
) -> OfferResponse:
    active_settings = settings or get_settings()
    _assert_approved_recruiter(recruiter)
    application = _load_application_locked(db, payload.application_id)
    if application.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not have permission to access this application.")
    if application.status != ApplicationStatus.SELECTED:
        raise ConflictError(
            f"Offers can only be created for applications in 'selected' status (current: '{application.status.value}')."
        )
    if payload.start_date < date.today():
        raise ValidationError("start_date cannot be in the past.")
    if ensure_utc(payload.expires_at) <= utc_now():
        raise ValidationError("expires_at must be in the future.")

    _sync_application_active_offers(db, application.id)

    now = utc_now()
    initial_status = OfferStatus.SENT if payload.send_immediately else OfferStatus.DRAFT
    offer = Offer(
        application_id=application.id,
        job_id=application.job_id,
        candidate_user_id=application.candidate_user_id,
        created_by_user_id=recruiter.id,
        job_title=payload.job_title,
        compensation_amount=payload.compensation_amount,
        compensation_currency=payload.compensation_currency,
        compensation_period=payload.compensation_period,
        bonus_details=payload.bonus_details,
        employment_type=payload.employment_type,
        work_location=payload.work_location,
        start_date=payload.start_date,
        expires_at=payload.expires_at,
        terms=payload.terms,
        status=initial_status,
        sent_at=now if initial_status == OfferStatus.SENT else None,
    )
    db.add(offer)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("An active or accepted offer already exists for this application.") from exc

    _record_history(
        db,
        offer=offer,
        from_status=None,
        to_status=initial_status,
        changed_by_user_id=recruiter.id,
        note="Offer created and sent." if payload.send_immediately else "Offer draft created.",
    )
    if initial_status == OfferStatus.SENT:
        create_notification(
            db,
            recipient_user_id=application.candidate_user_id,
            event_type=NotificationEventType.OFFER_RECEIVED,
            title="You received a job offer!",
            message=f"You received an offer for '{offer.job_title}'.",
            entity_type="offer",
            entity_id=offer.id,
        )

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("An active or accepted offer already exists for this application.") from exc
    except Exception:
        db.rollback()
        raise
    return _to_response(_load_offer(db, offer.id))


def update_offer(
    db: Session, recruiter: User, offer_id: UUID, payload: OfferUpdate
) -> OfferResponse:
    _assert_approved_recruiter(recruiter)
    offer = _load_offer(db, offer_id, for_update=True)
    if offer.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not own this offer.")
    if _sync_expiry_if_needed(db, offer, commit=True):
        raise ConflictError("This offer has expired and can no longer be modified.")
    if offer.status != OfferStatus.DRAFT:
        raise ConflictError("Only draft offers can be modified.")

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return _to_response(offer)

    if "start_date" in updates and updates["start_date"] < date.today():
        raise ValidationError("start_date cannot be in the past.")
    if "expires_at" in updates and ensure_utc(updates["expires_at"]) <= utc_now():
        raise ValidationError("expires_at must be in the future.")

    for key, value in updates.items():
        setattr(offer, key, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("Offer update violates database constraints.") from exc
    except Exception:
        db.rollback()
        raise
    return _to_response(_load_offer(db, offer.id))


def send_offer(
    db: Session,
    recruiter: User,
    offer_id: UUID,
    settings: Settings | None = None,
) -> OfferResponse:
    active_settings = settings or get_settings()
    _assert_approved_recruiter(recruiter)
    offer = _load_offer(db, offer_id, for_update=True)
    if offer.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not own this offer.")
    if _sync_expiry_if_needed(db, offer, commit=True):
        raise ConflictError("This offer has expired and cannot be sent.")
    _validate_offer_transition(offer.status, OfferStatus.SENT)

    # Lock associated application and re-verify eligibility and uniqueness.
    application = _load_application_locked(db, offer.application_id)
    if application.status != ApplicationStatus.SELECTED:
        raise ConflictError(
            f"Offers can only be sent for applications in 'selected' status (current: '{application.status.value}')."
        )
    _sync_application_active_offers(db, application.id, exclude_offer_id=offer.id)

    if ensure_utc(offer.expires_at) <= utc_now():
        raise ValidationError("Cannot send an offer whose expiry date has already passed.")
    if offer.start_date < date.today():
        raise ValidationError("Cannot send an offer whose start date is in the past.")

    previous = offer.status.value
    offer.status = OfferStatus.SENT
    offer.sent_at = utc_now()
    _record_history(
        db,
        offer=offer,
        from_status=previous,
        to_status=OfferStatus.SENT,
        changed_by_user_id=recruiter.id,
        note="Offer sent to candidate.",
    )
    create_notification(
        db,
        recipient_user_id=offer.candidate_user_id,
        event_type=NotificationEventType.OFFER_RECEIVED,
        title="You received a job offer!",
        message=f"You received an offer for '{offer.job_title}'.",
        entity_type="offer",
        entity_id=offer.id,
    )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("An active or accepted offer already exists for this application.") from exc
    except Exception:
        db.rollback()
        raise
    return _to_response(_load_offer(db, offer.id))


def withdraw_offer(
    db: Session,
    recruiter: User,
    offer_id: UUID,
    note: str | None = None,
    settings: Settings | None = None,
) -> OfferResponse:
    active_settings = settings or get_settings()
    _assert_approved_recruiter(recruiter)
    cleaned_note = note.strip() or None if note is not None else None
    offer = _load_offer(db, offer_id, for_update=True)
    if offer.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not own this offer.")

    # Synchronize expiry BEFORE validating withdrawal so expired offers cannot be withdrawn.
    if _sync_expiry_if_needed(db, offer, commit=True):
        raise ConflictError("This offer has already expired and cannot be withdrawn.")
    _validate_offer_transition(offer.status, OfferStatus.WITHDRAWN)

    previous_enum = offer.status
    previous = previous_enum.value
    offer.status = OfferStatus.WITHDRAWN
    offer.withdrawn_at = utc_now()
    _record_history(
        db,
        offer=offer,
        from_status=previous,
        to_status=OfferStatus.WITHDRAWN,
        changed_by_user_id=recruiter.id,
        note=cleaned_note or "Offer withdrawn by recruiter.",
    )

    # Notify candidate when a SENT offer is withdrawn (never leak recruiter withdrawal note).
    if previous_enum == OfferStatus.SENT:
        create_notification(
            db,
            recipient_user_id=offer.candidate_user_id,
            event_type=NotificationEventType.OFFER_WITHDRAWN,
            title="Job offer withdrawn",
            message=f"The offer for '{offer.job_title}' has been withdrawn.",
            entity_type="offer",
            entity_id=offer.id,
        )

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise
    return _to_response(_load_offer(db, offer.id))


def respond_to_offer(
    db: Session,
    candidate: User,
    offer_id: UUID,
    *,
    accept: bool,
    note: str | None = None,
    settings: Settings | None = None,
) -> OfferResponse:
    active_settings = settings or get_settings()
    cleaned_note = note.strip() or None if note is not None else None
    offer = _load_offer(db, offer_id, for_update=True)
    if offer.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have access to this offer.")
    if offer.status == OfferStatus.DRAFT:
        raise NotFoundError("Offer not found.")

    if _sync_expiry_if_needed(db, offer, commit=True):
        raise ConflictError("This offer has expired and can no longer be accepted or declined.")

    new_status = OfferStatus.ACCEPTED if accept else OfferStatus.DECLINED
    _validate_offer_transition(offer.status, new_status)

    now = utc_now()
    previous = offer.status.value
    offer.status = new_status
    offer.responded_at = now
    offer.candidate_note = cleaned_note
    _record_history(
        db,
        offer=offer,
        from_status=previous,
        to_status=new_status,
        changed_by_user_id=candidate.id,
        note=cleaned_note or f"Offer {new_status.value} by candidate.",
    )

    recruiter_email = db.execute(
        select(User.email).where(User.id == offer.job.recruiter_user_id)
    ).scalar_one_or_none()
    company_name = (
        offer.job.recruiter_profile.company_name
        if offer.job.recruiter_profile is not None
        else ""
    )
    if accept:
        existing_onboarding = db.execute(
            select(OnboardingRecord.id).where(OnboardingRecord.offer_id == offer.id)
        ).scalar_one_or_none()
        if existing_onboarding is None:
            db.add(
                OnboardingRecord(
                    offer_id=offer.id,
                    application_id=offer.application_id,
                    candidate_user_id=candidate.id,
                    recruiter_user_id=offer.job.recruiter_user_id,
                    status=OnboardingStatus.PENDING,
                    start_date=offer.start_date,
                )
            )
        create_notification(
            db,
            recipient_user_id=offer.job.recruiter_user_id,
            event_type=NotificationEventType.OFFER_ACCEPTED,
            title="Offer accepted!",
            message=(
                f"{candidate.full_name} accepted the offer for '{offer.job_title}'. "
                "Onboarding record created."
            ),
            entity_type="offer",
            entity_id=offer.id,
        )
    else:
        create_notification(
            db,
            recipient_user_id=offer.job.recruiter_user_id,
            event_type=NotificationEventType.OFFER_DECLINED,
            title="Offer declined",
            message=f"{candidate.full_name} declined the offer for '{offer.job_title}'.",
            entity_type="offer",
            entity_id=offer.id,
        )

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("Offer response conflicts with an existing record.") from exc
    except Exception:
        db.rollback()
        raise
    return _to_response(_load_offer(db, offer.id), candidate_view=True)


def list_recruiter_offers(
    db: Session,
    viewer: User,
    *,
    status_filter: OfferStatus | None = None,
    job_id: UUID | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[OfferResponse], int]:
    filters = []
    if viewer.role == UserRole.ADMIN:
        pass
    else:
        _assert_approved_recruiter(viewer)
        filters.append(Job.recruiter_user_id == viewer.id)

    if job_id is not None:
        filters.append(Offer.job_id == job_id)
    if status_filter is not None:
        # Sync any overdue SENT rows matching scope before applying status filter.
        sync_stmt = select(Offer).join(Job, Job.id == Offer.job_id).where(
            Offer.status == OfferStatus.SENT,
            Offer.expires_at <= utc_now(),
        )
        if viewer.role != UserRole.ADMIN:
            sync_stmt = sync_stmt.where(Job.recruiter_user_id == viewer.id)
        if job_id is not None:
            sync_stmt = sync_stmt.where(Offer.job_id == job_id)
        overdue = db.execute(sync_stmt).scalars().all()
        if overdue:
            for item in overdue:
                _sync_expiry_if_needed(db, item, commit=False)
            db.commit()
        filters.append(Offer.status == status_filter)

    total = (
        db.execute(
            select(func.count(Offer.id)).join(Job, Job.id == Offer.job_id).where(*filters)
        ).scalar_one()
        or 0
    )
    offer_ids = list(
        db.execute(
            select(Offer.id)
            .join(Job, Job.id == Offer.job_id)
            .where(*filters)
            .order_by(Offer.created_at.desc(), Offer.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    rows = _sync_batch_expiry_and_reload(db, offer_ids)
    return [_to_response(row, candidate_view=False) for row in rows], total


def list_candidate_offers(
    db: Session,
    candidate: User,
    *,
    status_filter: OfferStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[OfferResponse], int]:
    # Draft offers are strictly hidden from candidates.
    if status_filter == OfferStatus.DRAFT:
        return [], 0

    filters = [
        Offer.candidate_user_id == candidate.id,
        Offer.status != OfferStatus.DRAFT,
    ]
    if status_filter is not None:
        overdue = (
            db.execute(
                select(Offer).where(
                    Offer.candidate_user_id == candidate.id,
                    Offer.status == OfferStatus.SENT,
                    Offer.expires_at <= utc_now(),
                )
            )
            .scalars()
            .all()
        )
        if overdue:
            for item in overdue:
                _sync_expiry_if_needed(db, item, commit=False)
            db.commit()
        filters.append(Offer.status == status_filter)

    total = db.execute(select(func.count(Offer.id)).where(*filters)).scalar_one() or 0
    offer_ids = list(
        db.execute(
            select(Offer.id)
            .where(*filters)
            .order_by(Offer.created_at.desc(), Offer.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    rows = _sync_batch_expiry_and_reload(db, offer_ids)
    return [_to_response(row, candidate_view=True) for row in rows], total


def get_offer_details(db: Session, viewer: User, offer_id: UUID) -> OfferResponse:
    offer = _load_offer(db, offer_id)
    candidate_view = False
    if viewer.role == UserRole.ADMIN:
        pass
    elif viewer.role == UserRole.CANDIDATE:
        if viewer.id != offer.candidate_user_id:
            raise AuthorizationError("You do not have access to this offer.")
        if offer.status == OfferStatus.DRAFT:
            raise NotFoundError("Offer not found.")
        candidate_view = True
    elif viewer.role == UserRole.RECRUITER:
        _assert_approved_recruiter(viewer)
        if viewer.id != offer.job.recruiter_user_id:
            raise AuthorizationError("You do not have access to this offer.")
    else:
        raise AuthorizationError("You do not have access to this offer.")

    _sync_expiry_if_needed(db, offer, commit=True)
    return _to_response(_load_offer(db, offer.id), candidate_view=candidate_view)
