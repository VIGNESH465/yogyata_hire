"""Authentication, registration, token rotation, and revocation service logic."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from jwt import InvalidTokenError
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings, get_settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.candidate_profile import CandidateProfile
from app.models.enums import AccountStatus, RecruiterApprovalStatus, UserRole
from app.models.recruiter_profile import RecruiterProfile
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.schemas.auth import RegisterRequest, TokenResponse, UserResponse
from app.services.exceptions import (
    AuthenticationError,
    AuthorizationError,
    ConflictError,
)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


# Random per-process dummy bcrypt hash used when an unknown email attempts login,
# keeping bcrypt work comparable to a wrong-password check on an existing account.
_DUMMY_PASSWORD_HASH: str = hash_password(uuid4().hex)


def _ensure_utc(dt: datetime) -> datetime:
    """Normalize naive datetimes (e.g. from SQLite) to UTC-aware datetimes."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def get_user_with_profiles(db: Session, user_id: UUID) -> User | None:
    """Load a user and eagerly fetch candidate/recruiter profiles."""
    stmt = (
        select(User)
        .options(
            selectinload(User.candidate_profile),
            selectinload(User.recruiter_profile),
        )
        .where(User.id == user_id)
    )
    return db.execute(stmt).scalar_one_or_none()


def get_user_by_email(db: Session, email: str) -> User | None:
    """Load a user by normalized email with profile relationships."""
    stmt = (
        select(User)
        .options(
            selectinload(User.candidate_profile),
            selectinload(User.recruiter_profile),
        )
        .where(User.email == email.strip().lower())
    )
    return db.execute(stmt).scalar_one_or_none()


def assert_user_can_authenticate(user: User) -> None:
    """Ensure the account is active and not a rejected recruiter."""
    if user.account_status != AccountStatus.ACTIVE:
        raise AuthorizationError("Account is not active.")

    if (
        user.role == UserRole.RECRUITER
        and user.recruiter_profile is not None
        and user.recruiter_profile.approval_status == RecruiterApprovalStatus.REJECTED
    ):
        raise AuthorizationError("Recruiter account request has been rejected.")


def _build_access_claims(user: User) -> dict[str, str]:
    claims: dict[str, str] = {"role": user.role.value}
    if user.role == UserRole.RECRUITER and user.recruiter_profile is not None:
        claims["approval_status"] = user.recruiter_profile.approval_status.value
    return claims


def revoke_all_user_refresh_tokens(
    db: Session,
    user_id: UUID,
    revoked_at: datetime | None = None,
) -> None:
    """Revoke every active refresh token belonging to ``user_id``."""
    timestamp = revoked_at or _utc_now()
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=timestamp)
    )


def _issue_token_pair(
    db: Session,
    user: User,
    settings: Settings,
) -> tuple[str, str, str]:
    """Generate access + refresh tokens and stage the hashed refresh token row.

    Returns ``(access_token, refresh_token, refresh_jti)``.
    """
    now = _utc_now()
    refresh_jti = uuid4().hex
    refresh_delta = timedelta(days=settings.refresh_token_expire_days)

    access_token = create_access_token(
        subject=str(user.id),
        extra_claims=_build_access_claims(user),
        settings=settings,
    )
    refresh_token = create_refresh_token(
        subject=str(user.id),
        extra_claims={"role": user.role.value},
        expires_delta=refresh_delta,
        jti=refresh_jti,
        settings=settings,
    )

    db.add(
        RefreshToken(
            user_id=user.id,
            jti=refresh_jti,
            token_hash=hash_token(refresh_token),
            expires_at=now + refresh_delta,
        )
    )
    return access_token, refresh_token, refresh_jti


def register_user(
    db: Session,
    payload: RegisterRequest,
    settings: Settings | None = None,
) -> User:
    """Register a new candidate or recruiter account.

    Public admin registration is strictly forbidden.
    """
    _ = settings or get_settings()
    if payload.role not in (UserRole.CANDIDATE, UserRole.RECRUITER):
        raise AuthorizationError("Public registration is allowed only for candidate and recruiter roles.")

    existing = db.execute(select(User.id).where(User.email == payload.email)).scalar_one_or_none()
    if existing is not None:
        raise ConflictError("An account with this email already exists.")

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name,
        role=payload.role,
        account_status=AccountStatus.ACTIVE,
    )
    db.add(user)
    db.flush()

    if payload.role == UserRole.CANDIDATE:
        db.add(
            CandidateProfile(
                user_id=user.id,
                headline=payload.headline,
                phone=payload.phone,
                location=payload.location,
                bio=payload.bio,
            )
        )
    else:
        company_name = payload.company_name or ""
        db.add(
            RecruiterProfile(
                user_id=user.id,
                company_name=company_name,
                job_title=payload.job_title,
                phone=payload.phone,
                approval_status=RecruiterApprovalStatus.PENDING,
            )
        )

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("An account with this email already exists.") from exc

    created = get_user_with_profiles(db, user.id)
    assert created is not None
    return created


