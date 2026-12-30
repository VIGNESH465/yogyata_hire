"""Pydantic v2 schemas for administrator recruiter approval workflows."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import AccountStatus, RecruiterApprovalStatus, UserRole


class RecruiterReviewRequest(BaseModel):
    """Optional note supplied when an admin approves or rejects a recruiter."""

    review_note: str | None = Field(default=None, max_length=1000)

    @field_validator("review_note")
    @classmethod
    def _clean_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip() or None


class PendingRecruiterResponse(BaseModel):
    """Summary item for recruiter registrations."""

    model_config = ConfigDict(frozen=True)

    user_id: UUID
    email: str
    full_name: str
    account_status: AccountStatus
    company_name: str
    job_title: str | None
    phone: str | None
    approval_status: RecruiterApprovalStatus
    reviewed_at: datetime | None = None
    review_note: str | None = None
    created_at: datetime


class RecruiterDecisionResponse(BaseModel):
    """Response returned after approving or rejecting a recruiter."""

    model_config = ConfigDict(frozen=True)

    user_id: UUID
    email: str
    full_name: str
    company_name: str
    approval_status: RecruiterApprovalStatus
    reviewed_by_user_id: UUID | None
    reviewed_at: datetime | None
    review_note: str | None


class AdminSummaryResponse(BaseModel):
    """Real aggregate platform metrics computed directly from PostgreSQL."""

    model_config = ConfigDict(frozen=True)

    total_users: int
    candidates_count: int
    recruiters_count: int
    admins_count: int
    active_users_count: int
    suspended_users_count: int
    pending_recruiters_count: int
    approved_recruiters_count: int
    rejected_recruiters_count: int
    total_jobs_count: int
    published_jobs_count: int
    total_applications_count: int


class AdminUserResponse(BaseModel):
    """Summary row for admin user management."""

    model_config = ConfigDict(frozen=True)

    id: UUID
    email: str
    full_name: str
    role: UserRole
    account_status: AccountStatus
    approval_status: RecruiterApprovalStatus | None = None
    company_name: str | None = None
    last_login_at: datetime | None
    created_at: datetime


class AccountStatusUpdateRequest(BaseModel):
    """Payload to activate, deactivate, or suspend a non-admin account."""

    account_status: AccountStatus
