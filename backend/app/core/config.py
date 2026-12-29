"""Application configuration loaded from environment variables via Pydantic Settings."""

from __future__ import annotations

import ipaddress
import json
import re
from functools import lru_cache
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import AliasChoices, Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from sqlalchemy.engine import URL

DEFAULT_CORS_ORIGINS: list[str] = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

# Supported symmetric JWT signing algorithms (never allow "none" or asymmetric algs here).
JWT_ALLOWED_ALGORITHMS: frozenset[str] = frozenset({"HS256", "HS384", "HS512"})
JWT_SECRET_MIN_BYTES = 32
JWT_SECRET_RECOMMENDED_BYTES = 48

# Upper bounds for token lifetimes.
MAX_ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours
MAX_REFRESH_TOKEN_EXPIRE_DAYS = 90

# Default trusted hosts for local development/testing. Production must configure explicitly.
DEFAULT_ALLOWED_HOSTS: list[str] = ["localhost", "127.0.0.1", "testserver"]

_PLACEHOLDER_SECRET_MARKERS: tuple[str, ...] = (
    "change_me",
    "change-me",
    "changeme",
    "change me",
    "replace_me",
    "replace-me",
    "replaceme",
    "placeholder",
    "your-secret",
    "your_secret",
    "yoursecret",
    "your-256-bit-secret",
    "generate_a_random",
    "generate-a-random",
    "example-secret",
    "example_secret",
    "sample-secret",
    "sample_secret",
    "test-secret",
    "test_secret",
    "test-only",
    "not-used-in-production",
    "dev-secret",
    "dev_secret",
    "development-secret",
    "development_secret",
    "default-secret",
    "default_secret",
    "secret-key-here",
    "secret_key_here",
    "jwt-secret-key",
    "jwt_secret_key",
    "super-secret",
    "supersecret",
    "insecure",
)

_HOST_LABEL_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")


def _validate_cors_origin_values(origins: list[str]) -> None:
    """Validate CORS origins structurally and reject wildcards.

    The application always enables credentialed CORS requests, so wildcard
    origins are never safe and are rejected in every environment.
    """
    for origin in origins:
        if "*" in origin:
            raise ValueError(
                "CORS_ORIGINS must not contain wildcard origins while credentials are enabled."
            )
        parsed = urlsplit(origin)
        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.hostname
            or parsed.username is not None
            or parsed.password is not None
            or parsed.path
            or parsed.query
            or parsed.fragment
        ):
            raise ValueError(f"Invalid CORS_ORIGINS entry: {origin!r}.")


def _validate_allowed_host_value(host: str) -> None:
    """Validate a single ALLOWED_HOSTS entry (hostname or IP, optional port)."""
    if not host or host != host.strip() or any(char.isspace() for char in host):
        raise ValueError(f"Invalid ALLOWED_HOSTS entry: {host!r}.")
    if any(token in host for token in ("://", "/", "\\", "@", "?", "#")):
        raise ValueError(f"Invalid ALLOWED_HOSTS entry: {host!r}.")

    lowered = host.lower()
    if lowered == "*":
        return

    if lowered.startswith("["):
        end = lowered.find("]")
        if end == -1:
            raise ValueError(f"Invalid ALLOWED_HOSTS entry: {host!r}.")
        ip_part = lowered[1:end]
        try:
            ipaddress.IPv6Address(ip_part)
        except ValueError as exc:
            raise ValueError(f"Invalid ALLOWED_HOSTS entry: {host!r}.") from exc
        remainder = lowered[end + 1 :]
        if remainder:
            if not remainder.startswith(":"):
                raise ValueError(f"Invalid ALLOWED_HOSTS entry: {host!r}.")
            port_text = remainder[1:]
            if not port_text.isdigit() or not 1 <= int(port_text) <= 65535:
                raise ValueError(f"Invalid ALLOWED_HOSTS entry: {host!r}.")
        return

    if lowered.count(":") > 1:
        try:
            ipaddress.IPv6Address(lowered)
        except ValueError as exc:
            raise ValueError(f"Invalid ALLOWED_HOSTS entry: {host!r}.") from exc
        return

    host_part, _, port_text = lowered.partition(":")
    if port_text and (not port_text.isdigit() or not 1 <= int(port_text) <= 65535):
        raise ValueError(f"Invalid ALLOWED_HOSTS entry: {host!r}.")

    if host_part.startswith("*."):
        host_part = host_part[2:]
    if "*" in host_part:
        raise ValueError(f"Invalid ALLOWED_HOSTS entry: {host!r}.")

    labels = host_part.split(".")
    if not labels or any(not _HOST_LABEL_RE.fullmatch(label) for label in labels):
        raise ValueError(f"Invalid ALLOWED_HOSTS entry: {host!r}.")


