"""phase2_email_outbox

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
Create Date: 2026-12-29 17:52:00.000000

Adds:
- Transactional ``email_outbox`` table for durable Resend email delivery
- Unique constraint ``uq_email_outbox_idempotency_key``
- Check constraints for event type, status, attempts, and max_attempts
- Composite indexes for pending delivery, retry scheduling, and stale lock recovery
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "f6a7b8c9d0e1"
down_revision: str | Sequence[str] | None = "e5f6a7b8c9d0"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_EMAIL_EVENT_TYPES_SQL = (
    "event_type IN ("
    "'candidate_welcome', 'recruiter_registered', 'admin_recruiter_registered', "
    "'recruiter_approved', 'recruiter_rejected', "
    "'candidate_selected', 'candidate_rejected', "
    "'offer_sent', 'offer_accepted_candidate', 'offer_accepted_recruiter', "
    "'offer_declined_candidate', 'offer_declined_recruiter', 'offer_withdrawn'"
    ")"
)

_EMAIL_OUTBOX_STATUSES_SQL = (
    "status IN ('pending', 'processing', 'sent', 'failed')"
)


def upgrade() -> None:
    """Create the transactional email_outbox table and supporting constraints/indexes."""
    op.create_table(
        "email_outbox",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("event_type", sa.String(length=64), nullable=False),
        sa.Column("recipient_email", sa.String(length=255), nullable=False),
        sa.Column("subject", sa.String(length=255), nullable=False),
        sa.Column("template_data", sa.JSON(), nullable=False),
        sa.Column("idempotency_key", sa.String(length=180), nullable=False),
        sa.Column(
            "status",
            sa.String(length=32),
            server_default="pending",
            nullable=False,
        ),
        sa.Column(
            "attempts",
            sa.Integer(),
            server_default="0",
            nullable=False,
        ),
        sa.Column(
            "max_attempts",
            sa.Integer(),
            server_default="5",
            nullable=False,
        ),
        sa.Column("next_retry_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("locked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("provider_message_id", sa.String(length=128), nullable=True),
        sa.Column("last_error_code", sa.String(length=64), nullable=True),
        sa.Column("last_error_message", sa.String(length=255), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            _EMAIL_EVENT_TYPES_SQL,
            name="email_event_type",
        ),
        sa.CheckConstraint(
            _EMAIL_OUTBOX_STATUSES_SQL,
            name="email_outbox_status",
        ),
        sa.CheckConstraint(
            "attempts >= 0",
            name="attempts_non_negative",
        ),
        sa.CheckConstraint(
            "max_attempts >= 1",
            name="max_attempts_positive",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_email_outbox")),
        sa.UniqueConstraint("idempotency_key", name="uq_email_outbox_idempotency_key"),
    )
    op.create_index(
        op.f("ix_email_outbox_event_type"),
        "email_outbox",
        ["event_type"],
        unique=False,
    )
    op.create_index(
        "ix_email_outbox_status_next_retry_at",
        "email_outbox",
        ["status", "next_retry_at"],
        unique=False,
    )
    op.create_index(
        "ix_email_outbox_status_locked_at",
        "email_outbox",
        ["status", "locked_at"],
        unique=False,
    )


def downgrade() -> None:
    """Drop the transactional email_outbox table cleanly."""
    op.drop_index("ix_email_outbox_status_locked_at", table_name="email_outbox")
    op.drop_index("ix_email_outbox_status_next_retry_at", table_name="email_outbox")
    op.drop_index(op.f("ix_email_outbox_event_type"), table_name="email_outbox")
    op.drop_table("email_outbox")
