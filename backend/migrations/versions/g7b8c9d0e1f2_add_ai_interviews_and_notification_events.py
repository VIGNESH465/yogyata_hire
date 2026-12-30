"""add_ai_interviews_and_notification_events

Revision ID: g7b8c9d0e1f2
Revises: f6a7b8c9d0e1
Create Date: 2026-12-30 13:15:00.000000

Adds:
- ``interview_sessions`` and ``interview_questions`` tables for the AI Interview module
- Extends ``notifications.event_type`` check constraint to include
  ``recruiter_approved``, ``recruiter_rejected``, ``interview_assigned``, and ``interview_completed``
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "g7b8c9d0e1f2"
down_revision: str | Sequence[str] | None = "f6a7b8c9d0e1"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_OLD_NOTIFICATION_EVENTS_SQL = (
    "event_type IN ("
    "'application_submitted', 'application_status_changed', "
    "'assessment_assigned', 'assessment_completed', "
    "'project_assigned', 'project_submitted', 'project_evaluated', "
    "'hiring_decision_updated', 'offer_received', "
    "'offer_accepted', 'offer_declined', 'offer_withdrawn', "
    "'onboarding_task_assigned', 'onboarding_task_completed', 'onboarding_completed'"
    ")"
)

_NEW_NOTIFICATION_EVENTS_SQL = (
    "event_type IN ("
    "'recruiter_approved', 'recruiter_rejected', "
    "'application_submitted', 'application_status_changed', "
    "'assessment_assigned', 'assessment_completed', "
    "'project_assigned', 'project_submitted', 'project_evaluated', "
    "'interview_assigned', 'interview_completed', "
    "'hiring_decision_updated', 'offer_received', "
    "'offer_accepted', 'offer_declined', 'offer_withdrawn', "
    "'onboarding_task_assigned', 'onboarding_task_completed', 'onboarding_completed'"
    ")"
)


def upgrade() -> None:
    """Create AI interview tables and extend notification event types."""
    op.create_table(
        "interview_sessions",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("application_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("job_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("candidate_user_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("created_by_user_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column(
            "difficulty",
            sa.Enum(
                "entry",
                "intermediate",
                "senior",
                name="interview_difficulty",
                native_enum=False,
                create_constraint=True,
                length=32,
            ),
            server_default="intermediate",
            nullable=False,
        ),
        sa.Column("focus_areas", sa.JSON(), nullable=False),
        sa.Column("question_count", sa.Integer(), nullable=False),
        sa.Column("duration_minutes", sa.Integer(), nullable=False),
        sa.Column(
            "status",
            sa.Enum(
                "assigned",
                "in_progress",
                "completed",
                name="interview_status",
                native_enum=False,
                create_constraint=True,
                length=32,
            ),
            server_default="assigned",
            nullable=False,
        ),
        sa.Column("provider", sa.String(length=64), nullable=False),
        sa.Column("model_name", sa.String(length=120), nullable=True),
        sa.Column("overall_score", sa.Float(), nullable=True),
        sa.Column("relevance_score", sa.Float(), nullable=True),
        sa.Column("technical_score", sa.Float(), nullable=True),
        sa.Column("explanation_score", sa.Float(), nullable=True),
        sa.Column("problem_solving_score", sa.Float(), nullable=True),
        sa.Column("communication_score", sa.Float(), nullable=True),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("candidate_feedback", sa.Text(), nullable=True),
        sa.Column("recruiter_notes", sa.Text(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["application_id"], ["job_applications.id"], name=op.f("fk_interview_sessions_application_id_job_applications"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], name=op.f("fk_interview_sessions_job_id_jobs"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["candidate_user_id"], ["users.id"], name=op.f("fk_interview_sessions_candidate_user_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], name=op.f("fk_interview_sessions_created_by_user_id_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_interview_sessions")),
    )
    op.create_index(op.f("ix_interview_sessions_application_id"), "interview_sessions", ["application_id"], unique=False)
    op.create_index(op.f("ix_interview_sessions_job_id"), "interview_sessions", ["job_id"], unique=False)
    op.create_index(op.f("ix_interview_sessions_candidate_user_id"), "interview_sessions", ["candidate_user_id"], unique=False)
    op.create_index(op.f("ix_interview_sessions_status"), "interview_sessions", ["status"], unique=False)

    op.create_table(
        "interview_questions",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("session_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False),
        sa.Column("category", sa.String(length=120), nullable=False),
        sa.Column("question_text", sa.Text(), nullable=False),
        sa.Column("expected_concepts", sa.JSON(), nullable=False),
        sa.Column("candidate_answer", sa.Text(), nullable=True),
        sa.Column("answered_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("score", sa.Float(), nullable=True),
        sa.Column("criteria_scores", sa.JSON(), nullable=False),
        sa.Column("feedback", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["session_id"], ["interview_sessions.id"], name=op.f("fk_interview_questions_session_id_interview_sessions"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_interview_questions")),
        sa.UniqueConstraint("session_id", "order_index", name="uq_interview_questions_session_order"),
    )
    op.create_index(op.f("ix_interview_questions_session_id"), "interview_questions", ["session_id"], unique=False)

    op.drop_constraint(op.f("ck_notifications_notification_event_type"), "notifications", type_="check")
    op.create_check_constraint(
        op.f("ck_notifications_notification_event_type"),
        "notifications",
        _NEW_NOTIFICATION_EVENTS_SQL,
    )


def downgrade() -> None:
    """Revert AI interview tables and notification check constraint."""
    op.drop_constraint(op.f("ck_notifications_notification_event_type"), "notifications", type_="check")
    op.create_check_constraint(
        op.f("ck_notifications_notification_event_type"),
        "notifications",
        _OLD_NOTIFICATION_EVENTS_SQL,
    )
    op.drop_index(op.f("ix_interview_questions_session_id"), table_name="interview_questions")
    op.drop_table("interview_questions")
    op.drop_index(op.f("ix_interview_sessions_status"), table_name="interview_sessions")
    op.drop_index(op.f("ix_interview_sessions_candidate_user_id"), table_name="interview_sessions")
    op.drop_index(op.f("ix_interview_sessions_job_id"), table_name="interview_sessions")
    op.drop_index(op.f("ix_interview_sessions_application_id"), table_name="interview_sessions")
    op.drop_table("interview_sessions")
