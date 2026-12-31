"""Centralized API v1 router aggregating all v1 endpoint routers."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.endpoints import (
    admin,
    applications,
    assessments,
    auth,
    health,
    hiring,
    interviews,
    jobs,
    notifications,
    offers,
    onboarding,
    pipeline,
    profiles,
    projects,
    screening,
)

api_v1_router = APIRouter()
api_v1_router.include_router(health.router)
api_v1_router.include_router(auth.router)
api_v1_router.include_router(admin.router)
api_v1_router.include_router(profiles.router)
api_v1_router.include_router(jobs.router)
api_v1_router.include_router(applications.router)
api_v1_router.include_router(screening.router)
api_v1_router.include_router(pipeline.router)
api_v1_router.include_router(assessments.router)
api_v1_router.include_router(projects.router)
api_v1_router.include_router(interviews.router)
api_v1_router.include_router(hiring.router)
api_v1_router.include_router(offers.router)
api_v1_router.include_router(onboarding.router)
api_v1_router.include_router(notifications.router)
