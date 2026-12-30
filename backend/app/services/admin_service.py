"""Administrator service logic for reviewing recruiter registrations."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings, get_settings
from app.models.application import JobApplication
from app.models.enums import (
    AccountStatus,
    JobStatus,
    NotificationEventType,
    RecruiterApprovalStatus,
    UserRole,
)
from app.models.job import Job
from app.models.recruiter_profile import RecruiterProfile
from app.models.user import User
from app.schemas.admin import (
    AdminSummaryResponse,
    AdminUserResponse,
    PendingRecruiterResponse,
    RecruiterDecisionResponse,
)
from app.services.auth_service import revoke_all_user_refresh_tokens
from app.services.exceptions import AuthorizationError, ConflictError, NotFoundError
from app.services.notification_service import create_notification
from app.utils.pagination import paginate_query


def _get_recruiter_user(db: Session, user_id: UUID, *, for_update: bool = False) -> User:
    stmt = (
        select(User)
        .options(selectinload(User.recruiter_profile))
        .execution_options(populate_existing=True)
        .where(User.id == user_id, User.role == UserRole.RECRUITER)
    )
    if for_update:
        stmt = stmt.with_for_update()
    user = db.execute(stmt).scalar_one_or_none()
    if user is None or user.recruiter_profile is None:
        raise NotFoundError("Recruiter account not found.")
    return user


def list_pending_recruiters(db: Session) -> list[PendingRecruiterResponse]:
    """Return all recruiter accounts waiting for administrator approval (oldest first)."""
    stmt = (
        select(User)
        .join(RecruiterProfile, RecruiterProfile.user_id == User.id)
        .options(selectinload(User.recruiter_profile))
        .where(
            User.role == UserRole.RECRUITER,
            RecruiterProfile.approval_status == RecruiterApprovalStatus.PENDING,
        )
        .order_by(User.created_at.asc(), User.id.asc())
    )
    users = db.execute(stmt).scalars().all()
    return [
        PendingRecruiterResponse(
            user_id=user.id,
            email=user.email,
            full_name=user.full_name,
            account_status=user.account_status,
            company_name=user.recruiter_profile.company_name,
            job_title=user.recruiter_profile.job_title,
            phone=user.recruiter_profile.phone,
            approval_status=user.recruiter_profile.approval_status,
            created_at=user.created_at,
        )
        for user in users
        if user.recruiter_profile is not None
    ]


def review_recruiter_account(
    db: Session,
    recruiter_user_id: UUID,
    admin_user: User,
    decision: RecruiterApprovalStatus,
    review_note: str | None = None,
    settings: Settings | None = None,
) -> RecruiterDecisionResponse:
    """Approve or reject a recruiter account and record audit metadata."""
    _ = settings or get_settings()
    if decision not in (
        RecruiterApprovalStatus.APPROVED,
        RecruiterApprovalStatus.REJECTED,
    ):
        raise ValueError("Decision must be 'approved' or 'rejected'.")

    # Lock the recruiter user and profile rows to serialize concurrent approval/rejection.
    recruiter_user = _get_recruiter_user(db, recruiter_user_id, for_update=True)
    profile = db.execute(
        select(RecruiterProfile)
        .execution_options(populate_existing=True)
        .where(RecruiterProfile.user_id == recruiter_user.id)
        .with_for_update()
    ).scalar_one()

    if profile.approval_status == decision:
        raise ConflictError(f"Recruiter account is already {decision.value}.")

    now = datetime.now(timezone.utc)
    profile.approval_status = decision
    profile.reviewed_by_user_id = admin_user.id
    profile.reviewed_at = now
    profile.review_note = review_note.strip() or None if isinstance(review_note, str) else None

    if decision == RecruiterApprovalStatus.REJECTED:
        revoke_all_user_refresh_tokens(db, recruiter_user.id, revoked_at=now)

    note_suffix = f" Note: {profile.review_note}" if profile.review_note else ""
    if decision == RecruiterApprovalStatus.APPROVED:
        create_notification(
            db,
            recipient_user_id=recruiter_user.id,
            event_type=NotificationEventType.RECRUITER_APPROVED,
            title="Recruiter Account Approved",
            message=(
                f"Your recruiter account for {profile.company_name} has been approved.{note_suffix}"
            ),
            entity_type="recruiter_profile",
            entity_id=profile.id,
        )
    else:
        create_notification(
            db,
            recipient_user_id=recruiter_user.id,
            event_type=NotificationEventType.RECRUITER_REJECTED,
            title="Recruiter Account Rejected",
            message=(
                f"Your recruiter account request for {profile.company_name} was rejected.{note_suffix}"
            ),
            entity_type="recruiter_profile",
            entity_id=profile.id,
        )

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(profile)

    return RecruiterDecisionResponse(
        user_id=recruiter_user.id,
        email=recruiter_user.email,
        full_name=recruiter_user.full_name,
        company_name=profile.company_name,
        approval_status=profile.approval_status,
        reviewed_by_user_id=profile.reviewed_by_user_id,
        reviewed_at=profile.reviewed_at,
        review_note=profile.review_note,
    )


def get_admin_summary(db: Session) -> AdminSummaryResponse:
    """Compute real platform metrics directly from database counts."""
    total_users = int(db.execute(select(func.count(User.id))).scalar_one() or 0)
    candidates_count = int(
        db.execute(select(func.count(User.id)).where(User.role == UserRole.CANDIDATE)).scalar_one() or 0
    )
    recruiters_count = int(
        db.execute(select(func.count(User.id)).where(User.role == UserRole.RECRUITER)).scalar_one() or 0
    )
    admins_count = int(
        db.execute(select(func.count(User.id)).where(User.role == UserRole.ADMIN)).scalar_one() or 0
    )
    active_users_count = int(
        db.execute(select(func.count(User.id)).where(User.account_status == AccountStatus.ACTIVE)).scalar_one() or 0
    )
    suspended_users_count = int(
        db.execute(select(func.count(User.id)).where(User.account_status == AccountStatus.SUSPENDED)).scalar_one() or 0
    )
    pending_recruiters_count = int(
        db.execute(
            select(func.count(RecruiterProfile.id)).where(
                RecruiterProfile.approval_status == RecruiterApprovalStatus.PENDING
            )
        ).scalar_one()
        or 0
    )
    approved_recruiters_count = int(
        db.execute(
            select(func.count(RecruiterProfile.id)).where(
                RecruiterProfile.approval_status == RecruiterApprovalStatus.APPROVED
            )
        ).scalar_one()
        or 0
    )
    rejected_recruiters_count = int(
        db.execute(
            select(func.count(RecruiterProfile.id)).where(
                RecruiterProfile.approval_status == RecruiterApprovalStatus.REJECTED
            )
        ).scalar_one()
        or 0
    )
    total_jobs_count = int(db.execute(select(func.count(Job.id))).scalar_one() or 0)
    published_jobs_count = int(
        db.execute(select(func.count(Job.id)).where(Job.status == JobStatus.PUBLISHED)).scalar_one() or 0
    )
    total_applications_count = int(db.execute(select(func.count(JobApplication.id))).scalar_one() or 0)

    return AdminSummaryResponse(
        total_users=total_users,
        candidates_count=candidates_count,
        recruiters_count=recruiters_count,
        admins_count=admins_count,
        active_users_count=active_users_count,
        suspended_users_count=suspended_users_count,
        pending_recruiters_count=pending_recruiters_count,
        approved_recruiters_count=approved_recruiters_count,
        rejected_recruiters_count=rejected_recruiters_count,
        total_jobs_count=total_jobs_count,
        published_jobs_count=published_jobs_count,
        total_applications_count=total_applications_count,
    )


def list_recruiters(
    db: Session,
    *,
    approval_status: RecruiterApprovalStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[PendingRecruiterResponse], int]:
    """List paginated recruiter accounts optionally filtered by approval status."""
    stmt = (
        select(User)
        .join(RecruiterProfile, RecruiterProfile.user_id == User.id)
        .options(selectinload(User.recruiter_profile))
        .where(User.role == UserRole.RECRUITER)
    )
    if approval_status is not None:
        stmt = stmt.where(RecruiterProfile.approval_status == approval_status)
    stmt = stmt.order_by(User.created_at.desc(), User.id.desc())
    users, total = paginate_query(db, stmt, page=page, page_size=page_size)
    items = [
        PendingRecruiterResponse(
            user_id=user.id,
            email=user.email,
            full_name=user.full_name,
            account_status=user.account_status,
            company_name=user.recruiter_profile.company_name,
            job_title=user.recruiter_profile.job_title,
            phone=user.recruiter_profile.phone,
            approval_status=user.recruiter_profile.approval_status,
            reviewed_at=user.recruiter_profile.reviewed_at,
            review_note=user.recruiter_profile.review_note,
            created_at=user.created_at,
        )
        for user in users
        if user.recruiter_profile is not None
    ]
    return items, total


def list_users(
    db: Session,
    *,
    role: UserRole | None = None,
    account_status: AccountStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[AdminUserResponse], int]:
    """List paginated platform users with optional role and status filters."""
    stmt = select(User).options(selectinload(User.recruiter_profile))
    if role is not None:
        stmt = stmt.where(User.role == role)
    if account_status is not None:
        stmt = stmt.where(User.account_status == account_status)
    stmt = stmt.order_by(User.created_at.desc(), User.id.desc())
    users, total = paginate_query(db, stmt, page=page, page_size=page_size)
    items = [
        AdminUserResponse(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            role=user.role,
            account_status=user.account_status,
            approval_status=(
                user.recruiter_profile.approval_status
                if user.recruiter_profile is not None
                else None
            ),
            company_name=(
                user.recruiter_profile.company_name
                if user.recruiter_profile is not None
                else None
            ),
            last_login_at=user.last_login_at,
            created_at=user.created_at,
        )
        for user in users
    ]
    return items, total


def update_user_account_status(
    db: Session,
    *,
    target_user_id: UUID,
    new_status: AccountStatus,
    admin_user: User,
) -> AdminUserResponse:
    """Activate, deactivate, or suspend a non-admin account (revokes tokens if non-active)."""
    if target_user_id == admin_user.id:
        raise AuthorizationError("Administrators cannot modify their own account status.")

    user = db.execute(
        select(User)
        .options(selectinload(User.recruiter_profile))
        .where(User.id == target_user_id)
        .with_for_update()
    ).scalar_one_or_none()
    if user is None:
        raise NotFoundError("User account not found.")
    if user.role == UserRole.ADMIN:
        raise AuthorizationError("Cannot modify another administrator's account status.")

    user.account_status = new_status
    if new_status != AccountStatus.ACTIVE:
        revoke_all_user_refresh_tokens(db, user.id, revoked_at=datetime.now(timezone.utc))
    db.commit()
    db.refresh(user)

    return AdminUserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        account_status=user.account_status,
        approval_status=(
            user.recruiter_profile.approval_status
            if user.recruiter_profile is not None
            else None
        ),
        company_name=(
            user.recruiter_profile.company_name
            if user.recruiter_profile is not None
            else None
        ),
        last_login_at=user.last_login_at,
        created_at=user.created_at,
    )
