"""Employment offer and offer history ORM models (Phase 10)."""

from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    Uuid,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin
from app.models.enums import EmploymentType, OfferStatus

if TYPE_CHECKING:
    from app.models.application import JobApplication
    from app.models.job import Job
    from app.models.onboarding import OnboardingRecord
    from app.models.user import User


class Offer(TimestampMixin, Base):
    """Employment offer extended by a recruiter to a selected candidate."""

    __tablename__ = "offers"
    __table_args__ = (
        CheckConstraint("compensation_amount > 0", name="compensation_positive"),
        Index(
            "uq_offers_active_application_id",
            "application_id",
            unique=True,
            postgresql_where=text("status IN ('draft', 'sent', 'accepted')"),
            sqlite_where=text("status IN ('draft', 'sent', 'accepted')"),
        ),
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
    created_by_user_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    job_title: Mapped[str] = mapped_column(String(200), nullable=False)
    compensation_amount: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    compensation_currency: Mapped[str] = mapped_column(
        String(10), nullable=False, default="INR", server_default="INR"
    )
    compensation_period: Mapped[str] = mapped_column(
        String(30), nullable=False, default="annual", server_default="annual"
    )
    bonus_details: Mapped[str | None] = mapped_column(Text, nullable=True)
    employment_type: Mapped[EmploymentType] = mapped_column(
        Enum(
            EmploymentType,
            name="offer_employment_type",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
    )
    work_location: Mapped[str | None] = mapped_column(String(150), nullable=True)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    terms: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[OfferStatus] = mapped_column(
        Enum(
            OfferStatus,
            name="offer_status",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
        server_default=OfferStatus.DRAFT.value,
        index=True,
    )
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    withdrawn_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    candidate_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    application: Mapped[JobApplication] = relationship(back_populates="offers")
    job: Mapped[Job] = relationship(foreign_keys=[job_id])
    candidate: Mapped[User] = relationship(foreign_keys=[candidate_user_id])
    created_by: Mapped[User | None] = relationship(foreign_keys=[created_by_user_id])
    history: Mapped[list[OfferHistory]] = relationship(
        back_populates="offer",
        cascade="all, delete-orphan",
        order_by="OfferHistory.created_at.desc(), OfferHistory.id.desc()",
    )
    onboarding_record: Mapped[OnboardingRecord | None] = relationship(
        back_populates="offer",
        uselist=False,
        cascade="all, delete-orphan",
    )


class OfferHistory(Base):
    """Immutable audit trail of offer state transitions."""

    __tablename__ = "offer_history"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    offer_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("offers.id", ondelete="CASCADE"),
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

    offer: Mapped[Offer] = relationship(back_populates="history")
    changed_by: Mapped[User | None] = relationship(foreign_keys=[changed_by_user_id])
