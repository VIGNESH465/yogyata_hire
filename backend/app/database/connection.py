"""SQLAlchemy 2.0 engine, session factory, and FastAPI session dependency."""

from __future__ import annotations

import logging
from collections.abc import Generator
from functools import lru_cache
from typing import Any

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)


def _is_sqlite_url(url: object) -> bool:
    return str(url).startswith("sqlite")


def create_db_engine(settings: Settings | None = None) -> Engine:
    """Create a configured SQLAlchemy 2.0 engine from application settings."""
    active_settings = settings or get_settings()
    database_url = active_settings.build_database_url()

    engine_kwargs: dict[str, Any] = {
        "echo": active_settings.db_echo,
        "pool_pre_ping": active_settings.db_pool_pre_ping,
    }
    if not _is_sqlite_url(database_url):
        engine_kwargs["pool_size"] = active_settings.db_pool_size
        engine_kwargs["max_overflow"] = active_settings.db_max_overflow

    return create_engine(database_url, **engine_kwargs)


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    """Return the lazily initialized application database engine."""
    return create_db_engine(get_settings())


@lru_cache(maxsize=1)
def get_session_factory() -> sessionmaker[Session]:
    """Return the lazily initialized SQLAlchemy session factory."""
    return sessionmaker(
        bind=get_engine(),
        class_=Session,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )


def dispose_engine() -> None:
    """Dispose the cached engine pool if it has been initialized."""
    if get_engine.cache_info().currsize > 0:
        get_engine().dispose()
    get_session_factory.cache_clear()
    get_engine.cache_clear()


def get_db() -> Generator[Session, None, None]:
    """Yield a scoped database session and ensure rollback on error and cleanup."""
    session_factory = get_session_factory()
    db = session_factory()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def check_database_connection(db: Session | None = None) -> bool:
    """Verify database connectivity using a lightweight ``SELECT 1`` query.

    Returns ``False`` instead of raising so callers never expose internal errors
    or credentials. Only the exception class name is logged.
    """
    try:
        if db is not None:
            db.execute(text("SELECT 1"))
            return True

        engine = get_engine()
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, ValueError, OSError) as exc:
        logger.warning("Database connectivity check failed (%s).", type(exc).__name__)
        return False