def _validate_trusted_proxy_values(proxies: list[str]) -> None:
    """Validate trusted reverse proxy entries as explicit IP addresses or CIDR ranges."""
    for entry in proxies:
        if "*" in entry:
            raise ValueError(
                "TRUSTED_PROXY_IPS must list explicit IP addresses or CIDR ranges; "
                "wildcards are not allowed."
            )
        try:
            ipaddress.ip_network(entry, strict=False)
        except ValueError as exc:
            raise ValueError(f"Invalid TRUSTED_PROXY_IPS entry: {entry!r}.") from exc


class Settings(BaseSettings):
    """Centralized runtime settings for the Yogyata backend.

    All sensitive values use ``SecretStr`` so they are masked in representations
    and logs. No real database credentials or signing secrets are hardcoded.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
        # Never include input values in validation errors (may contain secrets).
        hide_input_in_errors=True,
    )

    # Application metadata
    app_name: str = "Yogyata Backend"
    app_version: str = "1.0.0"
    app_description: str = (
        "AI-powered recruitment and onboarding platform API for Recruiter and Candidate portals."
    )
    environment: Literal["development", "staging", "production", "test"] = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    # None means "use environment default": enabled in development/test, disabled in production/staging.
    api_docs_enabled: bool | None = None

    # CORS settings (supports comma-separated string or JSON array in env vars)
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: list(DEFAULT_CORS_ORIGINS)
    )

    # Trusted host allowlist (comma-separated string or JSON array in env vars).
    # None resolves to safe local defaults outside production; production must set it explicitly.
    allowed_hosts: Annotated[list[str] | None, NoDecode] = None

    # PostgreSQL configuration (no hardcoded credentials)
    postgres_host: str = "localhost"
    postgres_port: int = Field(default=5432, ge=1, le=65535)
    postgres_db: str = ""
    postgres_user: str = ""
    postgres_password: SecretStr = Field(default_factory=lambda: SecretStr(""))
    database_url_override: SecretStr | None = Field(default=None, alias="DATABASE_URL")

    # SQLAlchemy engine pooling options
    db_echo: bool = False
    db_pool_size: int = Field(default=5, ge=1)
    db_max_overflow: int = Field(default=10, ge=0)
    db_pool_pre_ping: bool = True

    # JWT security settings (secret must be provided via environment variable)
    jwt_secret_key: SecretStr = Field(default_factory=lambda: SecretStr(""))
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = Field(
        default=30,
        gt=0,
        le=MAX_ACCESS_TOKEN_EXPIRE_MINUTES,
    )
    refresh_token_expire_days: int = Field(
        default=7,
        gt=0,
        le=MAX_REFRESH_TOKEN_EXPIRE_DAYS,
    )

    # File storage & upload limits
    upload_dir: str = "storage/uploads"
    max_resume_size_mb: int = Field(default=5, ge=1, le=50)
    max_project_zip_size_mb: int = Field(default=20, ge=1, le=100)
    max_archive_entries: int = Field(default=500, ge=1, le=5000)
    max_archive_uncompressed_mb: int = Field(default=50, ge=1, le=500)
    max_archive_single_file_mb: int = Field(default=10, ge=1, le=100)
    max_archive_compression_ratio: int = Field(default=100, ge=2, le=1000)

    # AI provider configuration (never hardcode API keys)
    # Supported values: "disabled", "openai", "gemini", "rule_based"
    # "disabled" fails explicitly with 503 rather than returning fake AI results.
    ai_provider: Literal["disabled", "openai", "gemini", "rule_based"] = "disabled"
    ai_api_key: SecretStr = Field(default_factory=lambda: SecretStr(""))
    ai_model: str = ""
    ai_base_url: str = "https://api.openai.com/v1"
    gemini_base_url: str = "https://generativelanguage.googleapis.com/v1beta"
    ai_timeout_seconds: float = Field(default=30.0, gt=0.0, le=180.0)
    ai_max_output_tokens: int = Field(default=1500, ge=128, le=8192)

    # Rate limiting (sliding window per client IP)
    rate_limit_enabled: bool = True
    rate_limit_auth_per_minute: int = Field(default=30, ge=1)
    rate_limit_api_per_minute: int = Field(default=180, ge=1)
    # Reverse proxy IPs/CIDRs allowed to supply X-Forwarded-For client addresses.
    # Empty means forwarded headers are never trusted.
    trusted_proxy_ips: Annotated[list[str], NoDecode] = Field(default_factory=list)

    # Email notifications (transactional outbox via Resend — disabled by default)
    email_notifications_enabled: bool = False
    resend_api_key: SecretStr = Field(default_factory=lambda: SecretStr(""))
    email_from_address: str = Field(
        default="",
        validation_alias=AliasChoices("EMAIL_FROM", "EMAIL_FROM_ADDRESS"),
    )
    admin_notification_email: str = ""
    frontend_base_url: str = "http://localhost:5173"
    email_max_attempts: int = Field(default=5, ge=1, le=20)
    email_processing_lease_seconds: int = Field(default=300, ge=30, le=3600)
    email_retry_base_seconds: float = Field(default=30.0, gt=0.0, le=600.0)
    email_retry_max_seconds: float = Field(default=3600.0, gt=0.0, le=86400.0)

    @property
    def email_from(self) -> str:
        """Canonical sender address accepting either EMAIL_FROM or EMAIL_FROM_ADDRESS."""
        return self.email_from_address.strip()

    @property
    def ai_is_configured(self) -> bool:
        """Return True when the configured AI/screening provider can execute."""
        if self.ai_provider == "disabled":
            return False
        if self.ai_provider == "rule_based":
            return True
        return bool(self.ai_api_key.get_secret_value().strip())

    @field_validator("ai_provider", mode="before")
    @classmethod
    def _normalize_ai_provider(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip().lower()
            return cleaned or "disabled"
        return value

    @field_validator("api_v1_prefix")
    @classmethod
    def _normalize_api_prefix(cls, value: str) -> str:
        prefix = value.strip()
        if not prefix.startswith("/"):
            prefix = f"/{prefix}"
        return prefix.rstrip("/") or "/api/v1"

    @field_validator("jwt_algorithm")
    @classmethod
    def _validate_jwt_algorithm(cls, value: str) -> str:
        algorithm = value.strip().upper()
        if algorithm not in JWT_ALLOWED_ALGORITHMS:
            allowed = ", ".join(sorted(JWT_ALLOWED_ALGORITHMS))
            raise ValueError(f"JWT_ALGORITHM must be one of: {allowed}.")
        return algorithm

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _parse_cors_origins(cls, value: object) -> list[str]:
        if value is None:
            return list(DEFAULT_CORS_ORIGINS)
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                parsed = json.loads(raw)
                if not isinstance(parsed, list):
                    raise ValueError("CORS_ORIGINS JSON value must be a list of strings.")
                return [str(item).strip() for item in parsed if str(item).strip()]
            return [origin.strip() for origin in raw.split(",") if origin.strip()]
        if isinstance(value, (list, tuple, set)):
            return [str(item).strip() for item in value if str(item).strip()]
        raise ValueError("CORS_ORIGINS must be a comma-separated string or a list of origins.")

    @field_validator("cors_origins")
    @classmethod
    def _validate_cors_origins(cls, value: list[str]) -> list[str]:
        _validate_cors_origin_values(value)
        return value

    @field_validator("allowed_hosts", mode="before")
    @classmethod
    def _parse_allowed_hosts(cls, value: object) -> object:
        if value is None:
            return None
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                parsed = json.loads(raw)
                if not isinstance(parsed, list):
                    raise ValueError("ALLOWED_HOSTS JSON value must be a list of strings.")
                return [str(item).strip() for item in parsed if str(item).strip()]
            return [host.strip() for host in raw.split(",") if host.strip()]
        if isinstance(value, (list, tuple, set)):
            return [str(item).strip() for item in value if str(item).strip()]
        raise ValueError("ALLOWED_HOSTS must be a comma-separated string or a list of hosts.")

    @field_validator("trusted_proxy_ips", mode="before")
    @classmethod
    def _parse_trusted_proxy_ips(cls, value: object) -> list[str]:
        if value is None:
            return []
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                parsed = json.loads(raw)
                if not isinstance(parsed, list):
                    raise ValueError("TRUSTED_PROXY_IPS JSON value must be a list of strings.")
                return [str(item).strip() for item in parsed if str(item).strip()]
            return [item.strip() for item in raw.split(",") if item.strip()]
        if isinstance(value, (list, tuple, set)):
            return [str(item).strip() for item in value if str(item).strip()]
        raise ValueError("TRUSTED_PROXY_IPS must be a comma-separated string or a list of IPs.")

    @field_validator("trusted_proxy_ips")
    @classmethod
    def _validate_trusted_proxy_ips(cls, value: list[str]) -> list[str]:
        _validate_trusted_proxy_values(value)
        return value

    @field_validator("database_url_override", mode="before")
    @classmethod
    def _empty_str_to_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @model_validator(mode="after")
    def _finalize_and_validate_security(self) -> "Settings":
        if self.api_docs_enabled is None:
            self.api_docs_enabled = self.environment in {"development", "test"}
        if self.allowed_hosts is None:
            self.allowed_hosts = (
                [] if self.environment == "production" else list(DEFAULT_ALLOWED_HOSTS)
            )
        self.validate_startup_configuration()
        return self

    def _validate_jwt_secret_strength(self) -> None:
        """Validate production/staging JWT secret without ever exposing its value."""
        secret = self.jwt_secret_key.get_secret_value().strip()
        if not secret:
            raise ValueError(
                "JWT_SECRET_KEY must be configured with a strong random value in production/staging."
            )
        if len(secret.encode("utf-8")) < JWT_SECRET_MIN_BYTES:
            raise ValueError(
                f"JWT_SECRET_KEY must be at least {JWT_SECRET_MIN_BYTES} bytes; "
                f"use at least {JWT_SECRET_RECOMMENDED_BYTES} random bytes."
            )
        normalized = secret.lower()
        if any(marker in normalized for marker in _PLACEHOLDER_SECRET_MARKERS):
            raise ValueError(
                "JWT_SECRET_KEY appears to be a placeholder/example value. "
                "Generate a random secret instead."
            )

    def validate_startup_configuration(self) -> None:
        """Validate security-sensitive configuration before the app accepts requests."""
        allowed_algorithms = ", ".join(sorted(JWT_ALLOWED_ALGORITHMS))
        if self.jwt_algorithm.strip().upper() not in JWT_ALLOWED_ALGORITHMS:
            raise ValueError(f"JWT_ALGORITHM must be one of: {allowed_algorithms}.")
        if not 0 < self.access_token_expire_minutes <= MAX_ACCESS_TOKEN_EXPIRE_MINUTES:
            raise ValueError(
                "ACCESS_TOKEN_EXPIRE_MINUTES must be between 1 and "
                f"{MAX_ACCESS_TOKEN_EXPIRE_MINUTES}."
            )
        if not 0 < self.refresh_token_expire_days <= MAX_REFRESH_TOKEN_EXPIRE_DAYS:
            raise ValueError(
                "REFRESH_TOKEN_EXPIRE_DAYS must be between 1 and "
                f"{MAX_REFRESH_TOKEN_EXPIRE_DAYS}."
            )
        _validate_cors_origin_values(self.cors_origins)
        _validate_trusted_proxy_values(self.trusted_proxy_ips)

        if self.environment in {"production", "staging"}:
            self._validate_jwt_secret_strength()

        if self.environment == "production":
            if self.debug:
                raise ValueError("DEBUG must be false in production.")
            if self.db_echo:
                raise ValueError("DB_ECHO must be false in production.")
            if not self.cors_origins:
                raise ValueError(
                    "CORS_ORIGINS must explicitly list at least one HTTPS origin in production."
                )
            if any(urlsplit(origin).scheme != "https" for origin in self.cors_origins):
                raise ValueError("CORS_ORIGINS must use only HTTPS origins in production.")
            if not self.allowed_hosts:
                raise ValueError("ALLOWED_HOSTS must be configured in production.")
            if any("*" in host for host in self.allowed_hosts):
                raise ValueError("ALLOWED_HOSTS must not contain wildcard entries in production.")

        for host in self.allowed_hosts or []:
            _validate_allowed_host_value(host)

        self._validate_email_configuration()

    def _validate_email_configuration(self) -> None:
        """No-op while external email delivery (Resend) is temporarily disabled for the MVP."""
        return

    @property
    def has_database_config(self) -> bool:
        """Return True when either DATABASE_URL or required POSTGRES_* fields are set."""
        if self.database_url_override is not None:
            return bool(self.database_url_override.get_secret_value().strip())
        return bool(
            self.postgres_host.strip()
            and self.postgres_db.strip()
            and self.postgres_user.strip()
            and self.postgres_password.get_secret_value()
        )

    def build_database_url(self) -> str | URL:
        """Build a SQLAlchemy database URL safely from environment configuration.

        Uses ``URL.create`` for component-based config so special characters in
        usernames or passwords are escaped properly.
        """
        if self.database_url_override is not None:
            raw_url = self.database_url_override.get_secret_value().strip()
            if raw_url:
                return raw_url

        missing = [
            name
            for name, present in (
                ("POSTGRES_DB", bool(self.postgres_db.strip())),
                ("POSTGRES_USER", bool(self.postgres_user.strip())),
                ("POSTGRES_PASSWORD", bool(self.postgres_password.get_secret_value())),
            )
            if not present
        ]
        if missing:
            missing_list = ", ".join(missing)
            raise ValueError(
                f"Database configuration is incomplete. Missing environment variable(s): "
                f"{missing_list} (or set DATABASE_URL)."
            )

        return URL.create(
            drivername="postgresql+psycopg",
            username=self.postgres_user.strip(),
            password=self.postgres_password.get_secret_value(),
            host=self.postgres_host.strip(),
            port=self.postgres_port,
            database=self.postgres_db.strip(),
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return the cached application settings instance."""
    return Settings()
