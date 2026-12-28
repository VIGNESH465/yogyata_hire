"""Schemas for application and database health check responses."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    """Response payload for ``GET /api/v1/health``."""

    model_config = ConfigDict(frozen=True)

    status: Literal["healthy"]
    application: str


class DatabaseHealthResponse(BaseModel):
    """Response payload for ``GET /api/v1/health/db``."""

    model_config = ConfigDict(frozen=True)

    status: Literal["healthy", "unhealthy"]
    application: str
    database: Literal["connected", "unavailable"]
