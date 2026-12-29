"""unique_project_submission_per_assignment (REVIEW ONLY — NOT APPLIED)

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-12-29 13:00:00.000000

Enforces the Phase 8 one-submission-per-candidate-assignment rule at the
database layer by adding a unique constraint on
``project_submissions.candidate_assignment_id``.

Pre-condition verified on live PostgreSQL 17.12 before drafting:
- ``project_submissions`` row count: 0
- Duplicate ``candidate_assignment_id`` groups: 0

ORM follow-up when applying this migration:
- Add ``UniqueConstraint("candidate_assignment_id", name="uq_project_submissions_candidate_assignment_id")``
  to ``ProjectSubmission.__table_args__`` in ``app/models/project.py``.
- Remove ``index=True`` on ``candidate_assignment_id`` or keep only the unique index if desired.
"""
from __future__ import annotations

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c3d4e5f6a7b8"
down_revision: str | Sequence[str] | None = "b2c3d4e5f6a7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Enforce one project submission per candidate assignment."""
    op.create_unique_constraint(
        "uq_project_submissions_candidate_assignment_id",
        "project_submissions",
        ["candidate_assignment_id"],
    )


def downgrade() -> None:
    """Remove the unique constraint on project_submissions.candidate_assignment_id."""
    op.drop_constraint(
        "uq_project_submissions_candidate_assignment_id",
        "project_submissions",
        type_="unique",
    )
