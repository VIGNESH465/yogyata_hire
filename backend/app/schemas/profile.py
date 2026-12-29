"""Pydantic v2 schemas for candidate and recruiter profile management."""

from __future__ import annotations

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import ExtractionStatus, RecruiterApprovalStatus, SkillProficiency
from app.schemas.auth import _validate_and_normalize_email


def _clean_optional_str(value: object) -> object:
    if isinstance(value, str):
        return value.strip() or None
    return value


def _strip_str_before_validation(value: object) -> object:
    if isinstance(value, str):
        return value.strip()
    return value


def _clean_tech_stack(value: object) -> object:
    if value is None:
        return None
    if isinstance(value, list):
        return [item.strip() for item in value if isinstance(item, str) and item.strip()][:30]
    return value


def _validate_optional_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not (cleaned.startswith("https://") or cleaned.startswith("http://")):
        raise ValueError("URL must start with http:// or https://.")
    return cleaned


def _validate_optional_email(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    return _validate_and_normalize_email(cleaned)


class CandidateProfileUpdate(BaseModel):
    """Partial update payload for a candidate's core profile information."""

    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    headline: str | None = Field(default=None, max_length=150)
    phone: str | None = Field(default=None, max_length=30)
    location: str | None = Field(default=None, max_length=150)
    bio: str | None = Field(default=None, max_length=4000)
    linkedin_url: str | None = Field(default=None, max_length=255)
    github_url: str | None = Field(default=None, max_length=255)
    portfolio_url: str | None = Field(default=None, max_length=255)

    @field_validator("full_name", mode="before")
    @classmethod
    def _strip_full_name(cls, value: object) -> object:
        return _strip_str_before_validation(value)

    @field_validator("headline", "phone", "location", "bio", mode="before")
    @classmethod
    def _clean_fields(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("linkedin_url", "github_url", "portfolio_url")
    @classmethod
    def _check_urls(cls, value: str | None) -> str | None:
        return _validate_optional_url(value)


class EducationCreate(BaseModel):
    institution: str = Field(min_length=2, max_length=200)
    degree: str = Field(min_length=1, max_length=150)
    field_of_study: str | None = Field(default=None, max_length=150)
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool = False
    grade: str | None = Field(default=None, max_length=50)
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("institution", "degree", mode="before")
    @classmethod
    def _strip_required(cls, value: object) -> object:
        return _strip_str_before_validation(value)

    @field_validator("field_of_study", "grade", "description", mode="before")
    @classmethod
    def _clean_optional(cls, value: object) -> object:
        return _clean_optional_str(value)

    @model_validator(mode="after")
    def _check_dates(self) -> EducationCreate:
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date cannot be earlier than start_date.")
        if self.is_current:
            self.end_date = None
        return self


class EducationUpdate(BaseModel):
    institution: str | None = Field(default=None, min_length=2, max_length=200)
    degree: str | None = Field(default=None, min_length=1, max_length=150)
    field_of_study: str | None = Field(default=None, max_length=150)
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool | None = None
    grade: str | None = Field(default=None, max_length=50)
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("institution", "degree", mode="before")
    @classmethod
    def _strip_required(cls, value: object) -> object:
        return _strip_str_before_validation(value)

    @field_validator("field_of_study", "grade", "description", mode="before")
    @classmethod
    def _clean_optional(cls, value: object) -> object:
        return _clean_optional_str(value)


class EducationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    institution: str
    degree: str
    field_of_study: str | None
    start_date: date | None
    end_date: date | None
    is_current: bool
    grade: str | None
    description: str | None
    created_at: datetime
    updated_at: datetime


class SkillCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    proficiency: SkillProficiency = SkillProficiency.INTERMEDIATE
    years_of_experience: float | None = Field(default=None, ge=0.0, le=60.0)

    @field_validator("name", mode="before")
    @classmethod
    def _strip_name(cls, value: object) -> object:
        return _strip_str_before_validation(value)


class SkillUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    proficiency: SkillProficiency | None = None
    years_of_experience: float | None = Field(default=None, ge=0.0, le=60.0)

    @field_validator("name", mode="before")
    @classmethod
    def _strip_name(cls, value: object) -> object:
        return _strip_str_before_validation(value)


class SkillResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    proficiency: SkillProficiency
    years_of_experience: float | None
    created_at: datetime
    updated_at: datetime


class ExperienceCreate(BaseModel):
    company_name: str = Field(min_length=1, max_length=150)
    job_title: str = Field(min_length=1, max_length=150)
    location: str | None = Field(default=None, max_length=150)
    start_date: date
    end_date: date | None = None
    is_current: bool = False
    description: str | None = Field(default=None, max_length=4000)

    @field_validator("company_name", "job_title", mode="before")
    @classmethod
    def _strip_required(cls, value: object) -> object:
        return _strip_str_before_validation(value)

    @field_validator("location", "description", mode="before")
    @classmethod
    def _clean_optional(cls, value: object) -> object:
        return _clean_optional_str(value)

    @model_validator(mode="after")
    def _check_dates(self) -> ExperienceCreate:
        if self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date cannot be earlier than start_date.")
        if self.is_current:
            self.end_date = None
        return self


class ExperienceUpdate(BaseModel):
    company_name: str | None = Field(default=None, min_length=1, max_length=150)
    job_title: str | None = Field(default=None, min_length=1, max_length=150)
    location: str | None = Field(default=None, max_length=150)
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool | None = None
    description: str | None = Field(default=None, max_length=4000)

    @field_validator("company_name", "job_title", mode="before")
    @classmethod
    def _strip_required(cls, value: object) -> object:
        return _strip_str_before_validation(value)

    @field_validator("location", "description", mode="before")
    @classmethod
    def _clean_optional(cls, value: object) -> object:
        return _clean_optional_str(value)


class ExperienceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    company_name: str
    job_title: str
    location: str | None
    start_date: date
    end_date: date | None
    is_current: bool
    description: str | None
    created_at: datetime
    updated_at: datetime


class CandidateProjectCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    tech_stack: list[str] = Field(default_factory=list, max_length=30)
    project_url: str | None = Field(default=None, max_length=255)
    repo_url: str | None = Field(default=None, max_length=255)
    start_date: date | None = None
    end_date: date | None = None

    @field_validator("title", mode="before")
    @classmethod
    def _strip_title(cls, value: object) -> object:
        return _strip_str_before_validation(value)

    @field_validator("description", mode="before")
    @classmethod
    def _clean_description(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("project_url", "repo_url")
    @classmethod
    def _check_urls(cls, value: str | None) -> str | None:
        return _validate_optional_url(value)

    @field_validator("tech_stack", mode="before")
    @classmethod
    def _clean_stack(cls, value: object) -> object:
        return _clean_tech_stack(value)

    @model_validator(mode="after")
    def _check_dates(self) -> CandidateProjectCreate:
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date cannot be earlier than start_date.")
        return self


class CandidateProjectUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    tech_stack: list[str] | None = Field(default=None, max_length=30)
    project_url: str | None = Field(default=None, max_length=255)
    repo_url: str | None = Field(default=None, max_length=255)
    start_date: date | None = None
    end_date: date | None = None

    @field_validator("title", mode="before")
    @classmethod
    def _strip_title(cls, value: object) -> object:
        return _strip_str_before_validation(value)

    @field_validator("description", mode="before")
    @classmethod
    def _clean_description(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("tech_stack", mode="before")
    @classmethod
    def _clean_stack(cls, value: object) -> object:
        return _clean_tech_stack(value)

    @field_validator("project_url", "repo_url")
    @classmethod
    def _check_urls(cls, value: str | None) -> str | None:
        return _validate_optional_url(value)


class CandidateProjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    description: str | None
    tech_stack: list[str]
    project_url: str | None
    repo_url: str | None
    start_date: date | None
    end_date: date | None
    created_at: datetime
    updated_at: datetime


class AchievementCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    issuer: str | None = Field(default=None, max_length=150)
    achieved_date: date | None = None
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("title", mode="before")
    @classmethod
    def _strip_title(cls, value: object) -> object:
        return _strip_str_before_validation(value)

    @field_validator("issuer", "description", mode="before")
    @classmethod
    def _clean_optional(cls, value: object) -> object:
        return _clean_optional_str(value)


class AchievementUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    issuer: str | None = Field(default=None, max_length=150)
    achieved_date: date | None = None
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("title", mode="before")
    @classmethod
    def _strip_title(cls, value: object) -> object:
        return _strip_str_before_validation(value)

    @field_validator("issuer", "description", mode="before")
    @classmethod
    def _clean_optional(cls, value: object) -> object:
        return _clean_optional_str(value)


class AchievementResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    issuer: str | None
    achieved_date: date | None
    description: str | None
    created_at: datetime
    updated_at: datetime


class ResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    original_filename: str
    content_type: str
    file_size_bytes: int
    sha256_hash: str
    is_primary: bool
    extraction_status: ExtractionStatus
    created_at: datetime
    updated_at: datetime


class CandidateFullProfileResponse(BaseModel):
    id: UUID
    user_id: UUID
    full_name: str
    email: str
    headline: str | None
    phone: str | None
    location: str | None
    bio: str | None
    linkedin_url: str | None
    github_url: str | None
    portfolio_url: str | None
    educations: list[EducationResponse] = Field(default_factory=list)
    skills: list[SkillResponse] = Field(default_factory=list)
    experiences: list[ExperienceResponse] = Field(default_factory=list)
    projects: list[CandidateProjectResponse] = Field(default_factory=list)
    achievements: list[AchievementResponse] = Field(default_factory=list)
    resumes: list[ResumeResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class RecruiterProfileUpdate(BaseModel):
    """Partial update payload for a recruiter's personal and company profile."""

    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    company_name: str | None = Field(default=None, min_length=1, max_length=150)
    job_title: str | None = Field(default=None, max_length=150)
    phone: str | None = Field(default=None, max_length=30)
    company_description: str | None = Field(default=None, max_length=5000)
    industry: str | None = Field(default=None, max_length=120)
    company_website: str | None = Field(default=None, max_length=255)
    company_size: str | None = Field(default=None, max_length=50)
    company_location: str | None = Field(default=None, max_length=150)
    contact_email: str | None = Field(default=None, max_length=255)
    contact_phone: str | None = Field(default=None, max_length=30)

    @field_validator("full_name", "company_name", mode="before")
    @classmethod
    def _strip_required(cls, value: object) -> object:
        return _strip_str_before_validation(value)

    @field_validator(
        "job_title",
        "phone",
        "company_description",
        "industry",
        "company_size",
        "company_location",
        "contact_phone",
        mode="before",
    )
    @classmethod
    def _clean(cls, value: object) -> object:
        return _clean_optional_str(value)

    @field_validator("company_website")
    @classmethod
    def _check_website(cls, value: str | None) -> str | None:
        return _validate_optional_url(value)

    @field_validator("contact_email")
    @classmethod
    def _check_contact_email(cls, value: str | None) -> str | None:
        return _validate_optional_email(value)


class RecruiterFullProfileResponse(BaseModel):
    id: UUID
    user_id: UUID
    full_name: str
    email: str
    company_name: str
    job_title: str | None
    phone: str | None
    company_description: str | None
    industry: str | None
    company_website: str | None
    company_size: str | None
    company_location: str | None
    contact_email: str | None
    contact_phone: str | None
    approval_status: RecruiterApprovalStatus
    reviewed_at: datetime | None
    review_note: str | None
    created_at: datetime
    updated_at: datetime
