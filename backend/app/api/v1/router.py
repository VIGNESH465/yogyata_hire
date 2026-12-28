"""Centralized API v1 router aggregating all v1 endpoint routers."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.endpoints import admin, auth, health

api_v1_router = APIRouter()
api_v1_router.include_router(health.router)
api_v1_router.include_router(auth.router)
api_v1_router.include_router(admin.router)

# Future Phase 3+ routers (jobs, applications, screening, assessments, etc.)
# will be registered here.
