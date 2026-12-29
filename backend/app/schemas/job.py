"""Phase 4 Pydantic v2 schemas for job postings."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import EmploymentType, JobStatus


def _strip_before(value: object) -> object:
    if isinstance(value, str):
        return value.strip()
    return value


def _clean_optional_str(value: object) -> object:
    if isinstance(value, str):
        return value.strip() or None
    return value


def _dedupe_skills(value: object) -> object:
    if value is None:
        return None
    if isinstance(value, list):
        seen: set[str] = set()
        result: list[str] = []
        for item in value:
            if not isinstance(item, str):
                continue
            cleaned = item.strip()
            key = cleaned.lower()
            if cleaned and key not in seen:
                seen.add(key)
                result.append(cleaned)
        return result
    return value


class JobCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=10, max_length=15000)
    responsibilities: str | None = Field(default=None, max_length=10000)
    requirements: str | None = Field(default=None, max_length=10000)
    location: str = Field(min_length=2, max_length=150)
    is_remote: bool = False
    employment_type: EmploymentType
    experience_min_years: float | None = Field(default=None, ge=0.0, le=50.0)
    experience_max_years: float | None = Field(default=None, ge=0.0, le=50.0)
    salary_min: float | None = Field(default=None, ge=0.0)
    salary_max: float | None = Field(default=None, ge=0.0)
    salary_currency: str = Field(default="INR", min_length=3, max_length=10)
    required_skills: list[str] = Field(default_factory=list, max_length=50)
    preferred_skills: list[str] = Field(default_factory=list, max_length=50)
    education_requirement: str | None = Field(default=None, max_length=150)
    openings_count: int = Field(default=1, ge=1, le=500)
    application_deadline: datetime | None = None
    publish_immediately: bool = False

    @field_validator("title", "description", "location", "salary_currency", mode="before")
    @classmethod
    def _strip_required(cls, value: object) -> object:
        return _strip_before(value)

    @field_validator("responsibilities", "requirements", "education_requirement", mode="before")
    @classmethod
    def _clean_optional(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("required_skills", "preferred_skills", mode="before")
    @classmethod
    def _clean_skills(cls, value: object) -> object:
        return _dedupe_skills(value)

    @model_validator(mode="after")
    def _validate_ranges(self) -> JobCreate:
        self.salary_currency = self.salary_currency.upper()
        if (
            self.experience_min_years is not None
            and self.experience_max_years is not None
            and self.experience_max_years < self.experience_min_years
        ):
            raise ValueError("experience_max_years cannot be less than experience_min_years.")
        if (
            self.salary_min is not None
            and self.salary_max is not None
            and self.salary_max < self.salary_min
        ):
            raise ValueError("salary_max cannot be less than salary_min.")
        return self


class JobUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = Field(default=None, min_length=10, max_length=15000)
    responsibilities: str | None = Field(default=None, max_length=10000)
    requirements: str | None = Field(default=None, max_length=10000)
    location: str | None = Field(default=None, min_length=2, max_length=150)
    is_remote: bool | None = None
    employment_type: EmploymentType | None = None
    experience_min_years: float | None = Field(default=None, ge=0.0, le=50.0)
    experience_max_years: float | None = Field(default=None, ge=0.0, le=50.0)
    salary_min: float | None = Field(default=None, ge=0.0)
    salary_max: float | None = Field(default=None, ge=0.0)
    salary_currency: str | None = Field(default=None, min_length=3, max_length=10)
    required_skills: list[str] | None = Field(default=None, max_length=50)
    preferred_skills: list[str] | None = Field(default=None, max_length=50)
    education_requirement: str | None = Field(default=None, max_length=150)
    openings_count: int | None = Field(default=None, ge=1, le=500)
    application_deadline: datetime | None = None

    @field_validator("title", "description", "location", "salary_currency", mode="before")
    @classmethod
    def _strip_required(cls, value: object) -> object:
        return _strip_before(value)

    @field_validator("responsibilities", "requirements", "education_requirement", mode="before")
    @classmethod
    def _clean_optional(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("required_skills", "preferred_skills", mode="before")
    @classmethod
    def _clean_skills(cls, value: object) -> object:
        return _dedupe_skills(value)


class JobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    recruiter_user_id: UUID
    recruiter_profile_id: UUID
    company_name: str | None = None
    company_location: str | None = None
    company_industry: str | None = None
    title: str
    description: str
    responsibilities: str | None
    requirements: str | None
    location: str
    is_remote: bool
    employment_type: EmploymentType
    experience_min_years: float | None
    experience_max_years: float | None
    salary_min: float | None
    salary_max: float | None
    salary_currency: str
    required_skills: list[str]
    preferred_skills: list[str]
    education_requirement: str | None
    openings_count: int
    application_deadline: datetime | None
    status: JobStatus
    published_at: datetime | None
    closed_at: datetime | None
    created_at: datetime
    updated_at: datetime
