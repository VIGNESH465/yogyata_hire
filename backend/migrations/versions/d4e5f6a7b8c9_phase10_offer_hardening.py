"""phase10_offer_hardening

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-12-29 14:15:00.000000

Adds:
- Partial unique index ``uq_offers_active_application_id`` on
  ``offers (application_id) WHERE status IN ('draft', 'sent', 'accepted')``
- Check constraint ``ck_offers_compensation_positive`` (``compensation_amount > 0``)
- Extends ``notifications.event_type`` check constraint to include ``'offer_withdrawn'``
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d4e5f6a7b8c9"
down_revision: str | Sequence[str] | None = "c3d4e5f6a7b8"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_OLD_NOTIFICATION_EVENTS_SQL = (
    "event_type IN ("
    "'application_submitted', 'application_status_changed', "
    "'assessment_assigned', 'assessment_completed', "
    "'project_assigned', 'project_submitted', 'project_evaluated', "
    "'hiring_decision_updated', 'offer_received', "
    "'offer_accepted', 'offer_declined', "
    "'onboarding_task_assigned', 'onboarding_task_completed'"
    ")"
)

_NEW_NOTIFICATION_EVENTS_SQL = (
    "event_type IN ("
    "'application_submitted', 'application_status_changed', "
    "'assessment_assigned', 'assessment_completed', "
    "'project_assigned', 'project_submitted', 'project_evaluated', "
    "'hiring_decision_updated', 'offer_received', "
    "'offer_accepted', 'offer_declined', 'offer_withdrawn', "
    "'onboarding_task_assigned', 'onboarding_task_completed'"
    ")"
)


def upgrade() -> None:
    """Apply incremental Phase 10 offer hardening schema changes."""
    op.create_check_constraint(
        op.f("ck_offers_compensation_positive"),
        "offers",
        "compensation_amount > 0",
    )
    op.create_index(
        "uq_offers_active_application_id",
        "offers",
        ["application_id"],
        unique=True,
        postgresql_where=sa.text("status IN ('draft', 'sent', 'accepted')"),
        sqlite_where=sa.text("status IN ('draft', 'sent', 'accepted')"),
    )

    op.drop_constraint(
        op.f("ck_notifications_notification_event_type"),
        "notifications",
        type_="check",
    )
    op.create_check_constraint(
        op.f("ck_notifications_notification_event_type"),
        "notifications",
        _NEW_NOTIFICATION_EVENTS_SQL,
    )


def downgrade() -> None:
    """Revert Phase 10 offer hardening schema changes."""
    op.drop_constraint(
        op.f("ck_notifications_notification_event_type"),
        "notifications",
        type_="check",
    )
    op.create_check_constraint(
        op.f("ck_notifications_notification_event_type"),
        "notifications",
        _OLD_NOTIFICATION_EVENTS_SQL,
    )

    op.drop_index(
        "uq_offers_active_application_id",
        table_name="offers",
        postgresql_where=sa.text("status IN ('draft', 'sent', 'accepted')"),
        sqlite_where=sa.text("status IN ('draft', 'sent', 'accepted')"),
    )
    op.drop_constraint(
        op.f("ck_offers_compensation_positive"),
        "offers",
        type_="check",
    )
