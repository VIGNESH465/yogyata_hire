"""Phase 11 service logic for onboarding records, checklist tasks, progress, and notifications."""

from __future__ import annotations

from datetime import date
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.models.enums import (
    NotificationEventType,
    OfferStatus,
    OnboardingStatus,
    OnboardingTaskStatus,
    RecruiterApprovalStatus,
    UserRole,
)
from app.models.notification import Notification
from app.models.offer import Offer
from app.models.onboarding import OnboardingRecord, OnboardingTask
from app.models.user import User
from app.schemas.onboarding import (
    OnboardingRecordResponse,
    OnboardingTaskCandidateUpdate,
    OnboardingTaskCreate,
    OnboardingTaskRecruiterUpdate,
    OnboardingTaskResponse,
)
from app.services.exceptions import (
    AuthorizationError,
    ConflictError,
    NotFoundError,
    ValidationError,
)
from app.services.notification_service import create_notification
from app.utils.datetime_utils import utc_now

# Explicit allowed task transitions (same-status allowed for idempotent updates & note edits;
# reopening from COMPLETED -> PENDING / IN_PROGRESS is explicitly supported).
ALLOWED_TASK_TRANSITIONS: dict[OnboardingTaskStatus, frozenset[OnboardingTaskStatus]] = {
    OnboardingTaskStatus.PENDING: frozenset(
        {
            OnboardingTaskStatus.PENDING,
            OnboardingTaskStatus.IN_PROGRESS,
            OnboardingTaskStatus.COMPLETED,
        }
    ),
    OnboardingTaskStatus.IN_PROGRESS: frozenset(
        {
            OnboardingTaskStatus.PENDING,
            OnboardingTaskStatus.IN_PROGRESS,
            OnboardingTaskStatus.COMPLETED,
        }
    ),
    OnboardingTaskStatus.COMPLETED: frozenset(
        {
            OnboardingTaskStatus.PENDING,
            OnboardingTaskStatus.IN_PROGRESS,
            OnboardingTaskStatus.COMPLETED,
        }
    ),
}


def _assert_approved_recruiter(user: User) -> None:
    if user.role != UserRole.RECRUITER:
        raise AuthorizationError("Recruiter access is required.")
    profile = user.recruiter_profile
    if profile is None or profile.approval_status != RecruiterApprovalStatus.APPROVED:
        raise AuthorizationError("Recruiter account must be approved by an administrator.")


def _validate_task_transition(
    current_status: OnboardingTaskStatus,
    target_status: OnboardingTaskStatus,
) -> None:
    allowed = ALLOWED_TASK_TRANSITIONS.get(current_status, frozenset())
    if target_status not in allowed:
        raise ConflictError(
            f"Invalid task status transition from '{current_status.value}' to '{target_status.value}'."
        )


def _load_onboarding(
    db: Session,
    onboarding_id: UUID,
    *,
    for_update: bool = False,
) -> OnboardingRecord:
    stmt = (
        select(OnboardingRecord)
        .options(
            selectinload(OnboardingRecord.candidate),
            selectinload(OnboardingRecord.tasks),
            selectinload(OnboardingRecord.offer),
        )
        .execution_options(populate_existing=True)
        .where(OnboardingRecord.id == onboarding_id)
    )
    if for_update:
        stmt = stmt.with_for_update()
    record = db.execute(stmt).scalar_one_or_none()
    if record is None:
        raise NotFoundError("Onboarding record not found.")
    return record


def _to_task_response(task: OnboardingTask) -> OnboardingTaskResponse:
    is_overdue = (
        task.due_date is not None
        and task.due_date < date.today()
        and task.status != OnboardingTaskStatus.COMPLETED
    )
    return OnboardingTaskResponse(
        id=task.id,
        onboarding_id=task.onboarding_id,
        title=task.title,
        description=task.description,
        category=task.category,
        is_required=task.is_required,
        due_date=task.due_date,
        order_index=task.order_index,
        status=task.status,
        candidate_notes=task.candidate_notes,
        completed_at=task.completed_at,
        is_overdue=is_overdue,
        created_at=task.created_at,
        updated_at=task.updated_at,
    )


