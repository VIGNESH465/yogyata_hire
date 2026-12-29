"""Onboarding record and task ORM models (Phase 11)."""

from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, Integer, String, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin
from app.models.enums import OnboardingStatus, OnboardingTaskStatus

if TYPE_CHECKING:
    from app.models.application import JobApplication
    from app.models.offer import Offer
    from app.models.user import User


class OnboardingRecord(TimestampMixin, Base):
    """Onboarding workflow container created for an accepted offer."""

    __tablename__ = "onboarding_records"
    __table_args__ = (
        UniqueConstraint("application_id", name="uq_onboarding_records_application_id"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    offer_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("offers.id", ondelete="CASCADE"),
        unique=True,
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
    recruiter_user_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    status: Mapped[OnboardingStatus] = mapped_column(
        Enum(
            OnboardingStatus,
            name="onboarding_status",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
        server_default=OnboardingStatus.PENDING.value,
        index=True,
    )
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    offer: Mapped[Offer] = relationship(back_populates="onboarding_record")
    application: Mapped[JobApplication] = relationship(foreign_keys=[application_id])
    candidate: Mapped[User] = relationship(foreign_keys=[candidate_user_id])
    recruiter: Mapped[User | None] = relationship(foreign_keys=[recruiter_user_id])
    tasks: Mapped[list[OnboardingTask]] = relationship(
        back_populates="onboarding",
        cascade="all, delete-orphan",
        order_by="OnboardingTask.order_index.asc(), OnboardingTask.created_at.asc(), OnboardingTask.id.asc()",
    )


class OnboardingTask(TimestampMixin, Base):
    """Individual onboarding checklist task assigned to a new hire."""

    __tablename__ = "onboarding_tasks"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    onboarding_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("onboarding_records.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    category: Mapped[str | None] = mapped_column(String(80), nullable=True)
    is_required: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[OnboardingTaskStatus] = mapped_column(
        Enum(
            OnboardingTaskStatus,
            name="onboarding_task_status",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
        server_default=OnboardingTaskStatus.PENDING.value,
        index=True,
    )
    candidate_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    onboarding: Mapped[OnboardingRecord] = relationship(back_populates="tasks")
