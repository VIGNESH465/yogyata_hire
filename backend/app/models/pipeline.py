"""End-to-end AI hiring pipeline ORM model (screening -> assessment -> debug -> HR -> 24h offer)."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Any
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.models.application import JobApplication
    from app.models.job import Job
    from app.models.user import User


class InterviewPipeline(TimestampMixin, Base):
    """Stores per-application state across all automated interview stages."""

    __tablename__ = "interview_pipelines"
    __table_args__ = (
        UniqueConstraint("application_id", name="uq_interview_pipelines_application_id"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    application_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("job_applications.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    job_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("jobs.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    candidate_user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    # Current overall pipeline stage identifier
    stage: Mapped[str] = mapped_column(
        String(40),
        nullable=False,
        default="screening_pending",
        server_default="screening_pending",
        index=True,
    )
    provider: Mapped[str] = mapped_column(
        String(64), nullable=False, default="rule_based", server_default="rule_based"
    )
    model_name: Mapped[str | None] = mapped_column(String(120), nullable=True)

    # --- Stage 1: Resume Screening (35s timer, 60/100 cutoff) ---
    screening_started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    screening_ready_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    resume_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    resume_eligible: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    resume_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    matching_skills: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    missing_skills: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    resume_highlights: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)

    # --- Stage 2: Dynamic Per-Candidate Assessment (25 mins, 80% pass, tab-switch lock) ---
    assessment_questions: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    assessment_answers: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    assessment_duration_minutes: Mapped[int] = mapped_column(
        Integer, nullable=False, default=25, server_default="25"
    )
    assessment_passing_score: Mapped[float] = mapped_column(
        Float, nullable=False, default=80.0, server_default="80"
    )
    assessment_started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    assessment_submitted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    assessment_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    assessment_passed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    assessment_tab_switches: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    assessment_auto_submitted_reason: Mapped[str | None] = mapped_column(
        String(160), nullable=True
    )

    # --- Stage 3: Project Debugging Challenge (50 mins, 85% pass, tab-switch lock) ---
    debug_challenge_key: Mapped[str | None] = mapped_column(String(120), nullable=True)
    debug_project_title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    debug_project_overview: Mapped[str | None] = mapped_column(Text, nullable=True)
    debug_problem_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    debug_language: Mapped[str | None] = mapped_column(String(40), nullable=True)
    debug_starter_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    debug_expected_solution: Mapped[str | None] = mapped_column(Text, nullable=True)
    debug_hints: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    debug_evaluation_rules: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    debug_candidate_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    debug_duration_minutes: Mapped[int] = mapped_column(
        Integer, nullable=False, default=50, server_default="50"
    )
    debug_passing_score: Mapped[float] = mapped_column(
        Float, nullable=False, default=85.0, server_default="85"
    )
    debug_started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    debug_submitted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    debug_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    debug_passed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    debug_feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    debug_evaluation_details: Mapped[dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict
    )
    debug_tab_switches: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    debug_auto_submitted_reason: Mapped[str | None] = mapped_column(
        String(160), nullable=True
    )

    # --- Stage 4: Final Vacancy-Based Result ---
    vacancies_snapshot: Mapped[int | None] = mapped_column(Integer, nullable=True)
    final_cutoff_percentage: Mapped[float | None] = mapped_column(Float, nullable=True)
    final_overall_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    final_cleared: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    final_result_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    final_evaluated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # --- Stage 5: Recruiter HR Decision & Auto HR Message ---
    recruiter_decision: Mapped[str | None] = mapped_column(String(32), nullable=True)
    hr_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    recruiter_decided_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    offer_id: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)

    application: Mapped[JobApplication] = relationship(foreign_keys=[application_id])
    job: Mapped[Job] = relationship(foreign_keys=[job_id])
    candidate: Mapped[User] = relationship(foreign_keys=[candidate_user_id])
