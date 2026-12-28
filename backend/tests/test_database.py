"""Tests for database session lifecycle, connectivity checks, and Alembic metadata."""

from __future__ import annotations

import logging
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from alembic.config import Config
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session, sessionmaker

from app.database.base import Base
from app.database.connection import check_database_connection, get_db


def test_get_db_yields_session_and_closes_on_exit(
    test_session_factory: sessionmaker[Session],
) -> None:
    mock_session = MagicMock(spec=Session)
    local_factory = MagicMock(return_value=mock_session)

    with patch("app.database.connection.get_session_factory", return_value=local_factory):
        gen = get_db()
        yielded = next(gen)
        assert yielded is mock_session
        with pytest.raises(StopIteration):
            next(gen)

    mock_session.rollback.assert_not_called()
    mock_session.close.assert_called_once()


def test_get_db_rolls_back_and_closes_on_exception() -> None:
    mock_session = MagicMock(spec=Session)
    local_factory = MagicMock(return_value=mock_session)

    with patch("app.database.connection.get_session_factory", return_value=local_factory):
        gen = get_db()
        next(gen)
        with pytest.raises(RuntimeError, match="boom"):
            gen.throw(RuntimeError("boom"))

    mock_session.rollback.assert_called_once()
    mock_session.close.assert_called_once()


def test_check_database_connection_succeeds_with_isolated_session(
    test_db_session: Session,
) -> None:
    assert check_database_connection(db=test_db_session) is True


def test_check_database_connection_hides_credentials_on_error(
    caplog: pytest.LogCaptureFixture,
) -> None:
    secret_dsn = "postgresql+psycopg://secret_user:super_secret_pw@db:5432/yogyata"
    broken_session = MagicMock(spec=Session)
    broken_session.execute.side_effect = OperationalError(
        "SELECT 1", {}, Exception(f"connection failed for {secret_dsn}")
    )

    with caplog.at_level(logging.WARNING):
        result = check_database_connection(db=broken_session)

    assert result is False
    assert "super_secret_pw" not in caplog.text
    assert "secret_user" not in caplog.text
    assert "OperationalError" in caplog.text


def test_alembic_config_points_to_migrations_and_has_blank_url() -> None:
    alembic_ini = Path(__file__).resolve().parent.parent / "alembic.ini"
    alembic_cfg = Config(str(alembic_ini))

    assert alembic_cfg.get_main_option("script_location") == "migrations"
    assert (alembic_cfg.get_main_option("sqlalchemy.url") or "").strip() == ""
    assert Base.metadata.naming_convention["pk"] == "pk_%(table_name)s"
