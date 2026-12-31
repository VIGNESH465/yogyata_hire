"""Pydantic v2 schemas for the end-to-end automated AI hiring pipeline."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PipelineQuestionCandidate(BaseModel):
    """Candidate-safe assessment question (answer key omitted)."""

    id: str
    category: str
    source: Literal["resume", "role"] = "role"
    prompt: str
    options: list[str]
    points: float = 10.0


class PipelineQuestionRecruiter(PipelineQuestionCandidate):
    """Full assessment question including answer key and candidate response for recruiter/PDF."""

    correct_answer: str
    explanation: str | None = None
    selected_answer: str | None = None
    is_correct: bool | None = None
    points_awarded: float | None = None


class PipelineAnswerSubmitItem(BaseModel):
    question_id: str
    selected_answer: str = Field(max_length=500)


class PipelineAssessmentSubmitRequest(BaseModel):
    answers: list[PipelineAnswerSubmitItem] = Field(default_factory=list)
    auto_submitted_reason: str | None = Field(default=None, max_length=160)


class PipelineDebugSubmitRequest(BaseModel):
    code: str = Field(min_length=1, max_length=40000)
    auto_submitted_reason: str | None = Field(default=None, max_length=160)


class PipelineTabSwitchRequest(BaseModel):
    stage: Literal["assessment", "debug"]


class PipelineRecruiterDecisionRequest(BaseModel):
    decision: Literal["select", "reject"]
    custom_note: str | None = Field(default=None, max_length=2000)
    # Optional offer overrides when selecting a candidate
    compensation_amount: float | None = Field(default=None, gt=0)
    compensation_currency: str = Field(default="INR", max_length=10)
    compensation_period: str = Field(default="annual", max_length=30)
    start_date: date | None = None
    work_location: str | None = Field(default=None, max_length=150)


class PipelineCandidateResponse(BaseModel):
    """Candidate view of their pipeline state (hides answer keys & expected debug solution)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    application_id: UUID
    job_id: UUID
    job_title: str
    company_name: str | None = None
    vacancies_count: int
    stage: str
    provider: str

    # Stage 1: Resume screening (35s timer, 60/100 cutoff)
    screening_started_at: datetime | None = None
    screening_ready_at: datetime | None = None
    screening_seconds_remaining: int = 0
    resume_score: float | None = None
    resume_cutoff: float = 60.0
    resume_eligible: bool | None = None
    resume_summary: str | None = None
    matching_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    resume_highlights: list[str] = Field(default_factory=list)

    # Stage 2: Assessment (25 mins, 80% pass)
    assessment_duration_minutes: int = 25
    assessment_passing_score: float = 80.0
    assessment_started_at: datetime | None = None
    assessment_submitted_at: datetime | None = None
    assessment_seconds_remaining: int | None = None
    assessment_score: float | None = None
    assessment_passed: bool | None = None
    assessment_tab_switches: int = 0
    max_tab_switches: int = 3
    assessment_auto_submitted_reason: str | None = None
    assessment_questions: list[PipelineQuestionCandidate] = Field(default_factory=list)
    assessment_question_count: int = 0

    # Stage 3: Project debugging challenge (50 mins, 85% pass)
    debug_project_title: str | None = None
    debug_project_overview: str | None = None
    debug_problem_description: str | None = None
    debug_language: str | None = None
    debug_starter_code: str | None = None
    debug_hints: list[str] = Field(default_factory=list)
    debug_candidate_code: str | None = None
    debug_duration_minutes: int = 50
    debug_passing_score: float = 85.0
    debug_started_at: datetime | None = None
    debug_submitted_at: datetime | None = None
    debug_seconds_remaining: int | None = None
    debug_score: float | None = None
    debug_passed: bool | None = None
    debug_feedback: str | None = None
    debug_evaluation_details: dict[str, Any] = Field(default_factory=dict)
    debug_tab_switches: int = 0
    debug_auto_submitted_reason: str | None = None

    # Stage 4: Final vacancy-based result
    vacancies_snapshot: int | None = None
    final_cutoff_percentage: float | None = None
    final_overall_score: float | None = None
    final_cleared: bool | None = None
    final_result_message: str | None = None
    final_evaluated_at: datetime | None = None

    # Stage 5: HR message & 24h offer
    recruiter_decision: str | None = None
    hr_message: str | None = None
    recruiter_decided_at: datetime | None = None
    offer_id: UUID | None = None
    offer_status: str | None = None
    offer_expires_at: datetime | None = None

    created_at: datetime
    updated_at: datetime


class PipelineRecruiterResponse(PipelineCandidateResponse):
    """Full recruiter/admin view including answer keys, responses, and expected debug solution (for PDF report)."""

    candidate_user_id: UUID
    candidate_name: str
    candidate_email: str
    assessment_questions_full: list[PipelineQuestionRecruiter] = Field(default_factory=list)
    debug_expected_solution: str | None = None


class PipelineATSCheckRequest(BaseModel):
    resume_id: UUID | None = None
    job_id: UUID | None = None


class ATSSectionCheck(BaseModel):
    label: str
    passed: bool
    detail: str


class PipelineATSCheckResponse(BaseModel):
    resume_filename: str | None = None
    job_title: str | None = None
    ats_score: float
    word_count: int
    matched_keywords: list[str] = Field(default_factory=list)
    missing_keywords: list[str] = Field(default_factory=list)
    section_checks: list[ATSSectionCheck] = Field(default_factory=list)
    improvements: list[str] = Field(default_factory=list)


class PipelineTabSwitchResponse(BaseModel):
    stage: Literal["assessment", "debug"]
    tab_switches: int
    max_tab_switches: int
    auto_submitted: bool
    message: str
    pipeline: PipelineCandidateResponse
