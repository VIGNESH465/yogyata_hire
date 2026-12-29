"""Phase 10 Pydantic v2 schemas for employment offers and offer history."""

from __future__ import annotations

import re
from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import EmploymentType, OfferStatus
from app.utils.datetime_utils import ensure_utc, utc_now

ALLOWED_COMPENSATION_PERIODS: frozenset[str] = frozenset(
    {"annual", "monthly", "hourly", "stipend", "total"}
)
_CURRENCY_CODE_RE = re.compile(r"^[A-Za-z]{3}$")
_MAX_COMPENSATION_AMOUNT = 1_000_000_000_000.0


def _strip_required_str(value: object) -> object:
    if isinstance(value, str):
        return value.strip()
    return value


def _strip_optional_str(value: object) -> object:
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned or None
    return value


def _validate_currency(value: object) -> object:
    if not isinstance(value, str):
        return value
    cleaned = value.strip().upper()
    if not _CURRENCY_CODE_RE.match(cleaned):
        raise ValueError("compensation_currency must be a 3-letter currency code (e.g., INR, USD).")
    return cleaned


def _validate_period(value: object) -> object:
    if not isinstance(value, str):
        return value
    cleaned = value.strip().lower()
    if cleaned not in ALLOWED_COMPENSATION_PERIODS:
        allowed = ", ".join(sorted(ALLOWED_COMPENSATION_PERIODS))
        raise ValueError(f"compensation_period must be one of: {allowed}.")
    return cleaned


def _validate_start_date(value: date | None) -> date | None:
    if value is not None and value < date.today():
        raise ValueError("start_date cannot be in the past.")
    return value


def _validate_expires_at(value: datetime | None) -> datetime | None:
    if value is not None and ensure_utc(value) <= utc_now():
        raise ValueError("expires_at must be in the future.")
    return value


class OfferCreate(BaseModel):
    application_id: UUID
    job_title: str = Field(min_length=2, max_length=200)
    compensation_amount: float = Field(
        gt=0.0, lt=_MAX_COMPENSATION_AMOUNT, allow_inf_nan=False
    )
    compensation_currency: str = Field(default="INR", min_length=3, max_length=3)
    compensation_period: str = Field(default="annual", min_length=3, max_length=30)
    bonus_details: str | None = Field(default=None, max_length=2000)
    employment_type: EmploymentType
    work_location: str | None = Field(default=None, max_length=150)
    start_date: date
    expires_at: datetime
    terms: str | None = Field(default=None, max_length=10000)
    send_immediately: bool = False

    @field_validator("job_title", mode="before")
    @classmethod
    def _clean_job_title(cls, value: object) -> object:
        return _strip_required_str(value)

    @field_validator("bonus_details", "work_location", "terms", mode="before")
    @classmethod
    def _clean_optional_fields(cls, value: object) -> object:
        return _strip_optional_str(value)

    @field_validator("compensation_currency", mode="before")
    @classmethod
    def _check_currency(cls, value: object) -> object:
        return _validate_currency(value)

    @field_validator("compensation_period", mode="before")
    @classmethod
    def _check_period(cls, value: object) -> object:
        return _validate_period(value)

    @field_validator("start_date")
    @classmethod
    def _check_start_date(cls, value: date) -> date:
        result = _validate_start_date(value)
        assert result is not None
        return result

    @field_validator("expires_at")
    @classmethod
    def _check_expires_at(cls, value: datetime) -> datetime:
        result = _validate_expires_at(value)
        assert result is not None
        return result


class OfferUpdate(BaseModel):
    job_title: str | None = Field(default=None, min_length=2, max_length=200)
    compensation_amount: float | None = Field(
        default=None, gt=0.0, lt=_MAX_COMPENSATION_AMOUNT, allow_inf_nan=False
    )
    compensation_currency: str | None = Field(default=None, min_length=3, max_length=3)
    compensation_period: str | None = Field(default=None, min_length=3, max_length=30)
    bonus_details: str | None = Field(default=None, max_length=2000)
    employment_type: EmploymentType | None = None
    work_location: str | None = Field(default=None, max_length=150)
    start_date: date | None = None
    expires_at: datetime | None = None
    terms: str | None = Field(default=None, max_length=10000)

    @field_validator("job_title", mode="before")
    @classmethod
    def _clean_job_title(cls, value: object) -> object:
        return _strip_required_str(value)

    @field_validator("bonus_details", "work_location", "terms", mode="before")
    @classmethod
    def _clean_optional_fields(cls, value: object) -> object:
        return _strip_optional_str(value)

    @field_validator("compensation_currency", mode="before")
    @classmethod
    def _check_currency(cls, value: object) -> object:
        if value is None:
            return None
        return _validate_currency(value)

    @field_validator("compensation_period", mode="before")
    @classmethod
    def _check_period(cls, value: object) -> object:
        if value is None:
            return None
        return _validate_period(value)

    @field_validator("start_date")
    @classmethod
    def _check_start_date(cls, value: date | None) -> date | None:
        return _validate_start_date(value)

    @field_validator("expires_at")
    @classmethod
    def _check_expires_at(cls, value: datetime | None) -> datetime | None:
        return _validate_expires_at(value)

    @model_validator(mode="after")
    def _reject_explicit_nulls(self) -> OfferUpdate:
        non_nullable = (
            "job_title",
            "compensation_amount",
            "compensation_currency",
            "compensation_period",
            "employment_type",
            "start_date",
            "expires_at",
        )
        for field_name in non_nullable:
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class OfferCandidateDecisionRequest(BaseModel):
    note: str | None = Field(default=None, max_length=2000)

    @field_validator("note", mode="before")
    @classmethod
    def _clean_note(cls, value: object) -> object:
        return _strip_optional_str(value)


class OfferHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    from_status: str | None
    to_status: str
    changed_by_user_id: UUID | None
    note: str | None
    created_at: datetime


class OfferResponse(BaseModel):
    id: UUID
    application_id: UUID
    job_id: UUID
    company_name: str | None = None
    candidate_user_id: UUID
    candidate_name: str | None = None
    job_title: str
    compensation_amount: float
    compensation_currency: str
    compensation_period: str
    bonus_details: str | None
    employment_type: EmploymentType
    work_location: str | None
    start_date: date
    expires_at: datetime
    terms: str | None
    status: OfferStatus
    sent_at: datetime | None
    responded_at: datetime | None
    withdrawn_at: datetime | None
    candidate_note: str | None
    history: list[OfferHistoryResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