def _to_response(record: OnboardingRecord) -> OnboardingRecordResponse:
    tasks = list(record.tasks or [])
    total = len(tasks)
    completed = sum(1 for t in tasks if t.status == OnboardingTaskStatus.COMPLETED)
    progress_pct = round((completed / total) * 100.0, 2) if total > 0 else 0.0

    required_list = [t for t in tasks if t.is_required]
    required_total = len(required_list)
    completed_required = sum(
        1 for t in required_list if t.status == OnboardingTaskStatus.COMPLETED
    )
    required_pct = (
        round((completed_required / required_total) * 100.0, 2)
        if required_total > 0
        else 0.0
    )

    return OnboardingRecordResponse(
        id=record.id,
        offer_id=record.offer_id,
        application_id=record.application_id,
        candidate_user_id=record.candidate_user_id,
        candidate_name=record.candidate.full_name if record.candidate else None,
        recruiter_user_id=record.recruiter_user_id,
        status=record.status,
        start_date=record.start_date,
        completed_at=record.completed_at,
        total_tasks=total,
        completed_tasks=completed,
        progress_percentage=progress_pct,
        required_tasks=required_total,
        completed_required_tasks=completed_required,
        required_progress_percentage=required_pct,
        tasks=[_to_task_response(t) for t in tasks],
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


def _sync_onboarding_status(record: OnboardingRecord) -> OnboardingStatus:
    """Recalculate onboarding status from current tasks and return the previous status."""
    previous = record.status
    tasks = list(record.tasks or [])
    if not tasks:
        record.status = OnboardingStatus.PENDING
        record.completed_at = None
        return previous

    required_tasks = [t for t in tasks if t.is_required]
    gate_tasks = required_tasks if required_tasks else tasks
    all_gate_done = all(t.status == OnboardingTaskStatus.COMPLETED for t in gate_tasks)
    any_started = any(
        t.status in {OnboardingTaskStatus.IN_PROGRESS, OnboardingTaskStatus.COMPLETED}
        for t in tasks
    )

    if all_gate_done:
        record.status = OnboardingStatus.COMPLETED
        record.completed_at = record.completed_at or utc_now()
    elif any_started:
        record.status = OnboardingStatus.IN_PROGRESS
        record.completed_at = None
    else:
        record.status = OnboardingStatus.PENDING
        record.completed_at = None

    return previous


def _emit_onboarding_completed_if_first_time(
    db: Session,
    record: OnboardingRecord,
    *,
    previous_status: OnboardingStatus,
) -> None:
    """Notify candidate and recruiter once when onboarding first reaches COMPLETED."""
    if previous_status == OnboardingStatus.COMPLETED or record.status != OnboardingStatus.COMPLETED:
        return

    recipients = [record.candidate_user_id]
    if record.recruiter_user_id is not None and record.recruiter_user_id != record.candidate_user_id:
        recipients.append(record.recruiter_user_id)

    for recipient_id in recipients:
        already_sent = db.execute(
            select(Notification.id)
            .where(
                Notification.recipient_user_id == recipient_id,
                Notification.event_type == NotificationEventType.ONBOARDING_COMPLETED,
                Notification.entity_type == "onboarding_record",
                Notification.entity_id == str(record.id),
            )
            .limit(1)
        ).scalar_one_or_none()
        if already_sent is not None:
            continue
        title = "Onboarding completed!"
        message = (
            "All required onboarding tasks have been completed."
            if recipient_id == record.candidate_user_id
            else (
                f"{record.candidate.full_name if record.candidate else 'Candidate'} "
                "has completed all required onboarding tasks."
            )
        )
        create_notification(
            db,
            recipient_user_id=recipient_id,
            event_type=NotificationEventType.ONBOARDING_COMPLETED,
            title=title,
            message=message,
            entity_type="onboarding_record",
            entity_id=record.id,
        )


def create_onboarding_for_offer(
    db: Session, recruiter: User, offer_id: UUID
) -> OnboardingRecordResponse:
    _assert_approved_recruiter(recruiter)
    # Lock the Offer row to serialize concurrent manual onboarding creation.
    offer = db.execute(
        select(Offer)
        .options(selectinload(Offer.job))
        .execution_options(populate_existing=True)
        .where(Offer.id == offer_id)
        .with_for_update()
    ).scalar_one_or_none()
    if offer is None:
        raise NotFoundError("Offer not found.")
    if offer.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not own this offer.")
    if offer.status != OfferStatus.ACCEPTED:
        raise ValidationError("Onboarding can only be created for an accepted offer.")

    existing = db.execute(
        select(OnboardingRecord.id).where(
            or_(
                OnboardingRecord.offer_id == offer.id,
                OnboardingRecord.application_id == offer.application_id,
            )
        )
    ).scalar_one_or_none()
    if existing is not None:
        raise ConflictError("An onboarding record already exists for this offer or application.")

    record = OnboardingRecord(
        offer_id=offer.id,
        application_id=offer.application_id,
        candidate_user_id=offer.candidate_user_id,
        recruiter_user_id=recruiter.id,
        status=OnboardingStatus.PENDING,
        start_date=offer.start_date,
    )
    db.add(record)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(
            "An onboarding record already exists for this offer or application."
        ) from exc
    except Exception:
        db.rollback()
        raise
    return _to_response(_load_onboarding(db, record.id))


def list_recruiter_onboardings(
    db: Session,
    viewer: User,
    *,
    status_filter: OnboardingStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[OnboardingRecordResponse], int]:
    filters = []
    if viewer.role == UserRole.ADMIN:
        pass
    else:
        _assert_approved_recruiter(viewer)
        filters.append(OnboardingRecord.recruiter_user_id == viewer.id)
    if status_filter is not None:
        filters.append(OnboardingRecord.status == status_filter)

    total = db.execute(select(func.count(OnboardingRecord.id)).where(*filters)).scalar_one() or 0
    rows = (
        db.execute(
            select(OnboardingRecord)
            .options(
                selectinload(OnboardingRecord.candidate),
                selectinload(OnboardingRecord.tasks),
            )
            .execution_options(populate_existing=True)
            .where(*filters)
            .order_by(OnboardingRecord.created_at.desc(), OnboardingRecord.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return [_to_response(r) for r in rows], total


def list_candidate_onboardings(
    db: Session,
    candidate: User,
    *,
    status_filter: OnboardingStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[OnboardingRecordResponse], int]:
    filters = [OnboardingRecord.candidate_user_id == candidate.id]
    if status_filter is not None:
        filters.append(OnboardingRecord.status == status_filter)

    total = db.execute(select(func.count(OnboardingRecord.id)).where(*filters)).scalar_one() or 0
    rows = (
        db.execute(
            select(OnboardingRecord)
            .options(
                selectinload(OnboardingRecord.candidate),
                selectinload(OnboardingRecord.tasks),
            )
            .execution_options(populate_existing=True)
            .where(*filters)
            .order_by(OnboardingRecord.created_at.desc(), OnboardingRecord.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return [_to_response(r) for r in rows], total


def get_onboarding_details(
    db: Session, viewer: User, onboarding_id: UUID
) -> OnboardingRecordResponse:
    record = _load_onboarding(db, onboarding_id)
    if viewer.role == UserRole.ADMIN:
        return _to_response(record)
    if viewer.role == UserRole.CANDIDATE:
        if viewer.id != record.candidate_user_id:
            raise AuthorizationError("You do not have access to this onboarding record.")
        return _to_response(record)
    if viewer.role == UserRole.RECRUITER:
        _assert_approved_recruiter(viewer)
        if viewer.id != record.recruiter_user_id:
            raise AuthorizationError("You do not have access to this onboarding record.")
        return _to_response(record)
    raise AuthorizationError("You do not have access to this onboarding record.")


def add_task(
    db: Session,
    recruiter: User,
    onboarding_id: UUID,
    payload: OnboardingTaskCreate,
) -> OnboardingTaskResponse:
    _assert_approved_recruiter(recruiter)
    record = _load_onboarding(db, onboarding_id, for_update=True)
    if record.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not manage this onboarding record.")

    task = OnboardingTask(
        onboarding_id=record.id,
        title=payload.title,
        description=payload.description,
        category=payload.category,
        is_required=payload.is_required,
        due_date=payload.due_date,
        order_index=payload.order_index,
        status=OnboardingTaskStatus.PENDING,
    )
    db.add(task)
    try:
        db.flush()
        db.refresh(record, attribute_names=["tasks"])
        _sync_onboarding_status(record)

        create_notification(
            db,
            recipient_user_id=record.candidate_user_id,
            event_type=NotificationEventType.ONBOARDING_TASK_ASSIGNED,
            title="New onboarding task assigned",
            message=f"You have a new onboarding task: '{task.title}'.",
            entity_type="onboarding_task",
            entity_id=task.id,
        )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("Task creation conflicts with database constraints.") from exc
    except Exception:
        db.rollback()
        raise
    db.refresh(task)
    return _to_task_response(task)


def recruiter_update_task(
    db: Session,
    recruiter: User,
    onboarding_id: UUID,
    task_id: UUID,
    payload: OnboardingTaskRecruiterUpdate,
) -> OnboardingTaskResponse:
    _assert_approved_recruiter(recruiter)
    record = _load_onboarding(db, onboarding_id, for_update=True)
    if record.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not manage this onboarding record.")

    task = db.execute(
        select(OnboardingTask).where(
            OnboardingTask.id == task_id,
            OnboardingTask.onboarding_id == record.id,
        )
    ).scalar_one_or_none()
    if task is None:
        raise NotFoundError("Onboarding task not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "status" in updates:
        _validate_task_transition(task.status, updates["status"])

    for key, value in updates.items():
        setattr(task, key, value)
    if task.status == OnboardingTaskStatus.COMPLETED and task.completed_at is None:
        task.completed_at = utc_now()
    elif task.status != OnboardingTaskStatus.COMPLETED:
        task.completed_at = None

    try:
        db.flush()
        db.refresh(record, attribute_names=["tasks"])
        previous_status = _sync_onboarding_status(record)
        _emit_onboarding_completed_if_first_time(
            db, record, previous_status=previous_status
        )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("Task update conflicts with database constraints.") from exc
    except Exception:
        db.rollback()
        raise
    db.refresh(task)
    return _to_task_response(task)


def delete_task(
    db: Session,
    recruiter: User,
    onboarding_id: UUID,
    task_id: UUID,
) -> None:
    _assert_approved_recruiter(recruiter)
    record = _load_onboarding(db, onboarding_id, for_update=True)
    if record.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not manage this onboarding record.")

    task = db.execute(
        select(OnboardingTask).where(
            OnboardingTask.id == task_id,
            OnboardingTask.onboarding_id == record.id,
        )
    ).scalar_one_or_none()
    if task is None:
        raise NotFoundError("Onboarding task not found.")

    try:
        db.delete(task)
        db.flush()
        db.refresh(record, attribute_names=["tasks"])
        previous_status = _sync_onboarding_status(record)
        _emit_onboarding_completed_if_first_time(
            db, record, previous_status=previous_status
        )
        db.commit()
    except Exception:
        db.rollback()
        raise


def candidate_update_task(
    db: Session,
    candidate: User,
    onboarding_id: UUID,
    task_id: UUID,
    payload: OnboardingTaskCandidateUpdate,
) -> OnboardingTaskResponse:
    record = _load_onboarding(db, onboarding_id, for_update=True)
    if record.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have access to this onboarding record.")

    task = db.execute(
        select(OnboardingTask).where(
            OnboardingTask.id == task_id,
            OnboardingTask.onboarding_id == record.id,
        )
    ).scalar_one_or_none()
    if task is None:
        raise NotFoundError("Onboarding task not found.")

    _validate_task_transition(task.status, payload.status)
    was_completed = task.status == OnboardingTaskStatus.COMPLETED
    task.status = payload.status
    if "candidate_notes" in payload.model_fields_set:
        task.candidate_notes = payload.candidate_notes
    if payload.status == OnboardingTaskStatus.COMPLETED:
        task.completed_at = task.completed_at or utc_now()
    else:
        task.completed_at = None

    try:
        db.flush()
        db.refresh(record, attribute_names=["tasks"])
        previous_status = _sync_onboarding_status(record)

        if (
            payload.status == OnboardingTaskStatus.COMPLETED
            and not was_completed
            and record.recruiter_user_id is not None
        ):
            already_notified = db.execute(
                select(Notification.id)
                .where(
                    Notification.recipient_user_id == record.recruiter_user_id,
                    Notification.event_type == NotificationEventType.ONBOARDING_TASK_COMPLETED,
                    Notification.entity_type == "onboarding_task",
                    Notification.entity_id == str(task.id),
                )
                .limit(1)
            ).scalar_one_or_none()
            if already_notified is None:
                create_notification(
                    db,
                    recipient_user_id=record.recruiter_user_id,
                    event_type=NotificationEventType.ONBOARDING_TASK_COMPLETED,
                    title="Onboarding task completed",
                    message=f"{candidate.full_name} completed onboarding task '{task.title}'.",
                    entity_type="onboarding_task",
                    entity_id=task.id,
                )

        _emit_onboarding_completed_if_first_time(
            db, record, previous_status=previous_status
        )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("Task update conflicts with database constraints.") from exc
    except Exception:
        db.rollback()
        raise
    db.refresh(task)
    return _to_task_response(task)
