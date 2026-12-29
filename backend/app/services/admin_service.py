"""Administrator service logic for reviewing recruiter registrations."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings, get_settings
from app.models.enums import RecruiterApprovalStatus, UserRole
from app.models.recruiter_profile import RecruiterProfile
from app.models.user import User
from app.schemas.admin import PendingRecruiterResponse, RecruiterDecisionResponse
from app.services.auth_service import revoke_all_user_refresh_tokens
from app.services.exceptions import ConflictError, NotFoundError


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
