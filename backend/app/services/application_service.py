"""Phase 5 service logic for candidate job applications and pipeline tracking."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.models.application import ApplicationStatusHistory, JobApplication
from app.models.candidate_profile import CandidateProfile, CandidateResume
from app.models.enums import (
    ApplicationStatus,
    JobStatus,
    NotificationEventType,
    RecruiterApprovalStatus,
    UserRole,
)
from app.models.job import Job
from app.models.user import User
from app.schemas.application import (
    ApplicationCreate,
    ApplicationDetailResponse,
    ApplicationResponse,
    ApplicationStatusHistoryResponse,
    ApplicationStatusUpdate,
)
from app.services.exceptions import (
    AuthorizationError,
    ConflictError,
    NotFoundError,
    ValidationError,
)
from app.services.notification_service import create_notification
from app.utils.datetime_utils import ensure_utc, utc_now
from app.utils.pagination import paginate_query

# Recruiters cannot forcibly mark an application withdrawn.
RECRUITER_ALLOWED_STATUSES: frozenset[ApplicationStatus] = frozenset(
    {
        ApplicationStatus.APPLIED,
        ApplicationStatus.SCREENING,
        ApplicationStatus.SHORTLISTED,
        ApplicationStatus.ASSESSMENT,
        ApplicationStatus.PROJECT_EVALUATION,
        ApplicationStatus.SELECTED,
        ApplicationStatus.REJECTED,
    }
)

# Flexible forward/reject/select transition policy; terminal states cannot transition out.
ALLOWED_STATUS_TRANSITIONS: dict[ApplicationStatus, frozenset[ApplicationStatus]] = {
    ApplicationStatus.APPLIED: frozenset(
        {
            ApplicationStatus.SCREENING,
            ApplicationStatus.SHORTLISTED,
            ApplicationStatus.ASSESSMENT,
            ApplicationStatus.PROJECT_EVALUATION,
            ApplicationStatus.SELECTED,
            ApplicationStatus.REJECTED,
        }
    ),
    ApplicationStatus.SCREENING: frozenset(
        {
            ApplicationStatus.SHORTLISTED,
            ApplicationStatus.ASSESSMENT,
            ApplicationStatus.PROJECT_EVALUATION,
            ApplicationStatus.SELECTED,
            ApplicationStatus.REJECTED,
        }
    ),
    ApplicationStatus.SHORTLISTED: frozenset(
        {
            ApplicationStatus.ASSESSMENT,
            ApplicationStatus.PROJECT_EVALUATION,
            ApplicationStatus.SELECTED,
            ApplicationStatus.REJECTED,
        }
    ),
    ApplicationStatus.ASSESSMENT: frozenset(
        {
            ApplicationStatus.PROJECT_EVALUATION,
            ApplicationStatus.SELECTED,
            ApplicationStatus.REJECTED,
        }
    ),
    ApplicationStatus.PROJECT_EVALUATION: frozenset(
        {
            ApplicationStatus.SELECTED,
            ApplicationStatus.REJECTED,
        }
    ),
    ApplicationStatus.SELECTED: frozenset(),
    ApplicationStatus.REJECTED: frozenset(),
    ApplicationStatus.WITHDRAWN: frozenset(),
}

TERMINAL_STATUSES: frozenset[ApplicationStatus] = frozenset(
    {
        ApplicationStatus.SELECTED,
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
    }
)


def validate_recruiter_status_transition(
    current_status: ApplicationStatus,
    target_status: ApplicationStatus,
) -> None:
    """Enforce the recruiter transition policy with clear 422 / 409 errors."""
    if target_status not in RECRUITER_ALLOWED_STATUSES:
        raise ValidationError("Recruiters cannot set application status to withdrawn.")
    if current_status in TERMINAL_STATUSES:
        raise ConflictError(
            f"Cannot change status of an application in terminal '{current_status.value}' status."
        )
    if current_status == target_status:
        raise ConflictError(f"Application is already in '{target_status.value}' status.")
    allowed = ALLOWED_STATUS_TRANSITIONS.get(current_status, frozenset())
    if target_status not in allowed:
        raise ConflictError(
            f"Invalid status transition from '{current_status.value}' to '{target_status.value}'."
        )


def _to_response(app: JobApplication) -> ApplicationResponse:
    job = app.job
    company_name = job.recruiter_profile.company_name if job and job.recruiter_profile else None
    return ApplicationResponse(
        id=app.id,
        job_id=app.job_id,
        job_title=job.title if job else None,
        company_name=company_name,
        candidate_user_id=app.candidate_user_id,
        candidate_name=app.candidate.full_name if app.candidate else None,
        candidate_email=app.candidate.email if app.candidate else None,
        resume_id=app.resume_id,
        cover_letter=app.cover_letter,
        status=app.status,
        applied_at=app.applied_at,
        withdrawn_at=app.withdrawn_at,
        created_at=app.created_at,
        updated_at=app.updated_at,
    )


def _to_detail_response(app: JobApplication) -> ApplicationDetailResponse:
    base = _to_response(app).model_dump()
    return ApplicationDetailResponse(
        **base,
        status_history=[
            ApplicationStatusHistoryResponse.model_validate(item) for item in app.status_history
        ],
    )


def _load_application(
    db: Session,
    application_id: UUID,
    *,
    for_update: bool = False,
) -> JobApplication:
    stmt = (
        select(JobApplication)
        .options(
            selectinload(JobApplication.job).selectinload(Job.recruiter_profile),
            selectinload(JobApplication.candidate),
            selectinload(JobApplication.status_history),
        )
        .where(JobApplication.id == application_id)
        .execution_options(populate_existing=True)
    )
    if for_update:
        stmt = stmt.with_for_update()
    app = db.execute(stmt).scalar_one_or_none()
    if app is None:
        raise NotFoundError("Application not found.")
    return app


def get_application_for_recruiter(
    db: Session,
    application_id: UUID,
    recruiter: User,
    *,
    for_update: bool = False,
) -> JobApplication:
    app = _load_application(db, application_id, for_update=for_update)
    if app.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not have permission to access this application.")
    return app


def record_status_transition(
    db: Session,
    *,
    application: JobApplication,
    to_status: ApplicationStatus,
    changed_by_user_id: UUID | None,
    note: str | None = None,
) -> None:
    previous = application.status.value
    cleaned_note = note.strip() or None if isinstance(note, str) else None
    application.status = to_status
    db.add(
        ApplicationStatusHistory(
            application_id=application.id,
            from_status=previous,
            to_status=to_status.value,
            changed_by_user_id=changed_by_user_id,
            note=cleaned_note,
            created_at=utc_now(),
        )
    )


def apply_to_job(
    db: Session, candidate: User, payload: ApplicationCreate
) -> ApplicationDetailResponse:
    job = db.execute(
        select(Job).options(selectinload(Job.recruiter_profile)).where(Job.id == payload.job_id)
    ).scalar_one_or_none()
    if job is None or job.status != JobStatus.PUBLISHED:
        raise NotFoundError("Published job posting not found.")

    if job.application_deadline is not None and ensure_utc(job.application_deadline) < utc_now():
        raise ValidationError("The application deadline for this job has passed.")

    # TODO: TESTING MODE — temporarily allow re-applying to the same job by resetting the previous attempt.
    # Restore `raise ConflictError("You have already applied for this job.")` after testing is complete.
    existing = db.execute(
        select(JobApplication).where(
            JobApplication.job_id == job.id,
            JobApplication.candidate_user_id == candidate.id,
        )
    ).scalar_one_or_none()
    if existing is not None:
        from sqlalchemy import delete as _sa_delete
        from app.models.pipeline import InterviewPipeline

        db.execute(_sa_delete(InterviewPipeline).where(InterviewPipeline.application_id == existing.id))
        db.delete(existing)
        db.flush()

    resume_id: UUID | None = None
    if payload.resume_id is not None:
        resume = db.execute(
            select(CandidateResume)
            .join(CandidateProfile, CandidateProfile.id == CandidateResume.candidate_profile_id)
            .where(
                CandidateResume.id == payload.resume_id,
                CandidateProfile.user_id == candidate.id,
            )
        ).scalar_one_or_none()
        if resume is None:
            raise NotFoundError("Selected resume was not found in your profile.")
        resume_id = resume.id
    else:
        primary_resume = db.execute(
            select(CandidateResume.id)
            .join(CandidateProfile, CandidateProfile.id == CandidateResume.candidate_profile_id)
            .where(CandidateProfile.user_id == candidate.id)
            .order_by(CandidateResume.is_primary.desc(), CandidateResume.created_at.desc())
            .limit(1)
        ).scalar_one_or_none()
        resume_id = primary_resume

    now = utc_now()
    application = JobApplication(
        job_id=job.id,
        candidate_user_id=candidate.id,
        resume_id=resume_id,
        cover_letter=payload.cover_letter,
        status=ApplicationStatus.APPLIED,
        applied_at=now,
    )
    db.add(application)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("You have already applied for this job.") from exc

    db.add(
        ApplicationStatusHistory(
            application_id=application.id,
            from_status=None,
            to_status=ApplicationStatus.APPLIED.value,
            changed_by_user_id=candidate.id,
            note="Application submitted.",
            created_at=now,
        )
    )

    create_notification(
        db,
        recipient_user_id=job.recruiter_user_id,
        event_type=NotificationEventType.APPLICATION_SUBMITTED,
        title="New job application received",
        message=f"{candidate.full_name} applied for '{job.title}'.",
        entity_type="application",
        entity_id=application.id,
    )
    create_notification(
        db,
        recipient_user_id=candidate.id,
        event_type=NotificationEventType.APPLICATION_SUBMITTED,
        title="Application submitted",
        message=f"Your application for '{job.title}' has been submitted.",
        entity_type="application",
        entity_id=application.id,
    )

    db.commit()
    return _to_detail_response(_load_application(db, application.id))


def list_candidate_applications(
    db: Session,
    candidate: User,
    *,
    status_filter: ApplicationStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[ApplicationResponse], int]:
    stmt = (
        select(JobApplication)
        .options(
            selectinload(JobApplication.job).selectinload(Job.recruiter_profile),
            selectinload(JobApplication.candidate),
        )
        .where(JobApplication.candidate_user_id == candidate.id)
    )
    if status_filter is not None:
        stmt = stmt.where(JobApplication.status == status_filter)
    stmt = stmt.order_by(JobApplication.applied_at.desc(), JobApplication.id.desc())
    rows, total = paginate_query(db, stmt, page=page, page_size=page_size)
    return [_to_response(item) for item in rows], total


def list_job_applicants(
    db: Session,
    viewer: User,
    job_id: UUID,
    *,
    status_filter: ApplicationStatus | None = None,
    screened_only: bool = False,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[ApplicationResponse], int]:
    job = db.execute(select(Job).where(Job.id == job_id)).scalar_one_or_none()
    if job is None:
        raise NotFoundError("Job posting not found.")
    if viewer.role == UserRole.ADMIN:
        pass
    elif (
        viewer.role == UserRole.RECRUITER
        and viewer.recruiter_profile is not None
        and viewer.recruiter_profile.approval_status == RecruiterApprovalStatus.APPROVED
    ):
        if job.recruiter_user_id != viewer.id:
            raise AuthorizationError("You do not own this job posting.")
    else:
        raise AuthorizationError("You do not have permission to view applicants for this job.")

    stmt = (
        select(JobApplication)
        .options(
            selectinload(JobApplication.job).selectinload(Job.recruiter_profile),
            selectinload(JobApplication.candidate),
        )
        .where(JobApplication.job_id == job_id)
    )
    if screened_only:
        stmt = stmt.where(
            JobApplication.status.in_(
                {
                    ApplicationStatus.SHORTLISTED,
                    ApplicationStatus.ASSESSMENT,
                    ApplicationStatus.PROJECT_EVALUATION,
                    ApplicationStatus.SELECTED,
                }
            )
        )
    if status_filter is not None:
        stmt = stmt.where(JobApplication.status == status_filter)
    stmt = stmt.order_by(JobApplication.applied_at.desc(), JobApplication.id.desc())
    rows, total = paginate_query(db, stmt, page=page, page_size=page_size)
    return [_to_response(item) for item in rows], total


def get_application_details(
    db: Session, application_id: UUID, viewer: User
) -> ApplicationDetailResponse:
    app = _load_application(db, application_id)
    is_approved_owner_recruiter = (
        viewer.role == UserRole.RECRUITER
        and viewer.recruiter_profile is not None
        and viewer.recruiter_profile.approval_status == RecruiterApprovalStatus.APPROVED
        and app.job.recruiter_user_id == viewer.id
    )
    allowed = (
        viewer.role == UserRole.ADMIN
        or app.candidate_user_id == viewer.id
        or is_approved_owner_recruiter
    )
    if not allowed:
        raise AuthorizationError("You do not have permission to view this application.")
    return _to_detail_response(app)


def withdraw_application(
    db: Session, candidate: User, application_id: UUID, note: str | None = None
) -> ApplicationDetailResponse:
    # Lock row to serialize concurrent candidate withdrawal vs recruiter status updates.
    app = _load_application(db, application_id, for_update=True)
    if app.candidate_user_id != candidate.id:
        raise AuthorizationError("You can only withdraw your own application.")
    if app.status == ApplicationStatus.WITHDRAWN:
        raise ConflictError("Application is already withdrawn.")
    if app.status in {ApplicationStatus.SELECTED, ApplicationStatus.REJECTED}:
        raise ConflictError(f"Cannot withdraw an application that is already {app.status.value}.")

    app.withdrawn_at = utc_now()
    record_status_transition(
        db,
        application=app,
        to_status=ApplicationStatus.WITHDRAWN,
        changed_by_user_id=candidate.id,
        note="Withdrawn by candidate.",
    )
    create_notification(
        db,
        recipient_user_id=app.job.recruiter_user_id,
        event_type=NotificationEventType.APPLICATION_STATUS_CHANGED,
        title="Candidate withdrew application",
        message=f"{candidate.full_name} withdrew their application for '{app.job.title}'.",
        entity_type="application",
        entity_id=app.id,
    )
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise
    return _to_detail_response(_load_application(db, app.id))


def update_application_status(
    db: Session,
    recruiter: User,
    application_id: UUID,
    payload: ApplicationStatusUpdate,
) -> ApplicationDetailResponse:
    # Lock row to serialize concurrent recruiter status updates vs candidate withdrawal.
    app = get_application_for_recruiter(db, application_id, recruiter, for_update=True)
    validate_recruiter_status_transition(app.status, payload.status)

    # Never expose recruiter-supplied internal rationale inside candidate-visible status history.
    record_status_transition(
        db,
        application=app,
        to_status=payload.status,
        changed_by_user_id=recruiter.id,
        note=f"Application status updated to '{payload.status.value}'.",
    )
    create_notification(
        db,
        recipient_user_id=app.candidate_user_id,
        event_type=NotificationEventType.APPLICATION_STATUS_CHANGED,
        title="Application status updated",
        message=f"Your application for '{app.job.title}' moved to '{payload.status.value}'.",
        entity_type="application",
        entity_id=app.id,
    )
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise
    return _to_detail_response(_load_application(db, app.id))


def update_application_resume(
    db: Session,
    candidate: User,
    application_id: UUID,
    resume_id: UUID,
) -> ApplicationDetailResponse:
    """Allow a candidate to replace their attached resume while awaiting AI screening."""
    app = _load_application(db, application_id, for_update=True)
    if app.candidate_user_id != candidate.id:
        raise AuthorizationError("You can only update your own application.")
    if app.status not in {ApplicationStatus.APPLIED, ApplicationStatus.SCREENING}:
        raise ConflictError(
            f"Resume cannot be replaced once an application is '{app.status.value}'."
        )

    resume = db.execute(
        select(CandidateResume)
        .join(CandidateProfile, CandidateProfile.id == CandidateResume.candidate_profile_id)
        .where(
            CandidateResume.id == resume_id,
            CandidateProfile.user_id == candidate.id,
        )
    ).scalar_one_or_none()
    if resume is None:
        raise NotFoundError("Selected resume was not found in your profile.")

    app.resume_id = resume.id
    db.add(
        ApplicationStatusHistory(
            application_id=app.id,
            from_status=app.status.value,
            to_status=app.status.value,
            changed_by_user_id=candidate.id,
            note="Resume updated by candidate; queued for AI screening.",
            created_at=utc_now(),
        )
    )
    db.commit()
    return _to_detail_response(_load_application(db, app.id))
