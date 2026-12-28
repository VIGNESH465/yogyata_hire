"""Tests for Pydantic Settings configuration and database URL construction."""

from __future__ import annotations

import pytest
from sqlalchemy.engine import URL

from app.core.config import Settings


def test_default_settings_do_not_contain_hardcoded_secrets() -> None:
    settings = Settings(_env_file=None)

    assert settings.app_name == "Yogyata Backend"
    assert settings.api_v1_prefix == "/api/v1"
    assert settings.postgres_password.get_secret_value() == ""
    assert settings.jwt_secret_key.get_secret_value() == ""
    assert settings.has_database_config is False


def test_cors_origins_parse_comma_separated_and_json() -> None:
    csv_settings = Settings(
        _env_file=None,
        cors_origins="http://localhost:5173, http://127.0.0.1:5173 ",
    )
    assert csv_settings.cors_origins == [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    json_settings = Settings(
        _env_file=None,
        cors_origins='["http://localhost:3000", "https://app.example.com"]',
    )
    assert json_settings.cors_origins == [
        "http://localhost:3000",
        "https://app.example.com",
    ]


def test_build_database_url_escapes_special_characters() -> None:
    settings = Settings(
        _env_file=None,
        postgres_host="db.local",
        postgres_port=5432,
        postgres_db="yogyata_test",
        postgres_user="app_user",
        postgres_password="p@ss:w/ord%123",
    )

    url = settings.build_database_url()
    assert isinstance(url, URL)
    assert url.drivername == "postgresql+psycopg"
    assert url.username == "app_user"
    assert url.password == "p@ss:w/ord%123"
    assert url.host == "db.local"
    assert url.database == "yogyata_test"
    # Secret must remain masked in Settings repr.
    assert "p@ss:w/ord%123" not in repr(settings)


def test_build_database_url_prefers_override() -> None:
    override = "postgresql+psycopg://override_user:override_pass@localhost:5433/yogyata_ci"
    settings = Settings(_env_file=None, DATABASE_URL=override)

    assert settings.has_database_config is True
    assert settings.build_database_url() == override
    assert "override_pass" not in repr(settings)


def test_build_database_url_raises_when_incomplete() -> None:
    settings = Settings(_env_file=None, postgres_host="localhost")

    with pytest.raises(ValueError, match="POSTGRES_DB"):
        settings.build_database_url()


def test_api_v1_prefix_is_normalized() -> None:
    settings = Settings(_env_file=None, api_v1_prefix="api/v1/")
    assert settings.api_v1_prefix == "/api/v1"
