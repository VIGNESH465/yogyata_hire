"""Job posting ORM model (Phase 4)."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin
from app.models.enums import EmploymentType, JobStatus

if TYPE_CHECKING:
    from app.models.application import JobApplication
    from app.models.assessment import Assessment
    from app.models.project import ProjectAssignment
    from app.models.recruiter_profile import RecruiterProfile
    from app.models.user import User


class Job(TimestampMixin, Base):
    """Job posting created and owned by an approved recruiter."""

    __tablename__ = "jobs"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    recruiter_user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    recruiter_profile_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("recruiter_profiles.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    responsibilities: Mapped[str | None] = mapped_column(Text, nullable=True)
    requirements: Mapped[str | None] = mapped_column(Text, nullable=True)
    location: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    is_remote: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false", index=True
    )
    employment_type: Mapped[EmploymentType] = mapped_column(
        Enum(
            EmploymentType,
            name="employment_type",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
        index=True,
    )
    experience_min_years: Mapped[float | None] = mapped_column(Float, nullable=True, index=True)
    experience_max_years: Mapped[float | None] = mapped_column(Float, nullable=True)
    salary_min: Mapped[float | None] = mapped_column(Numeric(14, 2), nullable=True, index=True)
    salary_max: Mapped[float | None] = mapped_column(Numeric(14, 2), nullable=True, index=True)
    salary_currency: Mapped[str] = mapped_column(
        String(10), nullable=False, default="INR", server_default="INR"
    )
    required_skills: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    preferred_skills: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    education_requirement: Mapped[str | None] = mapped_column(String(150), nullable=True)
    openings_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default="1"
    )
    application_deadline: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    status: Mapped[JobStatus] = mapped_column(
        Enum(
            JobStatus,
            name="job_status",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
        server_default=JobStatus.DRAFT.value,
        index=True,
    )
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    recruiter: Mapped[User] = relationship(foreign_keys=[recruiter_user_id])
    recruiter_profile: Mapped[RecruiterProfile] = relationship(foreign_keys=[recruiter_profile_id])
    applications: Mapped[list[JobApplication]] = relationship(
        back_populates="job",
        cascade="all, delete-orphan",
    )
    assessments: Mapped[list[Assessment]] = relationship(
        back_populates="job",
        cascade="all, delete-orphan",
    )
    project_assignments: Mapped[list[ProjectAssignment]] = relationship(
        back_populates="job",
        cascade="all, delete-orphan",
    )