def authenticate_user(
    db: Session,
    email: str,
    password: str,
    settings: Settings,
) -> TokenResponse:
    """Authenticate a user by email/password and issue a fresh token pair."""
    user = get_user_by_email(db, email)
    if user is None:
        verify_password(password, _DUMMY_PASSWORD_HASH)
        raise AuthenticationError("Invalid email or password.")
    if not verify_password(password, user.password_hash):
        raise AuthenticationError("Invalid email or password.")

    assert_user_can_authenticate(user)

    user.last_login_at = _utc_now()
    access_token, refresh_token, _ = _issue_token_pair(db, user, settings)
    db.commit()

    refreshed_user = get_user_with_profiles(db, user.id)
    assert refreshed_user is not None
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.access_token_expire_minutes * 60,
        user=UserResponse.model_validate(refreshed_user),
    )


def rotate_refresh_token(
    db: Session,
    raw_refresh_token: str,
    settings: Settings,
) -> TokenResponse:
    """Validate, rotate, and revoke a refresh token, detecting token reuse."""
    try:
        claims = decode_token(
            raw_refresh_token,
            expected_type="refresh",
            settings=settings,
        )
    except (InvalidTokenError, ValueError) as exc:
        raise AuthenticationError("Invalid or expired refresh token.") from exc

    jti = claims.get("jti")
    subject = claims.get("sub")
    if not isinstance(jti, str) or not isinstance(subject, str):
        raise AuthenticationError("Invalid refresh token payload.")

    try:
        user_id = UUID(subject)
    except ValueError as exc:
        raise AuthenticationError("Invalid refresh token subject.") from exc

    token_hash = hash_token(raw_refresh_token)
    stmt = (
        select(RefreshToken)
        .where(RefreshToken.jti == jti, RefreshToken.user_id == user_id)
        .with_for_update()
    )
    stored_token = db.execute(stmt).scalar_one_or_none()
    if stored_token is None or stored_token.token_hash != token_hash:
        raise AuthenticationError("Refresh token is not recognized.")

    now = _utc_now()
    if stored_token.revoked_at is not None:
        # Reuse of a revoked token may indicate theft — invalidate remaining sessions.
        revoke_all_user_refresh_tokens(db, user_id, revoked_at=now)
        db.commit()
        raise AuthenticationError("Refresh token has already been revoked.")

    if _ensure_utc(stored_token.expires_at) <= now:
        stored_token.revoked_at = now
        db.commit()
        raise AuthenticationError("Refresh token has expired.")

    user = get_user_with_profiles(db, user_id)
    if user is None:
        stored_token.revoked_at = now
        db.commit()
        raise AuthenticationError("User account no longer exists.")

    try:
        assert_user_can_authenticate(user)
    except AuthorizationError:
        revoke_all_user_refresh_tokens(db, user.id, revoked_at=now)
        db.commit()
        raise

    access_token, new_refresh_token, new_jti = _issue_token_pair(db, user, settings)
    stored_token.revoked_at = now
    stored_token.replaced_by_jti = new_jti
    db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh_token,
        expires_in=settings.access_token_expire_minutes * 60,
        user=UserResponse.model_validate(user),
    )


def logout_with_refresh_token(
    db: Session,
    raw_refresh_token: str,
    settings: Settings,
) -> None:
    """Revoke the provided refresh token to end its session."""
    try:
        claims = decode_token(
            raw_refresh_token,
            expected_type="refresh",
            settings=settings,
        )
    except (InvalidTokenError, ValueError) as exc:
        raise AuthenticationError("Invalid or expired refresh token.") from exc

    jti = claims.get("jti")
    subject = claims.get("sub")
    if not isinstance(jti, str) or not isinstance(subject, str):
        raise AuthenticationError("Invalid refresh token payload.")

    try:
        user_id = UUID(subject)
    except ValueError as exc:
        raise AuthenticationError("Invalid refresh token subject.") from exc

    token_hash = hash_token(raw_refresh_token)
    stored_token = db.execute(
        select(RefreshToken).where(
            RefreshToken.jti == jti,
            RefreshToken.user_id == user_id,
            RefreshToken.token_hash == token_hash,
        )
    ).scalar_one_or_none()

    if stored_token is None:
        raise AuthenticationError("Refresh token is not recognized.")

    if stored_token.revoked_at is None:
        stored_token.revoked_at = _utc_now()
        db.commit()


def change_user_password(
    db: Session,
    user: User,
    *,
    current_password: str,
    new_password: str,
) -> None:
    """Verify current password, update bcrypt hash, and revoke active refresh tokens."""
    if not verify_password(current_password, user.password_hash):
        raise AuthenticationError("Current password is incorrect.")

    user.password_hash = hash_password(new_password)
    revoke_all_user_refresh_tokens(db, user.id, revoked_at=_utc_now())
    db.commit()
