"""Phase 9 Pydantic v2 schemas for hiring decisions and consolidated review packets."""

from __future__ import annotations

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import (
    ApplicationStatus,
    AssessmentAssignmentStatus,
    EmploymentType,
    HiringDecisionType,
    OfferStatus,
    SkillProficiency,
)
from app.schemas.application import ApplicationStatusHistoryResponse
from app.schemas.assessment import AssignmentRecruiterResponse
from app.schemas.project import ProjectEvaluationResponse
from app.schemas.screening import ResumeScreeningResponse


def _strip_optional_text(value: object) -> object:
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned or None
    return value


class HiringDecisionCreate(BaseModel):
    """Payload for recording an append-only recruiter hiring decision."""

    decision: HiringDecisionType
    reason: str | None = Field(default=None, max_length=3000)
    feedback: str | None = Field(default=None, max_length=3000)
    internal_notes: str | None = Field(default=None, max_length=4000)

    @field_validator("reason", "feedback", "internal_notes", mode="before")
    @classmethod
    def _normalize_optional_fields(cls, value: object) -> object:
        return _strip_optional_text(value)


class HiringDecisionResponse(BaseModel):
    """Full hiring decision record (owning approved recruiter or admin only)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    application_id: UUID
    decided_by_user_id: UUID | None
    decision: HiringDecisionType
    previous_application_status: str | None
    new_application_status: str | None
    reason: str | None
    feedback: str | None
    internal_notes: str | None
    created_at: datetime
    updated_at: datetime


class HiringDecisionCandidateResponse(BaseModel):
    """Candidate-safe decision view (excludes internal_notes, reason, and decided_by_user_id)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    application_id: UUID
    decision: HiringDecisionType
    previous_application_status: str | None
    new_application_status: str | None
    feedback: str | None
    created_at: datetime
    updated_at: datetime


class CandidateSkillSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    proficiency: SkillProficiency
    years_of_experience: float | None = None


class CandidateProjectSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    title: str
    description: str | None = None
    tech_stack: list[str] = Field(default_factory=list)
    project_url: str | None = None
    repo_url: str | None = None


class CandidateProfileSummary(BaseModel):
    headline: str | None = None
    location: str | None = None
    bio: str | None = None
    linkedin_url: str | None = None
    github_url: str | None = None
    portfolio_url: str | None = None
    skills: list[CandidateSkillSummary] = Field(default_factory=list)
    projects: list[CandidateProjectSummary] = Field(default_factory=list)


class AssessmentSummaryItem(BaseModel):
    id: UUID
    assessment_id: UUID
    assessment_title: str
    status: AssessmentAssignmentStatus
    total_score: float | None = None
    max_score: float | None = None
    percentage: float | None = None
    passed: bool | None = None
    submitted_at: datetime | None = None
    evaluated_at: datetime | None = None


class OfferSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    job_title: str
    status: OfferStatus
    compensation_amount: float
    compensation_currency: str
    compensation_period: str
    employment_type: EmploymentType
    start_date: date
    expires_at: datetime
    sent_at: datetime | None = None
    responded_at: datetime | None = None
    created_at: datetime


class CandidateReviewPacketResponse(BaseModel):
    """Consolidated recruiter/admin review packet combining all evaluation stages."""

    application_id: UUID
    job_id: UUID
    job_title: str
    candidate_user_id: UUID
    candidate_name: str
    candidate_email: str
    application_status: ApplicationStatus
    resume_id: UUID | None
    cover_letter: str | None
    applied_at: datetime
    candidate_profile: CandidateProfileSummary | None = None
    status_history: list[ApplicationStatusHistoryResponse] = Field(default_factory=list)
    screenings: list[ResumeScreeningResponse] = Field(default_factory=list)
    assessments: list[AssignmentRecruiterResponse] = Field(default_factory=list)
    assessment_summaries: list[AssessmentSummaryItem] = Field(default_factory=list)
    project_evaluations: list[ProjectEvaluationResponse] = Field(default_factory=list)
    latest_offer: OfferSummary | None = None
    decisions: list[HiringDecisionResponse] = Field(default_factory=list)


class PipelineSummaryResponse(BaseModel):
    """Aggregate application-status and hiring-decision counts for a job posting."""

    job_id: UUID
    job_title: str
    total_applications: int
    applications_by_status: dict[str, int]
    total_decisions: int
    decisions_by_type: dict[str, int]
