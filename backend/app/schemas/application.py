"""Phase 5 Pydantic v2 schemas for job applications."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import ApplicationStatus


def _clean_optional_str(value: object) -> object:
    if isinstance(value, str):
        return value.strip() or None
    return value


class ApplicationCreate(BaseModel):
    job_id: UUID
    resume_id: UUID | None = None
    cover_letter: str | None = Field(default=None, max_length=5000)

    @field_validator("cover_letter", mode="before")
    @classmethod
    def _clean_cover_letter(cls, value: object) -> object:
        return _clean_optional_str(value)


class ApplicationStatusUpdate(BaseModel):
    status: ApplicationStatus
    note: str | None = Field(default=None, max_length=2000)

    @field_validator("note", mode="before")
    @classmethod
    def _clean_note(cls, value: object) -> object:
        return _clean_optional_str(value)


class ApplicationResumeUpdate(BaseModel):
    resume_id: UUID


class WithdrawRequest(BaseModel):
    note: str | None = Field(default=None, max_length=1000)

    @field_validator("note", mode="before")
    @classmethod
    def _clean_note(cls, value: object) -> object:
        return _clean_optional_str(value)


class ApplicationStatusHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    from_status: str | None
    to_status: str
    changed_by_user_id: UUID | None
    note: str | None
    created_at: datetime


class ApplicationResponse(BaseModel):
    id: UUID
    job_id: UUID
    job_title: str | None = None
    company_name: str | None = None
    candidate_user_id: UUID
    candidate_name: str | None = None
    candidate_email: str | None = None
    resume_id: UUID | None
    cover_letter: str | None
    status: ApplicationStatus
    applied_at: datetime
    withdrawn_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ApplicationDetailResponse(ApplicationResponse):
    status_history: list[ApplicationStatusHistoryResponse] = Field(default_factory=list)
