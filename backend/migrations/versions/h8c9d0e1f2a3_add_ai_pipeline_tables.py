"""add_ai_pipeline_tables

Revision ID: h8c9d0e1f2a3
Revises: g7b8c9d0e1f2
Create Date: 2026-12-31 10:40:00.000000

Adds ``interview_pipelines`` table supporting the automated multi-stage hiring pipeline:
- 35-second resume screening gate (60/100 eligibility)
- Dynamic per-candidate resume + role assessment (25 mins, 80% pass, tab-switch lock)
- AI project debugging challenge (50 mins, 85% pass, hints, tab-switch lock)
- Dynamic vacancy-based final eligibility calculation
- Automatic AI HR message & 24-hour offer handoff
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "h8c9d0e1f2a3"
down_revision: str | Sequence[str] | None = "g7b8c9d0e1f2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "interview_pipelines",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("application_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("job_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("candidate_user_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("stage", sa.String(length=40), server_default="screening_pending", nullable=False),
        sa.Column("provider", sa.String(length=64), server_default="rule_based", nullable=False),
        sa.Column("model_name", sa.String(length=120), nullable=True),
        # Stage 1: Resume screening
        sa.Column("screening_started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("screening_ready_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("resume_score", sa.Float(), nullable=True),
        sa.Column("resume_eligible", sa.Boolean(), nullable=True),
        sa.Column("resume_summary", sa.Text(), nullable=True),
        sa.Column("matching_skills", sa.JSON(), nullable=False),
        sa.Column("missing_skills", sa.JSON(), nullable=False),
        sa.Column("resume_highlights", sa.JSON(), nullable=False),
        # Stage 2: Assessment
        sa.Column("assessment_questions", sa.JSON(), nullable=False),
        sa.Column("assessment_answers", sa.JSON(), nullable=False),
        sa.Column("assessment_duration_minutes", sa.Integer(), server_default="25", nullable=False),
        sa.Column("assessment_passing_score", sa.Float(), server_default="80", nullable=False),
        sa.Column("assessment_started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("assessment_submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("assessment_score", sa.Float(), nullable=True),
        sa.Column("assessment_passed", sa.Boolean(), nullable=True),
        sa.Column("assessment_tab_switches", sa.Integer(), server_default="0", nullable=False),
        sa.Column("assessment_auto_submitted_reason", sa.String(length=160), nullable=True),
        # Stage 3: Project debugging challenge
        sa.Column("debug_challenge_key", sa.String(length=120), nullable=True),
        sa.Column("debug_project_title", sa.String(length=200), nullable=True),
        sa.Column("debug_project_overview", sa.Text(), nullable=True),
        sa.Column("debug_problem_description", sa.Text(), nullable=True),
        sa.Column("debug_language", sa.String(length=40), nullable=True),
        sa.Column("debug_starter_code", sa.Text(), nullable=True),
        sa.Column("debug_expected_solution", sa.Text(), nullable=True),
        sa.Column("debug_hints", sa.JSON(), nullable=False),
        sa.Column("debug_evaluation_rules", sa.JSON(), nullable=False),
        sa.Column("debug_candidate_code", sa.Text(), nullable=True),
        sa.Column("debug_duration_minutes", sa.Integer(), server_default="50", nullable=False),
        sa.Column("debug_passing_score", sa.Float(), server_default="85", nullable=False),
        sa.Column("debug_started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("debug_submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("debug_score", sa.Float(), nullable=True),
        sa.Column("debug_passed", sa.Boolean(), nullable=True),
        sa.Column("debug_feedback", sa.Text(), nullable=True),
        sa.Column("debug_evaluation_details", sa.JSON(), nullable=False),
        sa.Column("debug_tab_switches", sa.Integer(), server_default="0", nullable=False),
        sa.Column("debug_auto_submitted_reason", sa.String(length=160), nullable=True),
        # Stage 4: Final vacancy-based result
        sa.Column("vacancies_snapshot", sa.Integer(), nullable=True),
        sa.Column("final_cutoff_percentage", sa.Float(), nullable=True),
        sa.Column("final_overall_score", sa.Float(), nullable=True),
        sa.Column("final_cleared", sa.Boolean(), nullable=True),
        sa.Column("final_result_message", sa.Text(), nullable=True),
        sa.Column("final_evaluated_at", sa.DateTime(timezone=True), nullable=True),
        # Stage 5: Recruiter HR decision & auto HR message
        sa.Column("recruiter_decision", sa.String(length=32), nullable=True),
        sa.Column("hr_message", sa.Text(), nullable=True),
        sa.Column("recruiter_decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("offer_id", sa.Uuid(as_uuid=True), nullable=True),
        # Timestamps
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(
            ["application_id"],
            ["job_applications.id"],
            name=op.f("fk_interview_pipelines_application_id_job_applications"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["job_id"],
            ["jobs.id"],
            name=op.f("fk_interview_pipelines_job_id_jobs"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["candidate_user_id"],
            ["users.id"],
            name=op.f("fk_interview_pipelines_candidate_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_interview_pipelines")),
        sa.UniqueConstraint("application_id", name="uq_interview_pipelines_application_id"),
    )
    op.create_index(
        op.f("ix_interview_pipelines_application_id"),
        "interview_pipelines",
        ["application_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_interview_pipelines_job_id"),
        "interview_pipelines",
        ["job_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_interview_pipelines_candidate_user_id"),
        "interview_pipelines",
        ["candidate_user_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_interview_pipelines_stage"),
        "interview_pipelines",
        ["stage"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_interview_pipelines_stage"), table_name="interview_pipelines")
    op.drop_index(op.f("ix_interview_pipelines_candidate_user_id"), table_name="interview_pipelines")
    op.drop_index(op.f("ix_interview_pipelines_job_id"), table_name="interview_pipelines")
    op.drop_index(op.f("ix_interview_pipelines_application_id"), table_name="interview_pipelines")
    op.drop_table("interview_pipelines")
