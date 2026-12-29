"""Focused tests for Phase 13 Step 1 production configuration and startup security."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.middleware.cors import CORSMiddleware
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import (
    DEFAULT_ALLOWED_HOSTS,
    DEFAULT_CORS_ORIGINS,
    MAX_ACCESS_TOKEN_EXPIRE_MINUTES,
    MAX_REFRESH_TOKEN_EXPIRE_DAYS,
    Settings,
)
from app.main import create_app

STRONG_SECRET = "v9F3mQ7xR2pL8sT4wY6zB1nC5hJ0dG7aE3uK9oI2P4rT6"
SHORT_SECRET = "short-secret-value-123456789012"  # 31 bytes
PLACEHOLDER_SECRETS = [
    "CHANGE_ME_GENERATE_A_RANDOM_64_CHAR_SECRET",
    "your-secret-key-replace-this-with-a-random-value",
    "placeholder-secret-placeholder-secret-placeholder",
    "changemechangemechangemechangeme123456",
    "test-only-jwt-secret-key-not-used-in-production-0123456789",
]


def _settings_for_environment(environment: str, **overrides: Any) -> Settings:
    kwargs: dict[str, Any] = {"_env_file": None, "environment": environment}
    if environment in {"production", "staging"}:
        kwargs["jwt_secret_key"] = STRONG_SECRET
    if environment == "production":
        kwargs["cors_origins"] = ["https://app.example.com"]
        kwargs["allowed_hosts"] = ["app.example.com"]
    kwargs.update(overrides)
    return Settings(**kwargs)


@pytest.mark.parametrize("environment", ["production", "staging"])
@pytest.mark.parametrize("secret", ["", "   ", SHORT_SECRET, "x" * 31])
def test_production_and_staging_reject_empty_or_short_jwt_secret(
    environment: str,
    secret: str,
) -> None:
    with pytest.raises(ValidationError, match="JWT_SECRET_KEY"):
        _settings_for_environment(environment, jwt_secret_key=secret)


@pytest.mark.parametrize("environment", ["production", "staging"])
@pytest.mark.parametrize("secret", PLACEHOLDER_SECRETS)
def test_production_and_staging_reject_placeholder_jwt_secret(
    environment: str,
    secret: str,
) -> None:
    with pytest.raises(ValidationError, match="JWT_SECRET_KEY"):
        _settings_for_environment(environment, jwt_secret_key=secret)


@pytest.mark.parametrize("environment", ["production", "staging"])
def test_valid_strong_jwt_secret_accepted(environment: str) -> None:
    settings = _settings_for_environment(environment, jwt_secret_key=STRONG_SECRET)
    assert settings.jwt_secret_key.get_secret_value() == STRONG_SECRET
    assert STRONG_SECRET not in repr(settings)


@pytest.mark.parametrize("secret", ["", SHORT_SECRET, *PLACEHOLDER_SECRETS])
def test_validation_errors_never_expose_jwt_secret(secret: str) -> None:
    with pytest.raises(ValidationError) as exc_info:
        _settings_for_environment("production", jwt_secret_key=secret)

    if secret:
        assert secret not in str(exc_info.value)
        assert secret not in repr(exc_info.value)


@pytest.mark.parametrize("algorithm", ["HS256", "HS384", "HS512", "hs256"])
def test_supported_jwt_algorithms_accepted(algorithm: str) -> None:
    settings = Settings(_env_file=None, jwt_algorithm=algorithm)
    assert settings.jwt_algorithm == algorithm.upper()


@pytest.mark.parametrize(
    "algorithm",
    ["none", "None", "RS256", "ES256", "PS256", "HS1", "HS256,none", ""],
)
def test_disallowed_jwt_algorithms_rejected(algorithm: str) -> None:
    with pytest.raises(ValidationError, match="JWT_ALGORITHM"):
        Settings(_env_file=None, jwt_algorithm=algorithm)


def test_production_rejects_debug_and_db_echo() -> None:
    with pytest.raises(ValidationError, match="DEBUG"):
        _settings_for_environment("production", debug=True)
    with pytest.raises(ValidationError, match="DB_ECHO"):
        _settings_for_environment("production", db_echo=True)


@pytest.mark.parametrize("environment", ["development", "production"])
def test_wildcard_cors_origin_rejected_with_credentials_enabled(environment: str) -> None:
    with pytest.raises(ValidationError, match="CORS_ORIGINS"):
        _settings_for_environment(environment, cors_origins=["*"])
    with pytest.raises(ValidationError, match="CORS_ORIGINS"):
        _settings_for_environment(environment, cors_origins=["https://app.example.com", "*"])


@pytest.mark.parametrize("origins", [[], "", ["https://*.example.com"]])
def test_production_rejects_empty_or_wildcard_cors(origins: Any) -> None:
    with pytest.raises(ValidationError, match="CORS_ORIGINS"):
        _settings_for_environment("production", cors_origins=origins)


@pytest.mark.parametrize(
    "origins",
    [
        ["http://app.example.com"],
        ["https://app.example.com", "http://app.example.com"],
        ["app.example.com"],
        ["https://app.example.com/path"],
    ],
)
def test_production_rejects_non_https_or_invalid_cors(origins: Any) -> None:
    with pytest.raises(ValidationError, match="CORS_ORIGINS"):
        _settings_for_environment("production", cors_origins=origins)


def test_production_accepts_valid_https_cors_origins() -> None:
    settings = _settings_for_environment(
        "production",
        cors_origins=["https://app.example.com", "https://admin.example.com:8443"],
    )
    assert settings.cors_origins == [
        "https://app.example.com",
        "https://admin.example.com:8443",
    ]


def test_cors_middleware_uses_explicit_methods_and_headers(app: Any) -> None:
    cors_middleware = next(
        middleware for middleware in app.user_middleware if middleware.cls is CORSMiddleware
    )
    options = cors_middleware.kwargs
    assert options["allow_credentials"] is True
    assert "*" not in options["allow_methods"]
    assert "*" not in options["allow_headers"]
    assert {"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"} <= set(
        options["allow_methods"]
    )
    assert {"Authorization", "Content-Type", "Accept"} <= set(options["allow_headers"])


def test_production_requires_allowed_hosts() -> None:
    with pytest.raises(ValidationError, match="ALLOWED_HOSTS"):
        _settings_for_environment("production", allowed_hosts=None)
    with pytest.raises(ValidationError, match="ALLOWED_HOSTS"):
        _settings_for_environment("production", allowed_hosts="")
    with pytest.raises(ValidationError, match="ALLOWED_HOSTS"):
        _settings_for_environment("production", allowed_hosts=[])


@pytest.mark.parametrize("hosts", [["*"], ["*.example.com"], ["app.example.com", "*"]])
def test_production_rejects_wildcard_allowed_hosts(hosts: list[str]) -> None:
    with pytest.raises(ValidationError, match="ALLOWED_HOSTS"):
        _settings_for_environment("production", allowed_hosts=hosts)


@pytest.mark.parametrize(
    "hosts",
    [
        ["https://app.example.com"],
        ["app.example.com/path"],
        ["bad host"],
        ["-bad.example.com"],
        ["app..example.com"],
        ["app.example.com:abc"],
        ["app.example.com:70000"],
        ["[not-an-ipv6]:8000"],
    ],
)
def test_invalid_allowed_host_values_rejected(hosts: list[str]) -> None:
    with pytest.raises(ValidationError, match="ALLOWED_HOSTS"):
        _settings_for_environment("production", allowed_hosts=hosts)


def test_valid_allowed_host_values_accepted() -> None:
    hosts = ["app.example.com", "api.example.com:8443", "127.0.0.1", "[::1]:8000"]
    settings = _settings_for_environment("production", allowed_hosts=hosts)
    assert settings.allowed_hosts == hosts


@pytest.mark.parametrize(
    ("environment", "expected"),
    [
        ("development", True),
        ("test", True),
        ("staging", False),
        ("production", False),
    ],
)
def test_api_docs_defaults_by_environment(environment: str, expected: bool) -> None:
    settings = _settings_for_environment(environment)
    assert settings.api_docs_enabled is expected


def test_api_docs_can_be_enabled_explicitly_in_production() -> None:
    settings = _settings_for_environment("production", api_docs_enabled=True)
    assert settings.api_docs_enabled is True

    app = create_app(settings=settings)
    with TestClient(app, base_url="https://app.example.com") as client:
        assert client.get("/openapi.json").status_code == 200
        assert client.get("/docs").status_code == 200
        assert client.get("/redoc").status_code == 200


def test_api_docs_disabled_by_default_in_production_app() -> None:
    settings = _settings_for_environment("production")
    assert settings.api_docs_enabled is False

    app = create_app(settings=settings)
    with TestClient(app, base_url="https://app.example.com") as client:
        assert client.get("/openapi.json").status_code == 404
        assert client.get("/docs").status_code == 404
        assert client.get("/redoc").status_code == 404


def test_api_docs_can_be_disabled_explicitly_in_development() -> None:
    settings = Settings(_env_file=None, environment="development", api_docs_enabled=False)
    assert settings.api_docs_enabled is False


@pytest.mark.parametrize("minutes", [0, -1, MAX_ACCESS_TOKEN_EXPIRE_MINUTES + 1, 100000])
def test_access_token_ttl_limits_enforced(minutes: int) -> None:
    with pytest.raises(ValidationError, match="access_token_expire_minutes"):
        Settings(_env_file=None, access_token_expire_minutes=minutes)


@pytest.mark.parametrize("days", [0, -1, MAX_REFRESH_TOKEN_EXPIRE_DAYS + 1, 365])
def test_refresh_token_ttl_limits_enforced(days: int) -> None:
    with pytest.raises(ValidationError, match="refresh_token_expire_days"):
        Settings(_env_file=None, refresh_token_expire_days=days)


def test_token_ttl_boundaries_accepted() -> None:
    settings = Settings(
        _env_file=None,
        access_token_expire_minutes=MAX_ACCESS_TOKEN_EXPIRE_MINUTES,
        refresh_token_expire_days=MAX_REFRESH_TOKEN_EXPIRE_DAYS,
    )
    assert settings.access_token_expire_minutes == MAX_ACCESS_TOKEN_EXPIRE_MINUTES
    assert settings.refresh_token_expire_days == MAX_REFRESH_TOKEN_EXPIRE_DAYS


def test_existing_development_defaults_remain_compatible() -> None:
    settings = Settings(_env_file=None)
    assert settings.environment == "development"
    assert settings.debug is False
    assert settings.db_echo is False
    assert settings.jwt_algorithm == "HS256"
    assert settings.jwt_secret_key.get_secret_value() == ""
    assert settings.cors_origins == DEFAULT_CORS_ORIGINS
    assert settings.api_docs_enabled is True
    assert settings.allowed_hosts == DEFAULT_ALLOWED_HOSTS


def test_existing_test_settings_fixture_remains_compatible(test_settings: Settings) -> None:
    assert test_settings.environment == "test"
    assert test_settings.api_docs_enabled is True
    assert "http://localhost:5173" in test_settings.cors_origins
    create_app(settings=test_settings)


def test_create_app_rejects_invalid_settings_before_startup() -> None:
    settings = _settings_for_environment("production")
    settings.debug = True
    with pytest.raises(ValueError, match="DEBUG"):
        create_app(settings=settings)


def test_lifespan_revalidates_settings_before_accepting_requests() -> None:
    settings = _settings_for_environment("production")
    app = create_app(settings=settings)
    settings.debug = True
    with pytest.raises(ValueError, match="DEBUG"):
        with TestClient(app):
            pass
