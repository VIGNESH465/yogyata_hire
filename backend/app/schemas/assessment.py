"""Phase 7 Pydantic v2 schemas for assessments, questions, assignments, and results."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import AssessmentAssignmentStatus, QuestionType


def _strip_before(value: object) -> object:
    if isinstance(value, str):
        return value.strip()
    return value


def _clean_optional_str(value: object) -> object:
    if isinstance(value, str):
        return value.strip() or None
    return value


def _validate_options_and_answers(
    question_type: QuestionType,
    options: list[str] | None,
    correct_answers: list[str] | None,
) -> tuple[list[str] | None, list[str] | None]:
    if question_type in {QuestionType.SINGLE_CHOICE, QuestionType.MULTIPLE_CHOICE}:
        if not options or len(options) < 2:
            raise ValueError("Choice questions require at least 2 options.")
        cleaned_options: list[str] = []
        seen_opts: set[str] = set()
        for raw in options:
            if not isinstance(raw, str):
                raise ValueError("Options must be strings.")
            opt = raw.strip()
            if not opt:
                raise ValueError("Options cannot contain blank values.")
            key = opt.lower()
            if key in seen_opts:
                raise ValueError(f"Duplicate option '{opt}' is not allowed.")
            seen_opts.add(key)
            cleaned_options.append(opt)
        if len(cleaned_options) < 2:
            raise ValueError("Choice questions require at least 2 non-empty unique options.")

        if not correct_answers:
            raise ValueError("correct_answers is required for objective questions.")
        cleaned_answers: list[str] = []
        seen_ans: set[str] = set()
        for raw in correct_answers:
            if not isinstance(raw, str):
                raise ValueError("correct_answers entries must be strings.")
            ans = raw.strip()
            if not ans:
                raise ValueError("correct_answers cannot contain blank values.")
            key = ans.lower()
            if key in seen_ans:
                raise ValueError(f"Duplicate correct answer '{ans}' is not allowed.")
            if key not in seen_opts:
                raise ValueError(f"Correct answer '{ans}' must match one of the options.")
            seen_ans.add(key)
            cleaned_answers.append(ans)

        if question_type == QuestionType.SINGLE_CHOICE and len(cleaned_answers) != 1:
            raise ValueError("single_choice questions must have exactly 1 correct answer.")
        return cleaned_options, cleaned_answers

    if question_type == QuestionType.TRUE_FALSE:
        if not correct_answers or len(correct_answers) != 1:
            raise ValueError(
                "true_false questions must have exactly 1 correct answer ('true' or 'false')."
            )
        ans = correct_answers[0].strip().lower()
        if ans not in {"true", "false"}:
            raise ValueError("true_false answer must be 'true' or 'false'.")
        return ["true", "false"], [ans]

    # short_answer is manually graded; options must be None.
    return None, (
        [a.strip() for a in correct_answers if isinstance(a, str) and a.strip()]
        if correct_answers
        else None
    )


class AssessmentCreate(BaseModel):
    job_id: UUID
    title: str = Field(min_length=3, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    instructions: str | None = Field(default=None, max_length=5000)
    duration_minutes: int | None = Field(default=None, ge=1, le=480)
    passing_score: float = Field(default=60.0, ge=0.0, le=100.0, allow_inf_nan=False)
    deadline: datetime | None = None
    is_published: bool = True

    @field_validator("title", mode="before")
    @classmethod
    def _strip_title(cls, value: object) -> object:
        return _strip_before(value)

    @field_validator("description", "instructions", mode="before")
    @classmethod
    def _clean_optional(cls, value: object) -> object:
        return _clean_optional_str(value)


class AssessmentUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    instructions: str | None = Field(default=None, max_length=5000)
    duration_minutes: int | None = Field(default=None, ge=1, le=480)
    passing_score: float | None = Field(default=None, ge=0.0, le=100.0, allow_inf_nan=False)
    deadline: datetime | None = None
    is_published: bool | None = None

    @field_validator("title", mode="before")
    @classmethod
    def _strip_title(cls, value: object) -> object:
        return _strip_before(value)

    @field_validator("description", "instructions", mode="before")
    @classmethod
    def _clean_optional(cls, value: object) -> object:
        return _clean_optional_str(value)


class QuestionCreate(BaseModel):
    question_type: QuestionType
    prompt: str = Field(min_length=3, max_length=5000)
    options: list[str] | None = Field(default=None, max_length=20)
    correct_answers: list[str] | None = Field(default=None, max_length=20)
    points: float = Field(default=1.0, gt=0.0, le=100.0, allow_inf_nan=False)
    order_index: int = Field(default=0, ge=0)
    explanation: str | None = Field(default=None, max_length=2000)

    @field_validator("prompt", mode="before")
    @classmethod
    def _strip_prompt(cls, value: object) -> object:
        return _strip_before(value)

    @field_validator("explanation", mode="before")
    @classmethod
    def _clean_explanation(cls, value: object) -> object:
        return _clean_optional_str(value)

    @model_validator(mode="after")
    def _validate_question(self) -> QuestionCreate:
        opts, ans = _validate_options_and_answers(
            self.question_type, self.options, self.correct_answers
        )
        self.options = opts
        self.correct_answers = ans
        return self


class QuestionUpdate(BaseModel):
    question_type: QuestionType | None = None
    prompt: str | None = Field(default=None, min_length=3, max_length=5000)
    options: list[str] | None = Field(default=None, max_length=20)
    correct_answers: list[str] | None = Field(default=None, max_length=20)
    points: float | None = Field(default=None, gt=0.0, le=100.0, allow_inf_nan=False)
    order_index: int | None = Field(default=None, ge=0)
    explanation: str | None = Field(default=None, max_length=2000)

    @field_validator("prompt", mode="before")
    @classmethod
    def _strip_prompt(cls, value: object) -> object:
        return _strip_before(value)

    @field_validator("explanation", mode="before")
    @classmethod
    def _clean_explanation(cls, value: object) -> object:
        return _clean_optional_str(value)


class QuestionRecruiterResponse(BaseModel):
    """Full question view including answer keys (recruiters only)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    assessment_id: UUID
    question_type: QuestionType
    prompt: str
    options: list[str] | None
    correct_answers: list[str] | None
    points: float
    order_index: int
    explanation: str | None
    created_at: datetime
    updated_at: datetime


