"""Phase 8 Pydantic v2 schemas for project assignments, submissions, and evaluations."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import (
    AIProcessingStatus,
    ProjectAssignmentStatus,
    ProjectEvaluationSource,
    ProjectSubmissionStatus,
)

_MAX_FEEDBACK_ITEMS = 20
_MAX_FEEDBACK_ITEM_LENGTH = 500
_MAX_CRITERIA_ITEMS = 20


def _strip_str(value: object) -> object:
    if isinstance(value, str):
        return value.strip()
    return value


def _strip_optional_str(value: object) -> object:
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned or None
    return value


_SCORE_CONSISTENCY_TOLERANCE = Decimal("0.01")


def _validate_unique_criteria_names(names: list[str]) -> None:
    seen: set[str] = set()
    for name in names:
        key = name.strip().lower()
        if key in seen:
            raise ValueError(f"Duplicate evaluation criterion: '{name}'.")
        seen.add(key)


def _validate_overall_score_consistency(
    overall_score: float,
    criteria_scores: list[CriterionScoreResult],
) -> None:
    """Enforce consistency with the existing Phase 8 scoring calculation.

    Matches ``_evaluate_rule_based`` in ``project_evaluator.py``:
    ``overall_score = round((sum(c.score) / sum(c.max_points)) * 100.0, 2)``.
    Uses exact ``Decimal`` comparison with a ``±0.01`` percentage-point
    tolerance appropriate for two-decimal-place rounding.
    """
    if not criteria_scores:
        return
    total_score = sum(c.score for c in criteria_scores)
    total_max = sum(c.max_points for c in criteria_scores)
    if total_max <= 0:
        return
    expected = round((total_score / total_max) * 100.0, 2)
    diff = abs(Decimal(str(overall_score)) - Decimal(str(expected)))
    if diff > _SCORE_CONSISTENCY_TOLERANCE:
        raise ValueError(
            f"overall_score ({overall_score}) is inconsistent with criteria_scores "
            f"(expected {expected} ± {_SCORE_CONSISTENCY_TOLERANCE} based on "
            "(sum(score) / sum(max_points)) * 100)."
        )


def _clean_feedback_list(value: list[str]) -> list[str]:
    if len(value) > _MAX_FEEDBACK_ITEMS:
        raise ValueError(f"List may contain at most {_MAX_FEEDBACK_ITEMS} items.")
    cleaned: list[str] = []
    seen: set[str] = set()
    for item in value:
        if not isinstance(item, str):
            continue
        text = item.strip()
        if not text:
            continue
        if len(text) > _MAX_FEEDBACK_ITEM_LENGTH:
            raise ValueError(
                f"Feedback item exceeds maximum length of {_MAX_FEEDBACK_ITEM_LENGTH} characters."
            )
        lowered = text.lower()
        if lowered not in seen:
            seen.add(lowered)
            cleaned.append(text)
    return cleaned


class EvaluationCriterion(BaseModel):
    criterion: str = Field(min_length=2, max_length=150)
    description: str | None = Field(default=None, max_length=1000)
    max_points: float = Field(default=10.0, gt=0.0, le=100.0, allow_inf_nan=False)

    @field_validator("criterion", mode="before")
    @classmethod
    def _normalize_criterion(cls, value: object) -> object:
        return _strip_str(value)

    @field_validator("description", mode="before")
    @classmethod
    def _normalize_description(cls, value: object) -> object:
        return _strip_optional_str(value)


class ProjectAssignmentCreate(BaseModel):
    job_id: UUID
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=10, max_length=10000)
    requirements: str | None = Field(default=None, max_length=10000)
    evaluation_criteria: list[EvaluationCriterion] = Field(
        default_factory=list, max_length=_MAX_CRITERIA_ITEMS
    )
    deadline: datetime | None = None
    max_file_size_mb: int = Field(default=20, ge=1, le=100)
    is_published: bool = False

    @field_validator("title", "description", mode="before")
    @classmethod
    def _normalize_required_text(cls, value: object) -> object:
        return _strip_str(value)

    @field_validator("requirements", mode="before")
    @classmethod
    def _normalize_optional_text(cls, value: object) -> object:
        return _strip_optional_str(value)

    @field_validator("evaluation_criteria")
    @classmethod
    def _unique_criteria(cls, value: list[EvaluationCriterion]) -> list[EvaluationCriterion]:
        _validate_unique_criteria_names([c.criterion for c in value])
        return value


class ProjectAssignmentUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = Field(default=None, min_length=10, max_length=10000)
    requirements: str | None = Field(default=None, max_length=10000)
    evaluation_criteria: list[EvaluationCriterion] | None = Field(
        default=None, max_length=_MAX_CRITERIA_ITEMS
    )
    deadline: datetime | None = None
    max_file_size_mb: int | None = Field(default=None, ge=1, le=100)
    is_published: bool | None = None

    @field_validator("title", "description", mode="before")
    @classmethod
    def _normalize_text(cls, value: object) -> object:
        return _strip_str(value)

    @field_validator("requirements", mode="before")
    @classmethod
    def _normalize_requirements(cls, value: object) -> object:
        return _strip_optional_str(value)

    @field_validator("evaluation_criteria")
    @classmethod
    def _unique_criteria(
        cls, value: list[EvaluationCriterion] | None
    ) -> list[EvaluationCriterion] | None:
        if value is not None:
            _validate_unique_criteria_names([c.criterion for c in value])
        return value

    @model_validator(mode="after")
    def _reject_explicit_nulls(self) -> ProjectAssignmentUpdate:
        non_nullable = (
            "title",
            "description",
            "evaluation_criteria",
            "max_file_size_mb",
            "is_published",
        )
        for field_name in non_nullable:
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class ProjectAssignmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    job_id: UUID
    created_by_user_id: UUID
    title: str
    description: str
    requirements: str | None
    evaluation_criteria: list[dict[str, Any]]
    deadline: datetime | None
    max_file_size_mb: int
    is_published: bool
    created_at: datetime
    updated_at: datetime


class AssignProjectRequest(BaseModel):
    application_id: UUID
    deadline: datetime | None = None


class ProjectSubmissionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    candidate_assignment_id: UUID
    candidate_user_id: UUID
    original_filename: str | None = None
    content_type: str | None = None
    file_size_bytes: int | None = None
    sha256_hash: str | None = None
    notes: str | None = None
    repo_url: str | None = None
    archive_manifest: dict[str, Any] = Field(default_factory=dict)
    status: ProjectSubmissionStatus
    submitted_at: datetime
    created_at: datetime
    updated_at: datetime


class CriterionScoreResult(BaseModel):
    criterion: str = Field(min_length=1, max_length=150)
    score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    max_points: float = Field(gt=0.0, le=100.0, allow_inf_nan=False)
    reasoning: str = Field(min_length=1, max_length=1500)

    @field_validator("criterion", "reasoning", mode="before")
    @classmethod
    def _normalize_fields(cls, value: object) -> object:
        return _strip_str(value)

    @model_validator(mode="after")
    def _score_within_max(self) -> CriterionScoreResult:
        if self.score > self.max_points:
            raise ValueError(
                f"Criterion score ({self.score}) cannot exceed max_points ({self.max_points})."
            )
        return self


class AIProjectEvaluationPayload(BaseModel):
    """Strict schema validating AI project evaluation output before persistence."""

    overall_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    criteria_scores: list[CriterionScoreResult] = Field(
        default_factory=list, max_length=_MAX_CRITERIA_ITEMS
    )
    strengths: list[str] = Field(default_factory=list, max_length=_MAX_FEEDBACK_ITEMS)
    weaknesses: list[str] = Field(default_factory=list, max_length=_MAX_FEEDBACK_ITEMS)
    recommendations: list[str] = Field(default_factory=list, max_length=_MAX_FEEDBACK_ITEMS)
    summary: str = Field(min_length=1, max_length=4000)

    @field_validator("summary", mode="before")
    @classmethod
    def _normalize_summary(cls, value: object) -> object:
        return _strip_str(value)

    @field_validator("criteria_scores")
    @classmethod
    def _unique_criteria(cls, value: list[CriterionScoreResult]) -> list[CriterionScoreResult]:
        _validate_unique_criteria_names([c.criterion for c in value])
        return value

    @field_validator("strengths", "weaknesses", "recommendations")
    @classmethod
    def _clean_lists(cls, value: list[str]) -> list[str]:
        return _clean_feedback_list(value)

    @model_validator(mode="after")
    def _check_overall_consistency(self) -> AIProjectEvaluationPayload:
        _validate_overall_score_consistency(self.overall_score, self.criteria_scores)
        return self


class ManualProjectEvaluationRequest(BaseModel):
    """Payload for owning approved recruiter manual project evaluation."""

    overall_score: float = Field(ge=0.0, le=100.0, allow_inf_nan=False)
    criteria_scores: list[CriterionScoreResult] = Field(
        default_factory=list, max_length=_MAX_CRITERIA_ITEMS
    )
    strengths: list[str] = Field(default_factory=list, max_length=_MAX_FEEDBACK_ITEMS)
    weaknesses: list[str] = Field(default_factory=list, max_length=_MAX_FEEDBACK_ITEMS)
    recommendations: list[str] = Field(default_factory=list, max_length=_MAX_FEEDBACK_ITEMS)
    summary: str = Field(min_length=1, max_length=4000)

    @field_validator("summary", mode="before")
    @classmethod
    def _normalize_summary(cls, value: object) -> object:
        return _strip_str(value)

    @field_validator("criteria_scores")
    @classmethod
    def _unique_criteria(cls, value: list[CriterionScoreResult]) -> list[CriterionScoreResult]:
        _validate_unique_criteria_names([c.criterion for c in value])
        return value

    @field_validator("strengths", "weaknesses", "recommendations")
    @classmethod
    def _clean_lists(cls, value: list[str]) -> list[str]:
        return _clean_feedback_list(value)

    @model_validator(mode="after")
    def _check_overall_consistency(self) -> ManualProjectEvaluationRequest:
        _validate_overall_score_consistency(self.overall_score, self.criteria_scores)
        return self


class ProjectEvaluationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    submission_id: UUID
    triggered_by_user_id: UUID | None = None
    evaluator_user_id: UUID | None = None
    evaluation_source: ProjectEvaluationSource = ProjectEvaluationSource.AI
    provider: str
    model_name: str | None = None
    status: AIProcessingStatus
    overall_score: float | None = None
    criteria_scores: list[dict[str, Any]] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    summary: str | None = None
    error_message: str | None = None
    created_at: datetime
    updated_at: datetime


class ProjectCandidateAssignmentResponse(BaseModel):
    id: UUID
    project_id: UUID
    project_title: str
    project_description: str
    project_requirements: str | None
    project_is_published: bool
    evaluation_criteria: list[dict[str, Any]]
    max_file_size_mb: int
    application_id: UUID
    candidate_user_id: UUID
    candidate_name: str | None = None
    deadline: datetime | None
    status: ProjectAssignmentStatus
    submissions: list[ProjectSubmissionResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class ProjectAutoGenerateRequest(BaseModel):
    job_id: UUID
    job_title: str | None = Field(default=None, min_length=2, max_length=200)
    difficulty: str = Field(default="intermediate", pattern="^(entry|intermediate|senior)$")
    assign_to_shortlisted: bool = True

    @field_validator("job_title", mode="before")
    @classmethod
    def _clean_job_title(cls, value: object) -> object:
        return _strip_optional_str(value)


class ProjectAutoGenerateResponse(BaseModel):
    project: ProjectAssignmentResponse
    provider: str
    model_name: str
    assigned_count: int = 0
