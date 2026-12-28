"""Pydantic v2 schemas for administrator recruiter approval workflows."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import AccountStatus, RecruiterApprovalStatus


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
    """Summary item for pending recruiter registrations awaiting review."""

    model_config = ConfigDict(frozen=True)

    user_id: UUID
    email: str
    full_name: str
    account_status: AccountStatus
    company_name: str
    job_title: str | None
    phone: str | None
    approval_status: RecruiterApprovalStatus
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
