"""Reusable authentication and role-based authorization dependencies.

All authorization checks verify the live user record from PostgreSQL so
role changes, account suspensions, or recruiter approval/rejection updates
take effect immediately.
"""

from __future__ import annotations

from collections.abc import Callable
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.security import decode_token
from app.database.connection import get_db
from app.models.enums import RecruiterApprovalStatus, UserRole
from app.models.user import User
from app.services.auth_service import (
    assert_user_can_authenticate,
    get_user_with_profiles,
)
from app.services.exceptions import AuthorizationError

bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> User:
    """Authenticate a Bearer access token and return the active ``User``."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise _unauthorized("Authentication credentials were not provided.")

    try:
        claims = decode_token(
            credentials.credentials,
            expected_type="access",
            settings=settings,
        )
    except (InvalidTokenError, ValueError) as exc:
        raise _unauthorized("Invalid or expired access token.") from exc

    subject = claims.get("sub")
    if not isinstance(subject, str):
        raise _unauthorized("Invalid access token payload.")

    try:
        user_id = UUID(subject)
    except ValueError as exc:
        raise _unauthorized("Invalid access token subject.") from exc

    user = get_user_with_profiles(db, user_id)
    if user is None:
        raise _unauthorized("User account not found.")

    try:
        assert_user_can_authenticate(user)
    except AuthorizationError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=exc.message,
        ) from exc

    return user


def require_roles(*allowed_roles: UserRole) -> Callable[[User], User]:
    """Build a dependency enforcing that the authenticated user holds one of ``allowed_roles``."""

    def _dependency(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource.",
            )
        return current_user

    return _dependency


def require_candidate(
    current_user: User = Depends(require_roles(UserRole.CANDIDATE)),
) -> User:
    """Allow access only to authenticated candidate accounts."""
    return current_user


def require_recruiter(
    current_user: User = Depends(require_roles(UserRole.RECRUITER)),
) -> User:
    """Allow access to authenticated recruiter accounts (including pending profile setup)."""
    return current_user


def require_approved_recruiter(
    current_user: User = Depends(require_roles(UserRole.RECRUITER)),
) -> User:
    """Allow access only to active recruiters whose account has been approved by an admin."""
    profile = current_user.recruiter_profile
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Recruiter profile is missing.",
        )
    if profile.approval_status == RecruiterApprovalStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Recruiter account is pending administrator approval.",
        )
    if profile.approval_status != RecruiterApprovalStatus.APPROVED:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Recruiter account is not approved.",
        )
    return current_user


def require_admin(
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
) -> User:
    """Allow access only to authenticated administrator accounts."""
    return current_user
