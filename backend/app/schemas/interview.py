"""Pydantic v2 schemas for AI-assisted interview sessions, questions, and evaluations."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import InterviewDifficulty, InterviewStatus


def _clean_optional_str(value: object) -> object:
    if isinstance(value, str):
        return value.strip() or None
    return value


class InterviewCreateRequest(BaseModel):
    application_id: UUID
    difficulty: InterviewDifficulty = InterviewDifficulty.INTERMEDIATE
    focus_areas: list[str] = Field(default_factory=list, max_length=10)
    question_count: int = Field(default=5, ge=2, le=10)
    duration_minutes: int = Field(default=30, ge=10, le=120)

    @field_validator("focus_areas", mode="before")
    @classmethod
    def _clean_focus_areas(cls, value: object) -> list[str]:
        if not isinstance(value, list):
            return []
        seen: set[str] = set()
        cleaned: list[str] = []
        for item in value:
            if not isinstance(item, str):
                continue
            text = item.strip()[:80]
            key = text.lower()
            if text and key not in seen:
                seen.add(key)
                cleaned.append(text)
        return cleaned[:10]


class InterviewAnswerSubmitRequest(BaseModel):
    question_id: UUID
    answer: str = Field(min_length=1, max_length=8000)

    @field_validator("answer", mode="before")
    @classmethod
    def _strip_answer(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value


class InterviewRecruiterNotesRequest(BaseModel):
    recruiter_notes: str | None = Field(default=None, max_length=4000)

    @field_validator("recruiter_notes", mode="before")
    @classmethod
    def _clean_notes(cls, value: object) -> object:
        return _clean_optional_str(value)


class GeneratedInterviewQuestion(BaseModel):
    category: str = Field(min_length=2, max_length=120)
    question_text: str = Field(min_length=10, max_length=2000)
    expected_concepts: list[str] = Field(default_factory=list, max_length=10)


class AIInterviewQuestionsPayload(BaseModel):
    questions: list[GeneratedInterviewQuestion] = Field(min_length=1, max_length=15)


class InterviewQuestionCriteriaScores(BaseModel):
    relevance: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    technical_understanding: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    explanation_quality: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    problem_solving: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    communication_clarity: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)


class AIQuestionEvaluationItem(BaseModel):
    question_id: str
    score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    criteria_scores: InterviewQuestionCriteriaScores
    feedback: str = Field(min_length=1, max_length=2000)


class AIInterviewEvaluationPayload(BaseModel):
    overall_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    relevance_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    technical_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    explanation_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    problem_solving_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    communication_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    summary: str = Field(min_length=1, max_length=3000)
    candidate_feedback: str = Field(min_length=1, max_length=2000)
    question_evaluations: list[AIQuestionEvaluationItem] = Field(min_length=1)


class InterviewQuestionCandidateResponse(BaseModel):
    """Sanitized candidate view — never exposes expected_concepts."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    order_index: int
    category: str
    question_text: str
    candidate_answer: str | None
    answered_at: datetime | None
    feedback: str | None


class InterviewQuestionRecruiterResponse(BaseModel):
    """Full recruiter/admin question view including rubric concepts and scores."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    order_index: int
    category: str
    question_text: str
    expected_concepts: list[str]
    candidate_answer: str | None
    answered_at: datetime | None
    score: float | None
    criteria_scores: dict[str, Any]
    feedback: str | None


class InterviewCandidateResponse(BaseModel):
    """Candidate-safe interview view (no internal notes, rubric keys, or numeric scores)."""

    id: UUID
    application_id: UUID
    job_id: UUID
    job_title: str | None = None
    company_name: str | None = None
    difficulty: InterviewDifficulty
    focus_areas: list[str]
    question_count: int
    duration_minutes: int
    status: InterviewStatus
    provider: str
    candidate_feedback: str | None
    started_at: datetime | None
    completed_at: datetime | None
    questions: list[InterviewQuestionCandidateResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class InterviewRecruiterResponse(BaseModel):
    """Full recruiter/admin interview view including evaluation scores and notes."""

    id: UUID
    application_id: UUID
    job_id: UUID
    job_title: str | None = None
    company_name: str | None = None
    candidate_user_id: UUID
    candidate_name: str | None = None
    candidate_email: str | None = None
    difficulty: InterviewDifficulty
    focus_areas: list[str]
    question_count: int
    duration_minutes: int
    status: InterviewStatus
    provider: str
    model_name: str | None
    overall_score: float | None
    relevance_score: float | None
    technical_score: float | None
    explanation_score: float | None
    problem_solving_score: float | None
    communication_score: float | None
    summary: str | None
    candidate_feedback: str | None
    recruiter_notes: str | None
    error_message: str | None
    started_at: datetime | None
    completed_at: datetime | None
    questions: list[InterviewQuestionRecruiterResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
