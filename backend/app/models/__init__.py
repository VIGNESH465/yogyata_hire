"""SQLAlchemy ORM models package.

All ORM model classes are imported here so Alembic's ``env.py`` automatically
discovers them via ``Base.metadata``.
"""

from app.models.candidate_profile import CandidateProfile
from app.models.enums import AccountStatus, RecruiterApprovalStatus, UserRole
from app.models.recruiter_profile import RecruiterProfile
from app.models.refresh_token import RefreshToken
from app.models.user import User

__all__ = [
    "AccountStatus",
    "CandidateProfile",
    "RecruiterApprovalStatus",
    "RecruiterProfile",
    "RefreshToken",
    "User",
    "UserRole",
]
