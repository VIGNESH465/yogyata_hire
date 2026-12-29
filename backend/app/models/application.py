"""Job application and status history ORM models (Phase 5)."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import (
    DateTime,
    Enum,
    ForeignKey,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin
from app.models.enums import ApplicationStatus

if TYPE_CHECKING:
    from app.models.candidate_profile import CandidateResume
    from app.models.hiring_decision import HiringDecision
    from app.models.job import Job
    from app.models.offer import Offer
    from app.models.screening import ResumeScreening
    from app.models.user import User


class JobApplication(TimestampMixin, Base):
    """Represents a candidate applying to a specific job posting."""

    __tablename__ = "job_applications"
    __table_args__ = (
        UniqueConstraint("job_id", "candidate_user_id", name="uq_job_applications_job_candidate"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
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
    resume_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("candidate_resumes.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    cover_letter: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[ApplicationStatus] = mapped_column(
        Enum(
            ApplicationStatus,
            name="application_status",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
        server_default=ApplicationStatus.APPLIED.value,
        index=True,
    )
    applied_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    withdrawn_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    job: Mapped[Job] = relationship(back_populates="applications")
    candidate: Mapped[User] = relationship(foreign_keys=[candidate_user_id])
    resume: Mapped[CandidateResume | None] = relationship(foreign_keys=[resume_id])
    status_history: Mapped[list[ApplicationStatusHistory]] = relationship(
        back_populates="application",
        cascade="all, delete-orphan",
        order_by="ApplicationStatusHistory.created_at.desc(), ApplicationStatusHistory.id.desc()",
    )
    screenings: Mapped[list[ResumeScreening]] = relationship(
        back_populates="application",
        cascade="all, delete-orphan",
        order_by="ResumeScreening.created_at.desc()",
    )
    hiring_decisions: Mapped[list[HiringDecision]] = relationship(
        back_populates="application",
        cascade="all, delete-orphan",
        order_by="HiringDecision.created_at.desc(), HiringDecision.id.desc()",
    )
    offers: Mapped[list[Offer]] = relationship(
        back_populates="application",
        cascade="all, delete-orphan",
        order_by="Offer.created_at.desc()",
    )


class ApplicationStatusHistory(Base):
    """Immutable audit trail of application status transitions."""

    __tablename__ = "application_status_history"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    application_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("job_applications.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    from_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    to_status: Mapped[str] = mapped_column(String(32), nullable=False)
    changed_by_user_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    application: Mapped[JobApplication] = relationship(back_populates="status_history")
    changed_by: Mapped[User | None] = relationship(foreign_keys=[changed_by_user_id])
