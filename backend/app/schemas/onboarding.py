"""Phase 11 Pydantic v2 schemas for onboarding records and checklist tasks.

Status vs. progress semantics:
- ``progress_percentage`` is always calculated across **all** tasks
  (``completed_tasks / total_tasks * 100``; ``0.0`` when ``total_tasks == 0``),
  even if optional tasks remain incomplete.
- ``required_progress_percentage`` is calculated across **required** tasks only
  (``completed_required_tasks / required_tasks * 100``; ``0.0`` when
  ``required_tasks == 0``).
- ``OnboardingRecord.status`` becomes ``completed`` when all required tasks are
  completed (or when all tasks are completed if no required tasks exist; with
  zero tasks it remains ``pending``). Optional incomplete tasks do not prevent
  completion.
- ``is_overdue`` is computed per task as ``due_date < date.today()`` while
  ``status != completed``.
"""

from __future__ import annotations

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import OnboardingStatus, OnboardingTaskStatus

_MAX_ORDER_INDEX = 10_000


def _strip_required_str(value: object) -> object:
    if isinstance(value, str):
        return value.strip()
    return value


def _strip_optional_str(value: object) -> object:
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned or None
    return value


class OnboardingTaskCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=3000)
    category: str | None = Field(default=None, max_length=80)
    is_required: bool = True
    due_date: date | None = None
    order_index: int = Field(default=0, ge=0, le=_MAX_ORDER_INDEX)

    @field_validator("title", mode="before")
    @classmethod
    def _clean_title(cls, value: object) -> object:
        return _strip_required_str(value)

    @field_validator("description", "category", mode="before")
    @classmethod
    def _clean_optional_fields(cls, value: object) -> object:
        return _strip_optional_str(value)


class OnboardingTaskRecruiterUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=3000)
    category: str | None = Field(default=None, max_length=80)
    is_required: bool | None = None
    due_date: date | None = None
    order_index: int | None = Field(default=None, ge=0, le=_MAX_ORDER_INDEX)
    status: OnboardingTaskStatus | None = None

    @field_validator("title", mode="before")
    @classmethod
    def _clean_title(cls, value: object) -> object:
        return _strip_required_str(value)

    @field_validator("description", "category", mode="before")
    @classmethod
    def _clean_optional_fields(cls, value: object) -> object:
        return _strip_optional_str(value)

    @model_validator(mode="after")
    def _reject_explicit_nulls(self) -> OnboardingTaskRecruiterUpdate:
        for field_name in ("title", "is_required", "order_index", "status"):
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class OnboardingTaskCandidateUpdate(BaseModel):
    status: OnboardingTaskStatus
    candidate_notes: str | None = Field(default=None, max_length=2000)

    @field_validator("candidate_notes", mode="before")
    @classmethod
    def _clean_notes(cls, value: object) -> object:
        return _strip_optional_str(value)


class OnboardingTaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    onboarding_id: UUID
    title: str
    description: str | None
    category: str | None
    is_required: bool
    due_date: date | None
    order_index: int
    status: OnboardingTaskStatus
    candidate_notes: str | None
    completed_at: datetime | None
    is_overdue: bool = False
    created_at: datetime
    updated_at: datetime


class OnboardingRecordResponse(BaseModel):
    """Onboarding record response including all-task and required-task progress metrics."""

    id: UUID
    offer_id: UUID
    application_id: UUID
    candidate_user_id: UUID
    candidate_name: str | None = None
    recruiter_user_id: UUID | None
    status: OnboardingStatus
    start_date: date | None
    completed_at: datetime | None
    total_tasks: int
    completed_tasks: int
    progress_percentage: float
    required_tasks: int
    completed_required_tasks: int
    required_progress_percentage: float
    tasks: list[OnboardingTaskResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
