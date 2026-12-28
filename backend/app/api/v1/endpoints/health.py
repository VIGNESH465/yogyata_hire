"""Health check endpoints for application liveness and database readiness."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse

from app.core.config import Settings, get_settings
from app.schemas.health import DatabaseHealthResponse, HealthResponse
from app.services.health_service import (
    check_database_readiness,
    get_application_health,
    get_database_health_response,
)

router = APIRouter(tags=["Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    status_code=status.HTTP_200_OK,
    summary="Application health check",
    description="Verify that the Yogyata FastAPI service is running.",
)
def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Return application liveness status."""
    return get_application_health(settings)


@router.get(
    "/health/db",
    response_model=DatabaseHealthResponse,
    status_code=status.HTTP_200_OK,
    responses={
        status.HTTP_503_SERVICE_UNAVAILABLE: {
            "model": DatabaseHealthResponse,
            "description": "Database connection is unavailable.",
        }
    },
    summary="Database health check",
    description=(
        "Verify PostgreSQL connectivity without exposing credentials or internal error details."
    ),
)
def database_health_check(
    settings: Settings = Depends(get_settings),
    is_db_ready: bool = Depends(check_database_readiness),
) -> JSONResponse:
    """Return database readiness status with HTTP 200 or 503."""
    payload = get_database_health_response(settings=settings, is_healthy=is_db_ready)
    http_status = (
        status.HTTP_200_OK if is_db_ready else status.HTTP_503_SERVICE_UNAVAILABLE
    )
    return JSONResponse(status_code=http_status, content=payload.model_dump())
