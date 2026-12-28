"""Application configuration loaded from environment variables via Pydantic Settings."""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Annotated, Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from sqlalchemy.engine import URL

DEFAULT_CORS_ORIGINS: list[str] = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]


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
    )

    # Application metadata
    app_name: str = "Yogyata Backend"
    app_version: str = "0.1.0"
    app_description: str = (
        "AI-powered recruitment and onboarding platform API for Recruiter and Candidate portals."
    )
    environment: Literal["development", "staging", "production", "test"] = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    # CORS settings (supports comma-separated string or JSON array in env vars)
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: list(DEFAULT_CORS_ORIGINS)
    )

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
    access_token_expire_minutes: int = Field(default=30, gt=0)
    refresh_token_expire_days: int = Field(default=7, gt=0)

    @field_validator("api_v1_prefix")
    @classmethod
    def _normalize_api_prefix(cls, value: str) -> str:
        prefix = value.strip()
        if not prefix.startswith("/"):
            prefix = f"/{prefix}"
        return prefix.rstrip("/") or "/api/v1"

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

    @field_validator("database_url_override", mode="before")
    @classmethod
    def _empty_str_to_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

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
