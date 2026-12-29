"""phase8_project_hardening

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-12-29 12:30:00.000000

Adds:
- project_assignments.is_published (backfills existing rows to true; defaults new rows to false)
- Nullable file metadata columns on project_submissions for GitHub URL-only submissions
- Check constraint ck_project_submissions_source_present (ZIP metadata or non-empty repo_url)
- project_evaluations.evaluation_source ('ai' | 'manual', default 'ai') with check constraint & index
- project_evaluations.evaluator_user_id FK -> users.id (ON DELETE SET NULL) with index
- Extends notifications.event_type check constraint to allow 'project_submitted'
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = "b2c3d4e5f6a7"
down_revision: str | Sequence[str] | None = "a1b2c3d4e5f6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_SOURCE_PRESENT_SQL = (
    "(storage_key IS NOT NULL AND stored_filename IS NOT NULL AND original_filename IS NOT NULL "
    "AND content_type IS NOT NULL AND file_size_bytes IS NOT NULL AND sha256_hash IS NOT NULL) "
    "OR (repo_url IS NOT NULL AND length(trim(repo_url)) > 0)"
)

_EVAL_SOURCE_CHECK_SQL = "evaluation_source IN ('ai', 'manual')"

_OLD_NOTIFICATION_EVENTS_SQL = (
    "event_type IN ("
    "'application_submitted', 'application_status_changed', "
    "'assessment_assigned', 'assessment_completed', "
    "'project_assigned', 'project_evaluated', "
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
    "'offer_accepted', 'offer_declined', "
    "'onboarding_task_assigned', 'onboarding_task_completed'"
    ")"
)


def upgrade() -> None:
    """Apply incremental Phase 8 hardening schema changes."""
    # 1. project_assignments.is_published:
    #    - Backfill existing rows to true (preserving previous availability)
    #    - Then change server_default to false so newly created rows default to draft
    op.add_column(
        "project_assignments",
        sa.Column(
            "is_published",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
    )
    op.alter_column(
        "project_assignments",
        "is_published",
        existing_type=sa.Boolean(),
        nullable=False,
        server_default=sa.text("false"),
    )
    op.create_index(
        op.f("ix_project_assignments_is_published"),
        "project_assignments",
        ["is_published"],
        unique=False,
    )

    # 2. Allow nullable file metadata on project_submissions for URL-only submissions
    op.alter_column(
        "project_submissions",
        "original_filename",
        existing_type=sa.String(length=255),
        nullable=True,
    )
    op.alter_column(
        "project_submissions",
        "stored_filename",
        existing_type=sa.String(length=255),
        nullable=True,
    )
    op.alter_column(
        "project_submissions",
        "storage_key",
        existing_type=sa.String(length=500),
        nullable=True,
    )
    op.alter_column(
        "project_submissions",
        "content_type",
        existing_type=sa.String(length=120),
        nullable=True,
    )
    op.alter_column(
        "project_submissions",
        "file_size_bytes",
        existing_type=sa.Integer(),
        nullable=True,
    )
    op.alter_column(
        "project_submissions",
        "sha256_hash",
        existing_type=sa.String(length=64),
        nullable=True,
    )
    op.create_check_constraint(
        op.f("ck_project_submissions_source_present"),
        "project_submissions",
        _SOURCE_PRESENT_SQL,
    )

    # 3. project_evaluations: evaluation_source & evaluator_user_id
    op.add_column(
        "project_evaluations",
        sa.Column(
            "evaluation_source",
            sa.String(length=16),
            nullable=False,
            server_default="ai",
        ),
    )
    op.create_check_constraint(
        op.f("ck_project_evaluations_project_evaluation_source"),
        "project_evaluations",
        _EVAL_SOURCE_CHECK_SQL,
    )
    op.create_index(
        op.f("ix_project_evaluations_evaluation_source"),
        "project_evaluations",
        ["evaluation_source"],
        unique=False,
    )

    op.add_column(
        "project_evaluations",
        sa.Column("evaluator_user_id", sa.Uuid(), nullable=True),
    )
    op.create_index(
        op.f("ix_project_evaluations_evaluator_user_id"),
        "project_evaluations",
        ["evaluator_user_id"],
        unique=False,
    )
    op.create_foreign_key(
        op.f("fk_project_evaluations_evaluator_user_id_users"),
        "project_evaluations",
        "users",
        ["evaluator_user_id"],
        ["id"],
        ondelete="SET NULL",
    )

    # 4. Extend notification_event_type check constraint for 'project_submitted'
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
    """Revert Phase 8 hardening schema changes.

    Note: Downgrading assumes no rows violate restored constraints (e.g., no
    URL-only submissions with NULL file metadata and no 'project_submitted'
    notifications).
    """
    # 4. Revert notification_event_type check constraint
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

    # 3. Revert project_evaluations additions
    op.drop_constraint(
        op.f("fk_project_evaluations_evaluator_user_id_users"),
        "project_evaluations",
        type_="foreignkey",
    )
    op.drop_index(
        op.f("ix_project_evaluations_evaluator_user_id"),
        table_name="project_evaluations",
    )
    op.drop_column("project_evaluations", "evaluator_user_id")

    op.drop_index(
        op.f("ix_project_evaluations_evaluation_source"),
        table_name="project_evaluations",
    )
    op.drop_constraint(
        op.f("ck_project_evaluations_project_evaluation_source"),
        "project_evaluations",
        type_="check",
    )
    op.drop_column("project_evaluations", "evaluation_source")

    # 2. Revert project_submissions nullable metadata & source check
    op.drop_constraint(
        op.f("ck_project_submissions_source_present"),
        "project_submissions",
        type_="check",
    )
    op.alter_column(
        "project_submissions",
        "sha256_hash",
        existing_type=sa.String(length=64),
        nullable=False,
    )
    op.alter_column(
        "project_submissions",
        "file_size_bytes",
        existing_type=sa.Integer(),
        nullable=False,
    )
    op.alter_column(
        "project_submissions",
        "content_type",
        existing_type=sa.String(length=120),
        nullable=False,
    )
    op.alter_column(
        "project_submissions",
        "storage_key",
        existing_type=sa.String(length=500),
        nullable=False,
    )
    op.alter_column(
        "project_submissions",
        "stored_filename",
        existing_type=sa.String(length=255),
        nullable=False,
    )
    op.alter_column(
        "project_submissions",
        "original_filename",
        existing_type=sa.String(length=255),
        nullable=False,
    )

    # 1. Revert project_assignments.is_published
    op.drop_index(
        op.f("ix_project_assignments_is_published"),
        table_name="project_assignments",
    )
    op.drop_column("project_assignments", "is_published")
