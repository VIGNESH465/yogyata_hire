"""phase11_onboarding_notifications_hardening

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-12-29 14:28:00.000000

Adds:
- Unique constraint ``uq_onboarding_records_application_id`` on
  ``onboarding_records.application_id``
- Extends ``notifications.event_type`` check constraint to include
  ``'onboarding_completed'``
"""
from __future__ import annotations

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e5f6a7b8c9d0"
down_revision: str | Sequence[str] | None = "d4e5f6a7b8c9"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_OLD_NOTIFICATION_EVENTS_SQL = (
    "event_type IN ("
    "'application_submitted', 'application_status_changed', "
    "'assessment_assigned', 'assessment_completed', "
    "'project_assigned', 'project_submitted', 'project_evaluated', "
    "'hiring_decision_updated', 'offer_received', "
    "'offer_accepted', 'offer_declined', 'offer_withdrawn', "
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
    "'onboarding_task_assigned', 'onboarding_task_completed', 'onboarding_completed'"
    ")"
)


def upgrade() -> None:
    """Apply incremental Phase 11 onboarding and notification schema changes."""
    op.create_unique_constraint(
        "uq_onboarding_records_application_id",
        "onboarding_records",
        ["application_id"],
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
    """Revert Phase 11 onboarding and notification schema changes."""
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
    op.drop_constraint(
        "uq_onboarding_records_application_id",
        "onboarding_records",
        type_="unique",
    )
