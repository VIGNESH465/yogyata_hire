"""Phase 6 Pydantic v2 schemas for AI resume screening reports."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import AIProcessingStatus

MAX_SKILLS_LIST = 100
MAX_SKILL_LENGTH = 100
MAX_TEXT_LIST = 50
MAX_TEXT_ITEM_LENGTH = 500


def _clean_dedup_list(
    value: list[str],
    *,
    max_items: int,
    max_item_length: int,
) -> list[str]:
    seen: set[str] = set()
    cleaned: list[str] = []
    for item in value:
        if not isinstance(item, str):
            continue
        text = item.strip()
        if not text:
            continue
        if len(text) > max_item_length:
            text = text[:max_item_length]
        key = text.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(text)
            if len(cleaned) >= max_items:
                break
    return cleaned


class ScreeningExtractedData(BaseModel):
    """Validated structured data extracted from a candidate resume/profile."""

    skills: list[str] = Field(default_factory=list, max_length=MAX_SKILLS_LIST)
    education: list[str] = Field(default_factory=list, max_length=MAX_TEXT_LIST)
    experience_summary: list[str] = Field(default_factory=list, max_length=MAX_TEXT_LIST)
    projects_summary: list[str] = Field(default_factory=list, max_length=MAX_TEXT_LIST)
    estimated_years_experience: float | None = Field(
        default=None, ge=0.0, le=60.0, allow_inf_nan=False
    )
    qualifications: list[str] = Field(default_factory=list, max_length=MAX_TEXT_LIST)
    missing_information_notes: list[str] = Field(default_factory=list, max_length=MAX_TEXT_LIST)
    summary: str | None = Field(default=None, max_length=2000)

    @field_validator("skills")
    @classmethod
    def _norm_skills(cls, value: list[str]) -> list[str]:
        return _clean_dedup_list(value, max_items=MAX_SKILLS_LIST, max_item_length=MAX_SKILL_LENGTH)

    @field_validator(
        "education",
        "experience_summary",
        "projects_summary",
        "qualifications",
        "missing_information_notes",
    )
    @classmethod
    def _norm_text_lists(cls, value: list[str]) -> list[str]:
        return _clean_dedup_list(value, max_items=MAX_TEXT_LIST, max_item_length=MAX_TEXT_ITEM_LENGTH)

    @field_validator("summary")
    @classmethod
    def _clean_summary(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip() or None


class AIScreeningPayload(BaseModel):
    """Strict schema validating AI provider JSON output before DB persistence."""

    overall_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    skills_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    experience_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    education_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    matching_skills: list[str] = Field(default_factory=list, max_length=MAX_SKILLS_LIST)
    missing_skills: list[str] = Field(default_factory=list, max_length=MAX_SKILLS_LIST)
    unverified_skills: list[str] = Field(default_factory=list, max_length=MAX_SKILLS_LIST)
    data_completeness: Literal["sufficient", "partial", "insufficient"] = "sufficient"
    missing_information_notes: list[str] = Field(default_factory=list, max_length=MAX_TEXT_LIST)
    extracted_data: ScreeningExtractedData = Field(default_factory=ScreeningExtractedData)
    score_breakdown: dict[str, Any] = Field(default_factory=dict)
    recommendation_summary: str = Field(min_length=1, max_length=3000)

    @field_validator("matching_skills", "missing_skills", "unverified_skills")
    @classmethod
    def _norm_skills(cls, value: list[str]) -> list[str]:
        return _clean_dedup_list(value, max_items=MAX_SKILLS_LIST, max_item_length=MAX_SKILL_LENGTH)

    @field_validator("missing_information_notes")
    @classmethod
    def _norm_notes(cls, value: list[str]) -> list[str]:
        return _clean_dedup_list(value, max_items=MAX_TEXT_LIST, max_item_length=MAX_TEXT_ITEM_LENGTH)

    @field_validator("recommendation_summary", mode="before")
    @classmethod
    def _strip_summary(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value

    @model_validator(mode="after")
    def _prevent_skill_overlap(self) -> AIScreeningPayload:
        matched_lower = {s.lower() for s in self.matching_skills}
        missing_lower = {s.lower() for s in self.missing_skills}
        unverified_lower = {s.lower() for s in self.unverified_skills}

        if matched_lower & missing_lower:
            raise ValueError(
                "Invalid screening output: overlapping skills found in matching_skills and missing_skills."
            )
        if matched_lower & unverified_lower:
            raise ValueError(
                "Invalid screening output: overlapping skills found in matching_skills and unverified_skills."
            )
        return self


class ResumeScreeningResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    application_id: UUID
    job_id: UUID
    candidate_user_id: UUID
    resume_id: UUID | None
    triggered_by_user_id: UUID | None
    provider: str
    model_name: str | None
    status: AIProcessingStatus
    overall_score: float | None
    skills_score: float | None
    experience_score: float | None
    education_score: float | None
    matching_skills: list[str]
    missing_skills: list[str]
    extracted_data: dict[str, Any]
    score_breakdown: dict[str, Any]
    recommendation_summary: str | None
    error_message: str | None
    created_at: datetime
    updated_at: datetime


class ScreeningConfigStatusResponse(BaseModel):
    provider: str
    configured: bool
    provider_type: str
    message: str


class CandidateScreeningResponse(BaseModel):
    """Candidate-safe screening summary — omits numeric scores and internal recruiter fields."""

    id: UUID
    application_id: UUID
    job_id: UUID
    status: AIProcessingStatus
    matching_skills: list[str]
    missing_skills: list[str]
    data_completeness: str | None = None
    missing_information_notes: list[str] = Field(default_factory=list)
    recommendation_summary: str | None = None
    created_at: datetime
