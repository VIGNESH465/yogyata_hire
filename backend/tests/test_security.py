"""Tests for password hashing and JWT helper utilities."""

from __future__ import annotations

from datetime import timedelta

import pytest
from jwt import ExpiredSignatureError, InvalidTokenError

from app.core.config import Settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)


def test_password_hash_and_verify() -> None:
    plain = "StrongRecruiterPass!123"
    hashed = hash_password(plain)

    assert hashed != plain
    assert verify_password(plain, hashed) is True
    assert verify_password("WrongPassword!123", hashed) is False


def test_password_exceeding_bcrypt_limit_is_rejected() -> None:
    too_long = "a" * 73

    with pytest.raises(ValueError, match="72"):
        hash_password(too_long)

    assert verify_password(too_long, hash_password("valid")) is False


def test_verify_password_handles_invalid_hash() -> None:
    assert verify_password("secret", "not-a-valid-bcrypt-hash") is False


def test_access_and_refresh_tokens_round_trip(test_settings: Settings) -> None:
    access_token = create_access_token(
        subject="user-42",
        extra_claims={"role": "recruiter"},
        settings=test_settings,
    )
    decoded_access = decode_token(
        access_token,
        expected_type="access",
        settings=test_settings,
    )
    assert decoded_access["sub"] == "user-42"
    assert decoded_access["role"] == "recruiter"
    assert decoded_access["type"] == "access"

    refresh_token = create_refresh_token(subject="user-42", settings=test_settings)
    decoded_refresh = decode_token(
        refresh_token,
        expected_type="refresh",
        settings=test_settings,
    )
    assert decoded_refresh["sub"] == "user-42"
    assert decoded_refresh["type"] == "refresh"

    with pytest.raises(InvalidTokenError):
        decode_token(access_token, expected_type="refresh", settings=test_settings)


def test_expired_token_is_rejected(test_settings: Settings) -> None:
    expired_token = create_access_token(
        subject="user-42",
        expires_delta=timedelta(seconds=-10),
        settings=test_settings,
    )

    with pytest.raises(ExpiredSignatureError):
        decode_token(expired_token, expected_type="access", settings=test_settings)


def test_jwt_helpers_require_secret_key() -> None:
    settings_without_secret = Settings(_env_file=None, jwt_secret_key="")

    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        create_access_token(subject="user-1", settings=settings_without_secret)

    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        decode_token("invalid.token.value", settings=settings_without_secret)
