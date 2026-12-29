"""Shared pytest fixtures providing isolated test settings and database sessions."""

from __future__ import annotations

import os
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import Settings, get_settings
from app.database.base import Base
from app.database.connection import check_database_connection, get_db
from app.main import create_app
from app.services.health_service import check_database_readiness

TEST_JWT_SECRET = "test-only-jwt-secret-key-not-used-in-production-0123456789"


@pytest.fixture(scope="session")
def test_database_url() -> str:
    """Use an explicit TEST_DATABASE_URL or fall back to isolated in-memory SQLite."""
    return os.getenv("TEST_DATABASE_URL", "").strip() or "sqlite:///:memory:"


@pytest.fixture
def test_settings(test_database_url: str, tmp_path: Path) -> Settings:
    """Provide isolated Settings that do not read a local developer .env file."""
    return Settings(
        _env_file=None,
        environment="test",
        app_name="Yogyata Backend",
        cors_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
        DATABASE_URL=test_database_url,
        jwt_secret_key=TEST_JWT_SECRET,
        upload_dir=str(tmp_path / "uploads"),
        ai_provider="disabled",
        rate_limit_enabled=False,
    )


@pytest.fixture
def test_engine(test_database_url: str) -> Generator[Engine, None, None]:
    """Create an isolated SQLAlchemy engine for each test."""
    if test_database_url.startswith("sqlite"):
        engine = create_engine(
            test_database_url,
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
    else:
        engine = create_engine(test_database_url, pool_pre_ping=True)

    Base.metadata.create_all(bind=engine)
    try:
        yield engine
    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture
def test_session_factory(test_engine: Engine) -> sessionmaker[Session]:
    """Return a sessionmaker bound to the isolated test engine."""
    return sessionmaker(
        bind=test_engine,
        class_=Session,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )


@pytest.fixture
def test_db_session(
    test_session_factory: sessionmaker[Session],
) -> Generator[Session, None, None]:
    """Yield an isolated SQLAlchemy Session and close it after the test."""
    session = test_session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def app(
    test_settings: Settings,
    test_session_factory: sessionmaker[Session],
) -> FastAPI:
    """Create a FastAPI app wired exclusively to isolated test settings and database."""
    application = create_app(settings=test_settings)

    def override_get_settings() -> Settings:
        return test_settings

    def override_get_db() -> Generator[Session, None, None]:
        db = test_session_factory()
        try:
            yield db
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    def override_check_database_readiness() -> bool:
        with test_session_factory() as db:
            return check_database_connection(db=db)

    application.dependency_overrides[get_settings] = override_get_settings
    application.dependency_overrides[get_db] = override_get_db
    application.dependency_overrides[check_database_readiness] = (
        override_check_database_readiness
    )
    return application


@pytest.fixture
def client(app: FastAPI) -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient for the isolated test application."""
    with TestClient(app) as test_client:
        yield test_client
