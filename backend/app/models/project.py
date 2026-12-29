"""Project assignment, submission, and AI evaluation ORM models (Phase 8)."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Any
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin
from app.models.enums import (
    AIProcessingStatus,
    ProjectAssignmentStatus,
    ProjectEvaluationSource,
    ProjectSubmissionStatus,
)

if TYPE_CHECKING:
    from app.models.application import JobApplication
    from app.models.job import Job
    from app.models.user import User


class ProjectAssignment(TimestampMixin, Base):
    """Take-home project assignment template created for a job posting."""

    __tablename__ = "project_assignments"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    job_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("jobs.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    created_by_user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    requirements: Mapped[str | None] = mapped_column(Text, nullable=True)
    evaluation_criteria: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    max_file_size_mb: Mapped[int] = mapped_column(
        Integer, nullable=False, default=20, server_default="20"
    )
    is_published: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="false",
        index=True,
    )

    job: Mapped[Job] = relationship(back_populates="project_assignments")
    created_by: Mapped[User] = relationship(foreign_keys=[created_by_user_id])
    candidate_assignments: Mapped[list[ProjectCandidateAssignment]] = relationship(
        back_populates="project",
        cascade="all, delete-orphan",
    )


class ProjectCandidateAssignment(TimestampMixin, Base):
    """Links a project assignment to a specific candidate application."""

    __tablename__ = "project_candidate_assignments"
    __table_args__ = (
        UniqueConstraint(
            "project_id", "application_id", name="uq_project_candidate_assignments_proj_app"
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    project_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("project_assignments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    application_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("job_applications.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    candidate_user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    assigned_by_user_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[ProjectAssignmentStatus] = mapped_column(
        Enum(
            ProjectAssignmentStatus,
            name="project_assignment_status",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
        server_default=ProjectAssignmentStatus.ASSIGNED.value,
        index=True,
    )

    project: Mapped[ProjectAssignment] = relationship(back_populates="candidate_assignments")
    application: Mapped[JobApplication] = relationship(foreign_keys=[application_id])
    candidate: Mapped[User] = relationship(foreign_keys=[candidate_user_id])
    assigned_by: Mapped[User | None] = relationship(foreign_keys=[assigned_by_user_id])
    submissions: Mapped[list[ProjectSubmission]] = relationship(
        back_populates="candidate_assignment",
        cascade="all, delete-orphan",
        order_by="ProjectSubmission.submitted_at.desc(), ProjectSubmission.id.desc()",
    )


class ProjectSubmission(TimestampMixin, Base):
    """Metadata and safe archive inspection summary for a submitted project ZIP or repo URL."""

    __tablename__ = "project_submissions"
    __table_args__ = (
        UniqueConstraint(
            "candidate_assignment_id",
            name="uq_project_submissions_candidate_assignment_id",
        ),
        CheckConstraint(
            "(storage_key IS NOT NULL AND stored_filename IS NOT NULL AND original_filename IS NOT NULL "
            "AND content_type IS NOT NULL AND file_size_bytes IS NOT NULL AND sha256_hash IS NOT NULL) "
            "OR (repo_url IS NOT NULL AND length(trim(repo_url)) > 0)",
            name="source_present",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    candidate_assignment_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("project_candidate_assignments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    candidate_user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    original_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    stored_filename: Mapped[str | None] = mapped_column(String(255), unique=True, nullable=True)
    storage_key: Mapped[str | None] = mapped_column(String(500), unique=True, nullable=True)
    content_type: Mapped[str | None] = mapped_column(String(120), nullable=True)
    file_size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sha256_hash: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    repo_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    archive_manifest: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    status: Mapped[ProjectSubmissionStatus] = mapped_column(
        Enum(
            ProjectSubmissionStatus,
            name="project_submission_status",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
        server_default=ProjectSubmissionStatus.SUBMITTED.value,
        index=True,
    )
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    candidate_assignment: Mapped[ProjectCandidateAssignment] = relationship(
        back_populates="submissions"
    )
    candidate: Mapped[User] = relationship(foreign_keys=[candidate_user_id])
    evaluations: Mapped[list[ProjectEvaluation]] = relationship(
        back_populates="submission",
        cascade="all, delete-orphan",
        order_by="ProjectEvaluation.created_at.desc(), ProjectEvaluation.id.desc()",
    )


class ProjectEvaluation(TimestampMixin, Base):
    """Explainable AI or manual recruiter evaluation report linked to a project submission."""

    __tablename__ = "project_evaluations"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    submission_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("project_submissions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    triggered_by_user_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    evaluator_user_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    evaluation_source: Mapped[ProjectEvaluationSource] = mapped_column(
        Enum(
            ProjectEvaluationSource,
            name="project_evaluation_source",
            native_enum=False,
            create_constraint=True,
            length=16,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
        default=ProjectEvaluationSource.AI,
        server_default=ProjectEvaluationSource.AI.value,
        index=True,
    )
    provider: Mapped[str] = mapped_column(String(64), nullable=False)
    model_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    status: Mapped[AIProcessingStatus] = mapped_column(
        Enum(
            AIProcessingStatus,
            name="project_evaluation_status",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
        index=True,
    )
    overall_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    criteria_scores: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    strengths: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    weaknesses: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    recommendations: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    submission: Mapped[ProjectSubmission] = relationship(back_populates="evaluations")
    triggered_by: Mapped[User | None] = relationship(foreign_keys=[triggered_by_user_id])
    evaluator: Mapped[User | None] = relationship(foreign_keys=[evaluator_user_id])
