"""Health check service logic for application and database readiness."""

from __future__ import annotations

from app.core.config import Settings
from app.database.connection import check_database_connection
from app.schemas.health import DatabaseHealthResponse, HealthResponse


def get_application_health(settings: Settings) -> HealthResponse:
    """Return the application liveness payload."""
    return HealthResponse(status="healthy", application=settings.app_name)


def check_database_readiness() -> bool:
    """Execute the database connectivity check via the database layer."""
    return check_database_connection()


def get_database_health_response(
    settings: Settings,
    is_healthy: bool,
) -> DatabaseHealthResponse:
    """Build a sanitized database health response payload."""
    return DatabaseHealthResponse(
        status="healthy" if is_healthy else "unhealthy",
        application=settings.app_name,
        database="connected" if is_healthy else "unavailable",
    )
