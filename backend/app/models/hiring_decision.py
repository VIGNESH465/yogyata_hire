"""Hiring decision ORM model (Phase 9)."""

from __future__ import annotations

from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import Enum, ForeignKey, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin
from app.models.enums import HiringDecisionType

if TYPE_CHECKING:
    from app.models.application import JobApplication
    from app.models.user import User


class HiringDecision(TimestampMixin, Base):
    """Historical record of recruiter hiring decisions and feedback."""

    __tablename__ = "hiring_decisions"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    application_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("job_applications.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    decided_by_user_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    decision: Mapped[HiringDecisionType] = mapped_column(
        Enum(
            HiringDecisionType,
            name="hiring_decision_type",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda enum_cls: [m.value for m in enum_cls],
        ),
        nullable=False,
        index=True,
    )
    previous_application_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    new_application_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    internal_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    application: Mapped[JobApplication] = relationship(back_populates="hiring_decisions")
    decided_by: Mapped[User | None] = relationship(foreign_keys=[decided_by_user_id])