class QuestionCandidateResponse(BaseModel):
    """Sanitized candidate question view — NEVER exposes answer keys or explanations."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    assessment_id: UUID
    question_type: QuestionType
    prompt: str
    options: list[str] | None
    points: float
    order_index: int


class AssessmentRecruiterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    job_id: UUID
    created_by_user_id: UUID
    title: str
    description: str | None
    instructions: str | None
    duration_minutes: int | None
    passing_score: float
    deadline: datetime | None
    is_published: bool
    questions: list[QuestionRecruiterResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class AssignAssessmentRequest(BaseModel):
    application_id: UUID
    deadline: datetime | None = None


class AnswerSubmissionItem(BaseModel):
    question_id: UUID
    selected_options: list[str] | None = Field(default=None, max_length=20)
    text_answer: str | None = Field(default=None, max_length=10000)

    @field_validator("text_answer", mode="before")
    @classmethod
    def _clean_text(cls, value: object) -> object:
        return _clean_optional_str(value)


class SubmitAssessmentRequest(BaseModel):
    answers: list[AnswerSubmissionItem] = Field(min_length=1)


class ManualGradeItem(BaseModel):
    question_id: UUID
    points_awarded: float = Field(ge=0.0, allow_inf_nan=False)
    is_correct: bool | None = None
    grader_feedback: str | None = Field(default=None, max_length=2000)

    @field_validator("grader_feedback", mode="before")
    @classmethod
    def _clean_feedback(cls, value: object) -> object:
        return _clean_optional_str(value)


class ManualGradeRequest(BaseModel):
    grades: list[ManualGradeItem] = Field(min_length=1)


class AnswerRecruiterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    question_id: UUID
    selected_options: list[str] | None
    text_answer: str | None
    is_correct: bool | None
    points_awarded: float | None
    grader_feedback: str | None


class AnswerCandidateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    question_id: UUID
    selected_options: list[str] | None
    text_answer: str | None
    points_awarded: float | None
    grader_feedback: str | None


class AssignmentCandidateResponse(BaseModel):
    id: UUID
    assessment_id: UUID
    application_id: UUID
    title: str
    description: str | None
    instructions: str | None
    duration_minutes: int | None
    passing_score: float
    status: AssessmentAssignmentStatus
    deadline: datetime | None
    started_at: datetime | None
    submitted_at: datetime | None
    evaluated_at: datetime | None
    total_score: float | None
    max_score: float | None
    percentage: float | None
    passed: bool | None
    questions: list[QuestionCandidateResponse] = Field(default_factory=list)
    answers: list[AnswerCandidateResponse] = Field(default_factory=list)


class AssignmentRecruiterResponse(BaseModel):
    id: UUID
    assessment_id: UUID
    assessment_title: str
    application_id: UUID
    candidate_user_id: UUID
    candidate_name: str | None = None
    candidate_email: str | None = None
    status: AssessmentAssignmentStatus
    deadline: datetime | None
    started_at: datetime | None
    submitted_at: datetime | None
    evaluated_at: datetime | None
    auto_score: float | None
    manual_score: float | None
    total_score: float | None
    max_score: float | None
    percentage: float | None
    passed: bool | None
    answers: list[AnswerRecruiterResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class AssessmentAutoGenerateRequest(BaseModel):
    job_id: UUID
    job_title: str | None = Field(default=None, min_length=2, max_length=200)
    difficulty: str = Field(default="intermediate", pattern="^(entry|intermediate|senior)$")
    question_count: int = Field(default=5, ge=2, le=10)
    duration_minutes: int = Field(default=30, ge=5, le=180)
    passing_score: float = Field(default=60.0, ge=0.0, le=100.0, allow_inf_nan=False)
    assign_to_shortlisted: bool = True

    @field_validator("job_title", mode="before")
    @classmethod
    def _clean_job_title(cls, value: object) -> object:
        return _clean_optional_str(value)


class AssessmentAutoGenerateResponse(BaseModel):
    assessment: AssessmentRecruiterResponse
    provider: str
    model_name: str
    assigned_count: int = 0
