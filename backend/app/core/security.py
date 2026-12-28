"""Password hashing and JWT helper utilities prepared for future auth modules.

Note: No authentication endpoints are implemented in Phase 1.
``bcrypt`` is used directly instead of ``passlib`` because ``passlib`` is
unmaintained and breaks under Python 3.13 and ``bcrypt>=4.1``.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib
from typing import Any, Literal
from uuid import uuid4

import bcrypt
import jwt
from jwt import InvalidTokenError

from app.core.config import Settings, get_settings

TokenType = Literal["access", "refresh"]

# bcrypt operates on at most 72 UTF-8 bytes; reject longer inputs explicitly
# instead of allowing silent truncation.
MAX_PASSWORD_BYTES = 72


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt with a random salt."""
    password_bytes = password.encode("utf-8")
    if len(password_bytes) > MAX_PASSWORD_BYTES:
        raise ValueError(f"Password must not exceed {MAX_PASSWORD_BYTES} UTF-8 bytes.")
    hashed = bcrypt.hashpw(password_bytes, bcrypt.gensalt())
    return hashed.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    password_bytes = plain_password.encode("utf-8")
    if len(password_bytes) > MAX_PASSWORD_BYTES:
        return False
    try:
        return bcrypt.checkpw(password_bytes, hashed_password.encode("utf-8"))
    except ValueError:
        return False


def _get_jwt_secret(settings: Settings) -> str:
    secret = settings.jwt_secret_key.get_secret_value().strip()
    if not secret:
        raise ValueError(
            "JWT_SECRET_KEY is not configured. Set it in your environment before issuing or verifying tokens."
        )
    return secret


def hash_token(token: str) -> str:
    """Return a SHA-256 hex digest for storing high-entropy tokens safely."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _create_token(
    subject: str,
    token_type: TokenType,
    expires_delta: timedelta,
    extra_claims: dict[str, Any] | None = None,
    jti: str | None = None,
    settings: Settings | None = None,
) -> str:
    active_settings = settings or get_settings()
    secret = _get_jwt_secret(active_settings)
    now = datetime.now(timezone.utc)

    payload: dict[str, Any] = {}
    if extra_claims:
        payload.update(extra_claims)

    payload.update(
        {
            "sub": str(subject),
            "type": token_type,
            "jti": jti or uuid4().hex,
            "iat": now,
            "exp": now + expires_delta,
        }
    )
    return jwt.encode(payload, secret, algorithm=active_settings.jwt_algorithm)


def create_access_token(
    subject: str,
    extra_claims: dict[str, Any] | None = None,
    expires_delta: timedelta | None = None,
    jti: str | None = None,
    settings: Settings | None = None,
) -> str:
    """Create a signed JWT access token."""
    active_settings = settings or get_settings()
    delta = expires_delta or timedelta(minutes=active_settings.access_token_expire_minutes)
    return _create_token(
        subject=subject,
        token_type="access",
        expires_delta=delta,
        extra_claims=extra_claims,
        jti=jti,
        settings=active_settings,
    )


def create_refresh_token(
    subject: str,
    extra_claims: dict[str, Any] | None = None,
    expires_delta: timedelta | None = None,
    jti: str | None = None,
    settings: Settings | None = None,
) -> str:
    """Create a signed JWT refresh token."""
    active_settings = settings or get_settings()
    delta = expires_delta or timedelta(days=active_settings.refresh_token_expire_days)
    return _create_token(
        subject=subject,
        token_type="refresh",
        expires_delta=delta,
        extra_claims=extra_claims,
        jti=jti,
        settings=active_settings,
    )


def decode_token(
    token: str,
    expected_type: TokenType | None = None,
    settings: Settings | None = None,
) -> dict[str, Any]:
    """Decode and validate a JWT token, optionally enforcing its ``type`` claim."""
    active_settings = settings or get_settings()
    secret = _get_jwt_secret(active_settings)
    payload: dict[str, Any] = jwt.decode(
        token,
        secret,
        algorithms=[active_settings.jwt_algorithm],
        options={"require": ["exp", "iat", "sub"]},
    )
    if expected_type is not None and payload.get("type") != expected_type:
        raise InvalidTokenError(f"Expected token type '{expected_type}'.")
    return payload
