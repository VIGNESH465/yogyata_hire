"""add_phases_3_to_11_tables

Revision ID: a1b2c3d4e5f6
Revises: 5f231c2cb770
Create Date: 2026-12-29 10:30:00.000000

"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = "a1b2c3d4e5f6"
down_revision: str | Sequence[str] | None = "5f231c2cb770"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Apply incremental schema changes for Phases 3 through 11."""
    # --- Phase 3: Extend existing candidate_profiles & recruiter_profiles ---
    op.add_column("candidate_profiles", sa.Column("linkedin_url", sa.String(length=255), nullable=True))
    op.add_column("candidate_profiles", sa.Column("github_url", sa.String(length=255), nullable=True))
    op.add_column("candidate_profiles", sa.Column("portfolio_url", sa.String(length=255), nullable=True))

    op.add_column("recruiter_profiles", sa.Column("company_description", sa.Text(), nullable=True))
    op.add_column("recruiter_profiles", sa.Column("industry", sa.String(length=120), nullable=True))
    op.add_column("recruiter_profiles", sa.Column("company_website", sa.String(length=255), nullable=True))
    op.add_column("recruiter_profiles", sa.Column("company_size", sa.String(length=50), nullable=True))
    op.add_column("recruiter_profiles", sa.Column("company_location", sa.String(length=150), nullable=True))
    op.add_column("recruiter_profiles", sa.Column("contact_email", sa.String(length=255), nullable=True))
    op.add_column("recruiter_profiles", sa.Column("contact_phone", sa.String(length=30), nullable=True))

    # --- Phase 3: Candidate detail tables ---
    op.create_table(
        "candidate_educations",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_profile_id", sa.Uuid(), nullable=False),
        sa.Column("institution", sa.String(length=200), nullable=False),
        sa.Column("degree", sa.String(length=150), nullable=False),
        sa.Column("field_of_study", sa.String(length=150), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("is_current", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("grade", sa.String(length=50), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["candidate_profile_id"],
            ["candidate_profiles.id"],
            name=op.f("fk_candidate_educations_candidate_profile_id_candidate_profiles"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_candidate_educations")),
    )
    op.create_index(op.f("ix_candidate_educations_candidate_profile_id"), "candidate_educations", ["candidate_profile_id"], unique=False)

    op.create_table(
        "candidate_skills",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_profile_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("normalized_name", sa.String(length=100), nullable=False),
        sa.Column(
            "proficiency",
            sa.Enum("beginner", "intermediate", "advanced", "expert", name="skill_proficiency", native_enum=False, create_constraint=True, length=32),
            server_default="intermediate",
            nullable=False,
        ),
        sa.Column("years_of_experience", sa.Float(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["candidate_profile_id"],
            ["candidate_profiles.id"],
            name=op.f("fk_candidate_skills_candidate_profile_id_candidate_profiles"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_candidate_skills")),
        sa.UniqueConstraint("candidate_profile_id", "normalized_name", name="uq_candidate_skills_profile_name"),
    )
    op.create_index(op.f("ix_candidate_skills_candidate_profile_id"), "candidate_skills", ["candidate_profile_id"], unique=False)
    op.create_index(op.f("ix_candidate_skills_normalized_name"), "candidate_skills", ["normalized_name"], unique=False)

    op.create_table(
        "candidate_experiences",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_profile_id", sa.Uuid(), nullable=False),
        sa.Column("company_name", sa.String(length=150), nullable=False),
        sa.Column("job_title", sa.String(length=150), nullable=False),
        sa.Column("location", sa.String(length=150), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("is_current", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["candidate_profile_id"],
            ["candidate_profiles.id"],
            name=op.f("fk_candidate_experiences_candidate_profile_id_candidate_profiles"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_candidate_experiences")),
    )
    op.create_index(op.f("ix_candidate_experiences_candidate_profile_id"), "candidate_experiences", ["candidate_profile_id"], unique=False)

    op.create_table(
        "candidate_projects",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_profile_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("tech_stack", sa.JSON(), nullable=False),
        sa.Column("project_url", sa.String(length=255), nullable=True),
        sa.Column("repo_url", sa.String(length=255), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["candidate_profile_id"],
            ["candidate_profiles.id"],
            name=op.f("fk_candidate_projects_candidate_profile_id_candidate_profiles"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_candidate_projects")),
    )
    op.create_index(op.f("ix_candidate_projects_candidate_profile_id"), "candidate_projects", ["candidate_profile_id"], unique=False)

    op.create_table(
        "candidate_achievements",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_profile_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("issuer", sa.String(length=150), nullable=True),
        sa.Column("achieved_date", sa.Date(), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["candidate_profile_id"],
            ["candidate_profiles.id"],
            name=op.f("fk_candidate_achievements_candidate_profile_id_candidate_profiles"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_candidate_achievements")),
    )
    op.create_index(op.f("ix_candidate_achievements_candidate_profile_id"), "candidate_achievements", ["candidate_profile_id"], unique=False)

    op.create_table(
        "candidate_resumes",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_profile_id", sa.Uuid(), nullable=False),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("stored_filename", sa.String(length=255), nullable=False),
        sa.Column("storage_key", sa.String(length=500), nullable=False),
        sa.Column("content_type", sa.String(length=120), nullable=False),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False),
        sa.Column("sha256_hash", sa.String(length=64), nullable=False),
        sa.Column("is_primary", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("extracted_text", sa.Text(), nullable=True),
        sa.Column(
            "extraction_status",
            sa.Enum("completed", "partial", "failed", name="extraction_status", native_enum=False, create_constraint=True, length=32),
            server_default="completed",
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["candidate_profile_id"],
            ["candidate_profiles.id"],
            name=op.f("fk_candidate_resumes_candidate_profile_id_candidate_profiles"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_candidate_resumes")),
        sa.UniqueConstraint("stored_filename", name=op.f("uq_candidate_resumes_stored_filename")),
        sa.UniqueConstraint("storage_key", name=op.f("uq_candidate_resumes_storage_key")),
    )
    op.create_index(op.f("ix_candidate_resumes_candidate_profile_id"), "candidate_resumes", ["candidate_profile_id"], unique=False)
    op.create_index(op.f("ix_candidate_resumes_sha256_hash"), "candidate_resumes", ["sha256_hash"], unique=False)

    # --- Phase 4: Jobs ---
    op.create_table(
        "jobs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("recruiter_user_id", sa.Uuid(), nullable=False),
        sa.Column("recruiter_profile_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("responsibilities", sa.Text(), nullable=True),
        sa.Column("requirements", sa.Text(), nullable=True),
        sa.Column("location", sa.String(length=150), nullable=False),
        sa.Column("is_remote", sa.Boolean(), server_default="false", nullable=False),
        sa.Column(
            "employment_type",
            sa.Enum("full_time", "part_time", "contract", "internship", "freelance", name="employment_type", native_enum=False, create_constraint=True, length=32),
            nullable=False,
        ),
        sa.Column("experience_min_years", sa.Float(), nullable=True),
        sa.Column("experience_max_years", sa.Float(), nullable=True),
        sa.Column("salary_min", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("salary_max", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("salary_currency", sa.String(length=10), server_default="INR", nullable=False),
        sa.Column("required_skills", sa.JSON(), nullable=False),
        sa.Column("preferred_skills", sa.JSON(), nullable=False),
        sa.Column("education_requirement", sa.String(length=150), nullable=True),
        sa.Column("openings_count", sa.Integer(), server_default="1", nullable=False),
        sa.Column("application_deadline", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "status",
            sa.Enum("draft", "published", "closed", "archived", name="job_status", native_enum=False, create_constraint=True, length=32),
            server_default="draft",
            nullable=False,
        ),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["recruiter_profile_id"], ["recruiter_profiles.id"], name=op.f("fk_jobs_recruiter_profile_id_recruiter_profiles"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["recruiter_user_id"], ["users.id"], name=op.f("fk_jobs_recruiter_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_jobs")),
    )
    op.create_index(op.f("ix_jobs_employment_type"), "jobs", ["employment_type"], unique=False)
    op.create_index(op.f("ix_jobs_experience_min_years"), "jobs", ["experience_min_years"], unique=False)
    op.create_index(op.f("ix_jobs_is_remote"), "jobs", ["is_remote"], unique=False)
    op.create_index(op.f("ix_jobs_location"), "jobs", ["location"], unique=False)
    op.create_index(op.f("ix_jobs_recruiter_profile_id"), "jobs", ["recruiter_profile_id"], unique=False)
    op.create_index(op.f("ix_jobs_recruiter_user_id"), "jobs", ["recruiter_user_id"], unique=False)
    op.create_index(op.f("ix_jobs_salary_max"), "jobs", ["salary_max"], unique=False)
    op.create_index(op.f("ix_jobs_salary_min"), "jobs", ["salary_min"], unique=False)
    op.create_index(op.f("ix_jobs_status"), "jobs", ["status"], unique=False)
    op.create_index(op.f("ix_jobs_title"), "jobs", ["title"], unique=False)

    # --- Phase 5: Job Applications ---
    op.create_table(
        "job_applications",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_user_id", sa.Uuid(), nullable=False),
        sa.Column("resume_id", sa.Uuid(), nullable=True),
        sa.Column("cover_letter", sa.Text(), nullable=True),
        sa.Column(
            "status",
            sa.Enum("applied", "screening", "shortlisted", "assessment", "project_evaluation", "selected", "rejected", "withdrawn", name="application_status", native_enum=False, create_constraint=True, length=32),
            server_default="applied",
            nullable=False,
        ),
        sa.Column("applied_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("withdrawn_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["candidate_user_id"], ["users.id"], name=op.f("fk_job_applications_candidate_user_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], name=op.f("fk_job_applications_job_id_jobs"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["resume_id"], ["candidate_resumes.id"], name=op.f("fk_job_applications_resume_id_candidate_resumes"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_job_applications")),
        sa.UniqueConstraint("job_id", "candidate_user_id", name="uq_job_applications_job_candidate"),
    )
    op.create_index(op.f("ix_job_applications_candidate_user_id"), "job_applications", ["candidate_user_id"], unique=False)
    op.create_index(op.f("ix_job_applications_job_id"), "job_applications", ["job_id"], unique=False)
    op.create_index(op.f("ix_job_applications_resume_id"), "job_applications", ["resume_id"], unique=False)
    op.create_index(op.f("ix_job_applications_status"), "job_applications", ["status"], unique=False)

    op.create_table(
        "application_status_history",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("application_id", sa.Uuid(), nullable=False),
        sa.Column("from_status", sa.String(length=32), nullable=True),
        sa.Column("to_status", sa.String(length=32), nullable=False),
        sa.Column("changed_by_user_id", sa.Uuid(), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["application_id"], ["job_applications.id"], name=op.f("fk_application_status_history_application_id_job_applications"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["changed_by_user_id"], ["users.id"], name=op.f("fk_application_status_history_changed_by_user_id_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_application_status_history")),
    )
    op.create_index(op.f("ix_application_status_history_application_id"), "application_status_history", ["application_id"], unique=False)

    # --- Phase 6: Resume Screenings ---
    op.create_table(
        "resume_screenings",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("application_id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_user_id", sa.Uuid(), nullable=False),
        sa.Column("resume_id", sa.Uuid(), nullable=True),
        sa.Column("triggered_by_user_id", sa.Uuid(), nullable=True),
        sa.Column("provider", sa.String(length=64), nullable=False),
        sa.Column("model_name", sa.String(length=120), nullable=True),
        sa.Column(
            "status",
            sa.Enum("completed", "failed", name="screening_status", native_enum=False, create_constraint=True, length=32),
            nullable=False,
        ),
        sa.Column("overall_score", sa.Float(), nullable=True),
        sa.Column("skills_score", sa.Float(), nullable=True),
        sa.Column("experience_score", sa.Float(), nullable=True),
        sa.Column("education_score", sa.Float(), nullable=True),
        sa.Column("matching_skills", sa.JSON(), nullable=False),
        sa.Column("missing_skills", sa.JSON(), nullable=False),
        sa.Column("extracted_data", sa.JSON(), nullable=False),
        sa.Column("score_breakdown", sa.JSON(), nullable=False),
        sa.Column("recommendation_summary", sa.Text(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["application_id"], ["job_applications.id"], name=op.f("fk_resume_screenings_application_id_job_applications"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["candidate_user_id"], ["users.id"], name=op.f("fk_resume_screenings_candidate_user_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], name=op.f("fk_resume_screenings_job_id_jobs"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["resume_id"], ["candidate_resumes.id"], name=op.f("fk_resume_screenings_resume_id_candidate_resumes"), ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["triggered_by_user_id"], ["users.id"], name=op.f("fk_resume_screenings_triggered_by_user_id_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_resume_screenings")),
    )
    op.create_index(op.f("ix_resume_screenings_application_id"), "resume_screenings", ["application_id"], unique=False)
    op.create_index(op.f("ix_resume_screenings_candidate_user_id"), "resume_screenings", ["candidate_user_id"], unique=False)
    op.create_index(op.f("ix_resume_screenings_job_id"), "resume_screenings", ["job_id"], unique=False)
    op.create_index(op.f("ix_resume_screenings_overall_score"), "resume_screenings", ["overall_score"], unique=False)
    op.create_index(op.f("ix_resume_screenings_status"), "resume_screenings", ["status"], unique=False)

    # --- Phase 7: Assessments ---
    op.create_table(
        "assessments",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("created_by_user_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("instructions", sa.Text(), nullable=True),
        sa.Column("duration_minutes", sa.Integer(), nullable=True),
        sa.Column("passing_score", sa.Float(), nullable=False),
        sa.Column("deadline", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_published", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], name=op.f("fk_assessments_created_by_user_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], name=op.f("fk_assessments_job_id_jobs"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_assessments")),
    )
    op.create_index(op.f("ix_assessments_created_by_user_id"), "assessments", ["created_by_user_id"], unique=False)
    op.create_index(op.f("ix_assessments_job_id"), "assessments", ["job_id"], unique=False)

    op.create_table(
        "assessment_questions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("assessment_id", sa.Uuid(), nullable=False),
        sa.Column(
            "question_type",
            sa.Enum("single_choice", "multiple_choice", "true_false", "short_answer", name="question_type", native_enum=False, create_constraint=True, length=32),
            nullable=False,
        ),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("options", sa.JSON(), nullable=True),
        sa.Column("correct_answers", sa.JSON(), nullable=True),
        sa.Column("points", sa.Float(), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["assessment_id"], ["assessments.id"], name=op.f("fk_assessment_questions_assessment_id_assessments"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_assessment_questions")),
    )
    op.create_index(op.f("ix_assessment_questions_assessment_id"), "assessment_questions", ["assessment_id"], unique=False)

    op.create_table(
        "assessment_assignments",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("assessment_id", sa.Uuid(), nullable=False),
        sa.Column("application_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_user_id", sa.Uuid(), nullable=False),
        sa.Column("assigned_by_user_id", sa.Uuid(), nullable=True),
        sa.Column(
            "status",
            sa.Enum("assigned", "in_progress", "submitted", "evaluated", "expired", name="assessment_assignment_status", native_enum=False, create_constraint=True, length=32),
            server_default="assigned",
            nullable=False,
        ),
        sa.Column("deadline", sa.DateTime(timezone=True), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("evaluated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("auto_score", sa.Float(), nullable=True),
        sa.Column("manual_score", sa.Float(), nullable=True),
        sa.Column("total_score", sa.Float(), nullable=True),
        sa.Column("max_score", sa.Float(), nullable=True),
        sa.Column("percentage", sa.Float(), nullable=True),
        sa.Column("passed", sa.Boolean(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["application_id"], ["job_applications.id"], name=op.f("fk_assessment_assignments_application_id_job_applications"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["assessment_id"], ["assessments.id"], name=op.f("fk_assessment_assignments_assessment_id_assessments"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["assigned_by_user_id"], ["users.id"], name=op.f("fk_assessment_assignments_assigned_by_user_id_users"), ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["candidate_user_id"], ["users.id"], name=op.f("fk_assessment_assignments_candidate_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_assessment_assignments")),
        sa.UniqueConstraint("assessment_id", "application_id", name="uq_assessment_assignments_assessment_app"),
    )
    op.create_index(op.f("ix_assessment_assignments_application_id"), "assessment_assignments", ["application_id"], unique=False)
    op.create_index(op.f("ix_assessment_assignments_assessment_id"), "assessment_assignments", ["assessment_id"], unique=False)
    op.create_index(op.f("ix_assessment_assignments_candidate_user_id"), "assessment_assignments", ["candidate_user_id"], unique=False)
    op.create_index(op.f("ix_assessment_assignments_status"), "assessment_assignments", ["status"], unique=False)

    op.create_table(
        "assessment_answers",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("assignment_id", sa.Uuid(), nullable=False),
        sa.Column("question_id", sa.Uuid(), nullable=False),
        sa.Column("selected_options", sa.JSON(), nullable=True),
        sa.Column("text_answer", sa.Text(), nullable=True),
        sa.Column("is_correct", sa.Boolean(), nullable=True),
        sa.Column("points_awarded", sa.Float(), nullable=True),
        sa.Column("grader_feedback", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["assignment_id"], ["assessment_assignments.id"], name=op.f("fk_assessment_answers_assignment_id_assessment_assignments"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["question_id"], ["assessment_questions.id"], name=op.f("fk_assessment_answers_question_id_assessment_questions"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_assessment_answers")),
        sa.UniqueConstraint("assignment_id", "question_id", name="uq_assessment_answers_assignment_question"),
    )
    op.create_index(op.f("ix_assessment_answers_assignment_id"), "assessment_answers", ["assignment_id"], unique=False)
    op.create_index(op.f("ix_assessment_answers_question_id"), "assessment_answers", ["question_id"], unique=False)

    # --- Phase 8: Projects & Evaluations ---
    op.create_table(
        "project_assignments",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("created_by_user_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("requirements", sa.Text(), nullable=True),
        sa.Column("evaluation_criteria", sa.JSON(), nullable=False),
        sa.Column("deadline", sa.DateTime(timezone=True), nullable=True),
        sa.Column("max_file_size_mb", sa.Integer(), server_default="20", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], name=op.f("fk_project_assignments_created_by_user_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], name=op.f("fk_project_assignments_job_id_jobs"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_project_assignments")),
    )
    op.create_index(op.f("ix_project_assignments_created_by_user_id"), "project_assignments", ["created_by_user_id"], unique=False)
    op.create_index(op.f("ix_project_assignments_job_id"), "project_assignments", ["job_id"], unique=False)

    op.create_table(
        "project_candidate_assignments",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("application_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_user_id", sa.Uuid(), nullable=False),
        sa.Column("assigned_by_user_id", sa.Uuid(), nullable=True),
        sa.Column("deadline", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "status",
            sa.Enum("assigned", "submitted", "evaluated", "late", name="project_assignment_status", native_enum=False, create_constraint=True, length=32),
            server_default="assigned",
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["application_id"], ["job_applications.id"], name=op.f("fk_project_candidate_assignments_application_id_job_applications"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["assigned_by_user_id"], ["users.id"], name=op.f("fk_project_candidate_assignments_assigned_by_user_id_users"), ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["candidate_user_id"], ["users.id"], name=op.f("fk_project_candidate_assignments_candidate_user_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["project_id"], ["project_assignments.id"], name=op.f("fk_project_candidate_assignments_project_id_project_assignments"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_project_candidate_assignments")),
        sa.UniqueConstraint("project_id", "application_id", name="uq_project_candidate_assignments_proj_app"),
    )
    op.create_index(op.f("ix_project_candidate_assignments_application_id"), "project_candidate_assignments", ["application_id"], unique=False)
    op.create_index(op.f("ix_project_candidate_assignments_candidate_user_id"), "project_candidate_assignments", ["candidate_user_id"], unique=False)
    op.create_index(op.f("ix_project_candidate_assignments_project_id"), "project_candidate_assignments", ["project_id"], unique=False)
    op.create_index(op.f("ix_project_candidate_assignments_status"), "project_candidate_assignments", ["status"], unique=False)

    op.create_table(
        "project_submissions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_assignment_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_user_id", sa.Uuid(), nullable=False),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("stored_filename", sa.String(length=255), nullable=False),
        sa.Column("storage_key", sa.String(length=500), nullable=False),
        sa.Column("content_type", sa.String(length=120), nullable=False),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False),
        sa.Column("sha256_hash", sa.String(length=64), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("repo_url", sa.String(length=255), nullable=True),
        sa.Column("archive_manifest", sa.JSON(), nullable=False),
        sa.Column(
            "status",
            sa.Enum("submitted", "evaluated", "rejected_archive", name="project_submission_status", native_enum=False, create_constraint=True, length=32),
            server_default="submitted",
            nullable=False,
        ),
        sa.Column("submitted_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["candidate_assignment_id"], ["project_candidate_assignments.id"], name=op.f("fk_project_submissions_candidate_assignment_id_project_candidate_assignments"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["candidate_user_id"], ["users.id"], name=op.f("fk_project_submissions_candidate_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_project_submissions")),
        sa.UniqueConstraint("stored_filename", name=op.f("uq_project_submissions_stored_filename")),
        sa.UniqueConstraint("storage_key", name=op.f("uq_project_submissions_storage_key")),
    )
    op.create_index(op.f("ix_project_submissions_candidate_assignment_id"), "project_submissions", ["candidate_assignment_id"], unique=False)
    op.create_index(op.f("ix_project_submissions_candidate_user_id"), "project_submissions", ["candidate_user_id"], unique=False)
    op.create_index(op.f("ix_project_submissions_sha256_hash"), "project_submissions", ["sha256_hash"], unique=False)
    op.create_index(op.f("ix_project_submissions_status"), "project_submissions", ["status"], unique=False)

    op.create_table(
        "project_evaluations",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("submission_id", sa.Uuid(), nullable=False),
        sa.Column("triggered_by_user_id", sa.Uuid(), nullable=True),
        sa.Column("provider", sa.String(length=64), nullable=False),
        sa.Column("model_name", sa.String(length=120), nullable=True),
        sa.Column(
            "status",
            sa.Enum("completed", "failed", name="project_evaluation_status", native_enum=False, create_constraint=True, length=32),
            nullable=False,
        ),
        sa.Column("overall_score", sa.Float(), nullable=True),
        sa.Column("criteria_scores", sa.JSON(), nullable=False),
        sa.Column("strengths", sa.JSON(), nullable=False),
        sa.Column("weaknesses", sa.JSON(), nullable=False),
        sa.Column("recommendations", sa.JSON(), nullable=False),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["submission_id"], ["project_submissions.id"], name=op.f("fk_project_evaluations_submission_id_project_submissions"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["triggered_by_user_id"], ["users.id"], name=op.f("fk_project_evaluations_triggered_by_user_id_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_project_evaluations")),
    )
    op.create_index(op.f("ix_project_evaluations_status"), "project_evaluations", ["status"], unique=False)
    op.create_index(op.f("ix_project_evaluations_submission_id"), "project_evaluations", ["submission_id"], unique=False)

    # --- Phase 9: Hiring Decisions ---
    op.create_table(
        "hiring_decisions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("application_id", sa.Uuid(), nullable=False),
        sa.Column("decided_by_user_id", sa.Uuid(), nullable=True),
        sa.Column(
            "decision",
            sa.Enum("shortlist", "move_to_assessment", "move_to_project", "select", "reject", "hold", name="hiring_decision_type", native_enum=False, create_constraint=True, length=32),
            nullable=False,
        ),
        sa.Column("previous_application_status", sa.String(length=32), nullable=True),
        sa.Column("new_application_status", sa.String(length=32), nullable=True),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("feedback", sa.Text(), nullable=True),
        sa.Column("internal_notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["application_id"], ["job_applications.id"], name=op.f("fk_hiring_decisions_application_id_job_applications"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["decided_by_user_id"], ["users.id"], name=op.f("fk_hiring_decisions_decided_by_user_id_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_hiring_decisions")),
    )
    op.create_index(op.f("ix_hiring_decisions_application_id"), "hiring_decisions", ["application_id"], unique=False)
    op.create_index(op.f("ix_hiring_decisions_decided_by_user_id"), "hiring_decisions", ["decided_by_user_id"], unique=False)
    op.create_index(op.f("ix_hiring_decisions_decision"), "hiring_decisions", ["decision"], unique=False)

    # --- Phase 10: Offers ---
    op.create_table(
        "offers",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("application_id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_user_id", sa.Uuid(), nullable=False),
        sa.Column("created_by_user_id", sa.Uuid(), nullable=True),
        sa.Column("job_title", sa.String(length=200), nullable=False),
        sa.Column("compensation_amount", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("compensation_currency", sa.String(length=10), server_default="INR", nullable=False),
        sa.Column("compensation_period", sa.String(length=30), server_default="annual", nullable=False),
        sa.Column("bonus_details", sa.Text(), nullable=True),
        sa.Column(
            "employment_type",
            sa.Enum("full_time", "part_time", "contract", "internship", "freelance", name="offer_employment_type", native_enum=False, create_constraint=True, length=32),
            nullable=False,
        ),
        sa.Column("work_location", sa.String(length=150), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("terms", sa.Text(), nullable=True),
        sa.Column(
            "status",
            sa.Enum("draft", "sent", "accepted", "declined", "expired", "withdrawn", name="offer_status", native_enum=False, create_constraint=True, length=32),
            server_default="draft",
            nullable=False,
        ),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("responded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("withdrawn_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("candidate_note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["application_id"], ["job_applications.id"], name=op.f("fk_offers_application_id_job_applications"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["candidate_user_id"], ["users.id"], name=op.f("fk_offers_candidate_user_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], name=op.f("fk_offers_created_by_user_id_users"), ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], name=op.f("fk_offers_job_id_jobs"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_offers")),
    )
    op.create_index(op.f("ix_offers_application_id"), "offers", ["application_id"], unique=False)
    op.create_index(op.f("ix_offers_candidate_user_id"), "offers", ["candidate_user_id"], unique=False)
    op.create_index(op.f("ix_offers_expires_at"), "offers", ["expires_at"], unique=False)
    op.create_index(op.f("ix_offers_job_id"), "offers", ["job_id"], unique=False)
    op.create_index(op.f("ix_offers_status"), "offers", ["status"], unique=False)

    op.create_table(
        "offer_history",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("offer_id", sa.Uuid(), nullable=False),
        sa.Column("from_status", sa.String(length=32), nullable=True),
        sa.Column("to_status", sa.String(length=32), nullable=False),
        sa.Column("changed_by_user_id", sa.Uuid(), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["changed_by_user_id"], ["users.id"], name=op.f("fk_offer_history_changed_by_user_id_users"), ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["offer_id"], ["offers.id"], name=op.f("fk_offer_history_offer_id_offers"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_offer_history")),
    )
    op.create_index(op.f("ix_offer_history_offer_id"), "offer_history", ["offer_id"], unique=False)

    # --- Phase 11: Onboarding & Notifications ---
    op.create_table(
        "onboarding_records",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("offer_id", sa.Uuid(), nullable=False),
        sa.Column("application_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_user_id", sa.Uuid(), nullable=False),
        sa.Column("recruiter_user_id", sa.Uuid(), nullable=True),
        sa.Column(
            "status",
            sa.Enum("pending", "in_progress", "completed", name="onboarding_status", native_enum=False, create_constraint=True, length=32),
            server_default="pending",
            nullable=False,
        ),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["application_id"], ["job_applications.id"], name=op.f("fk_onboarding_records_application_id_job_applications"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["candidate_user_id"], ["users.id"], name=op.f("fk_onboarding_records_candidate_user_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["offer_id"], ["offers.id"], name=op.f("fk_onboarding_records_offer_id_offers"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["recruiter_user_id"], ["users.id"], name=op.f("fk_onboarding_records_recruiter_user_id_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_onboarding_records")),
        sa.UniqueConstraint("offer_id", name=op.f("uq_onboarding_records_offer_id")),
    )
    op.create_index(op.f("ix_onboarding_records_application_id"), "onboarding_records", ["application_id"], unique=False)
    op.create_index(op.f("ix_onboarding_records_candidate_user_id"), "onboarding_records", ["candidate_user_id"], unique=False)
    op.create_index(op.f("ix_onboarding_records_offer_id"), "onboarding_records", ["offer_id"], unique=True)
    op.create_index(op.f("ix_onboarding_records_recruiter_user_id"), "onboarding_records", ["recruiter_user_id"], unique=False)
    op.create_index(op.f("ix_onboarding_records_status"), "onboarding_records", ["status"], unique=False)

    op.create_table(
        "onboarding_tasks",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("onboarding_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("category", sa.String(length=80), nullable=True),
        sa.Column("is_required", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("order_index", sa.Integer(), nullable=False),
        sa.Column(
            "status",
            sa.Enum("pending", "in_progress", "completed", name="onboarding_task_status", native_enum=False, create_constraint=True, length=32),
            server_default="pending",
            nullable=False,
        ),
        sa.Column("candidate_notes", sa.Text(), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["onboarding_id"], ["onboarding_records.id"], name=op.f("fk_onboarding_tasks_onboarding_id_onboarding_records"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_onboarding_tasks")),
    )
    op.create_index(op.f("ix_onboarding_tasks_onboarding_id"), "onboarding_tasks", ["onboarding_id"], unique=False)
    op.create_index(op.f("ix_onboarding_tasks_status"), "onboarding_tasks", ["status"], unique=False)

    op.create_table(
        "notifications",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("recipient_user_id", sa.Uuid(), nullable=False),
        sa.Column(
            "event_type",
            sa.Enum(
                "application_submitted",
                "application_status_changed",
                "assessment_assigned",
                "assessment_completed",
                "project_assigned",
                "project_evaluated",
                "hiring_decision_updated",
                "offer_received",
                "offer_accepted",
                "offer_declined",
                "onboarding_task_assigned",
                "onboarding_task_completed",
                name="notification_event_type",
                native_enum=False,
                create_constraint=True,
                length=64,
            ),
            nullable=False,
        ),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("entity_type", sa.String(length=60), nullable=True),
        sa.Column("entity_id", sa.String(length=64), nullable=True),
        sa.Column("is_read", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["recipient_user_id"], ["users.id"], name=op.f("fk_notifications_recipient_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_notifications")),
    )
    op.create_index(op.f("ix_notifications_event_type"), "notifications", ["event_type"], unique=False)
    op.create_index(op.f("ix_notifications_is_read"), "notifications", ["is_read"], unique=False)
    op.create_index(op.f("ix_notifications_recipient_user_id"), "notifications", ["recipient_user_id"], unique=False)


def downgrade() -> None:
    """Revert Phases 3 through 11 schema changes."""
    op.drop_table("notifications")
    op.drop_table("onboarding_tasks")
    op.drop_table("onboarding_records")
    op.drop_table("offer_history")
    op.drop_table("offers")
    op.drop_table("hiring_decisions")
    op.drop_table("project_evaluations")
    op.drop_table("project_submissions")
    op.drop_table("project_candidate_assignments")
    op.drop_table("project_assignments")
    op.drop_table("assessment_answers")
    op.drop_table("assessment_assignments")
    op.drop_table("assessment_questions")
    op.drop_table("assessments")
    op.drop_table("resume_screenings")
    op.drop_table("application_status_history")
    op.drop_table("job_applications")
    op.drop_table("jobs")
    op.drop_table("candidate_resumes")
    op.drop_table("candidate_achievements")
    op.drop_table("candidate_projects")
    op.drop_table("candidate_experiences")
    op.drop_table("candidate_skills")
    op.drop_table("candidate_educations")

    op.drop_column("recruiter_profiles", "contact_phone")
    op.drop_column("recruiter_profiles", "contact_email")
    op.drop_column("recruiter_profiles", "company_location")
    op.drop_column("recruiter_profiles", "company_size")
    op.drop_column("recruiter_profiles", "company_website")
    op.drop_column("recruiter_profiles", "industry")
    op.drop_column("recruiter_profiles", "company_description")

    op.drop_column("candidate_profiles", "portfolio_url")
    op.drop_column("candidate_profiles", "github_url")
    op.drop_column("candidate_profiles", "linkedin_url")
