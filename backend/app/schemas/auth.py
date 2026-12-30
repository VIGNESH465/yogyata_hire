"""Pydantic v2 schemas for authentication, registration, tokens, and user profiles."""

from __future__ import annotations

import re
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    computed_field,
    model_validator,
)

from app.core.security import MAX_PASSWORD_BYTES
from app.models.enums import AccountStatus, RecruiterApprovalStatus, UserRole

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")


def _validate_and_normalize_email(value: str) -> str:
    normalized = value.strip().lower()
    if len(normalized) > 255 or not EMAIL_REGEX.match(normalized):
        raise ValueError("Enter a valid email address.")
    return normalized


def _validate_password_bytes(value: str) -> str:
    if len(value.encode("utf-8")) > MAX_PASSWORD_BYTES:
        raise ValueError(f"Password must not exceed {MAX_PASSWORD_BYTES} UTF-8 bytes.")
    return value


NormalizedEmail = Annotated[str, AfterValidator(_validate_and_normalize_email)]
PasswordStr = Annotated[
    str,
    Field(min_length=8, max_length=MAX_PASSWORD_BYTES),
    AfterValidator(_validate_password_bytes),
]
PublicRegistrationRole = Literal[UserRole.CANDIDATE, UserRole.RECRUITER]


class RegisterRequest(BaseModel):
    """Public registration payload for candidate and recruiter accounts.

    Admin registration is intentionally disallowed.
    """

    full_name: str = Field(min_length=2, max_length=150)
    email: NormalizedEmail
    password: PasswordStr
    role: PublicRegistrationRole = UserRole.CANDIDATE

    # Optional candidate profile details
    headline: str | None = Field(default=None, max_length=150)
    location: str | None = Field(default=None, max_length=150)
    bio: str | None = Field(default=None, max_length=2000)

    # Shared optional contact field
    phone: str | None = Field(default=None, max_length=30)

    # Recruiter profile details (company_name required for recruiters)
    company_name: str | None = Field(default=None, max_length=150)
    job_title: str | None = Field(default=None, max_length=150)

    @model_validator(mode="after")
    def _validate_role_specific_fields(self) -> RegisterRequest:
        self.full_name = self.full_name.strip()
        if len(self.full_name) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        if self.role == UserRole.RECRUITER:
            company = (self.company_name or "").strip()
            if not company:
                raise ValueError("company_name is required for recruiter registration.")
            self.company_name = company
            if self.job_title is not None:
                self.job_title = self.job_title.strip() or None
        if self.phone is not None:
            self.phone = self.phone.strip() or None
        if self.headline is not None:
            self.headline = self.headline.strip() or None
        if self.location is not None:
            self.location = self.location.strip() or None
        if self.bio is not None:
            self.bio = self.bio.strip() or None
        return self


class LoginRequest(BaseModel):
    """Email and password login payload."""

    email: NormalizedEmail
    password: str = Field(min_length=1, max_length=256)


class RefreshTokenRequest(BaseModel):
    """Refresh token rotation request payload."""

    refresh_token: str = Field(min_length=1, max_length=4096)


class LogoutRequest(BaseModel):
    """Logout request payload carrying the refresh token to revoke."""

    refresh_token: str = Field(min_length=1, max_length=4096)


class ChangePasswordRequest(BaseModel):
    """Authenticated password change payload."""

    current_password: str = Field(min_length=1, max_length=256)
    new_password: PasswordStr

    @model_validator(mode="after")
    def _ensure_different(self) -> ChangePasswordRequest:
        if self.current_password == self.new_password:
            raise ValueError("New password must be different from your current password.")
        return self


class CandidateProfileResponse(BaseModel):
    """Public candidate profile fields returned to the authenticated user."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    headline: str | None
    phone: str | None
    location: str | None
    bio: str | None
    created_at: datetime
    updated_at: datetime


class RecruiterProfileResponse(BaseModel):
    """Recruiter profile fields including administrator approval status."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    company_name: str
    job_title: str | None
    phone: str | None
    approval_status: RecruiterApprovalStatus
    reviewed_at: datetime | None
    review_note: str | None
    created_at: datetime
    updated_at: datetime


class UserResponse(BaseModel):
    """Authenticated user account payload (never includes password hash)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    full_name: str
    role: UserRole
    account_status: AccountStatus
    last_login_at: datetime | None
    created_at: datetime
    updated_at: datetime
    candidate_profile: CandidateProfileResponse | None = None
    recruiter_profile: RecruiterProfileResponse | None = None

    @computed_field
    @property
    def approval_status(self) -> RecruiterApprovalStatus | None:
        """Convenience recruiter approval status at the top level of user payloads."""
        if self.recruiter_profile is not None:
            return self.recruiter_profile.approval_status
        return None


class TokenResponse(BaseModel):
    """Access and refresh token bundle returned by login and refresh endpoints."""

    access_token: str
    refresh_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserResponse
