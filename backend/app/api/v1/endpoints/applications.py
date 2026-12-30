"""Phase 5 job application API endpoints."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Body, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import (
    get_current_user,
    require_approved_recruiter,
    require_candidate,
    require_roles,
)
from app.core.config import Settings, get_settings
from app.database.connection import get_db
from app.models.enums import ApplicationStatus, UserRole
from app.models.user import User
from app.schemas.application import (
    ApplicationCreate,
    ApplicationDetailResponse,
    ApplicationResponse,
    ApplicationResumeUpdate,
    ApplicationStatusUpdate,
    WithdrawRequest,
)
from app.schemas.common import PaginatedResponse
from app.services import application_service, screening_service

router = APIRouter(prefix="/applications", tags=["Applications"])


@router.post(
    "",
    response_model=ApplicationDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Apply to a published job posting (candidate only)",
)
def submit_application(
    payload: ApplicationCreate,
    background_tasks: BackgroundTasks,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ApplicationDetailResponse:
    result = application_service.apply_to_job(db, candidate, payload)
    if settings.ai_provider in {"openai", "gemini"} and settings.ai_is_configured:
        background_tasks.add_task(
            screening_service.run_auto_screening_in_background, result.id, settings
        )
    return result


@router.get(
    "/me",
    response_model=PaginatedResponse[ApplicationResponse],
    summary="List current candidate's application history",
)
def list_my_applications(
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> PaginatedResponse[ApplicationResponse]:
    items, total = application_service.list_candidate_applications(
        db,
        candidate,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/jobs/{job_id}/applicants",
    response_model=PaginatedResponse[ApplicationResponse],
    summary="List applicants for an owned job posting (approved owner recruiter or admin RO)",
)
def list_applicants_for_job(
    job_id: UUID,
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
    screened_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> PaginatedResponse[ApplicationResponse]:
    items, total = application_service.list_job_applicants(
        db,
        viewer,
        job_id,
        status_filter=status_filter,
        screened_only=screened_only,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/{application_id}",
    response_model=ApplicationDetailResponse,
    summary="Get application details and status history",
)
def get_application(
    application_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApplicationDetailResponse:
    return application_service.get_application_details(db, application_id, current_user)


@router.post(
    "/{application_id}/withdraw",
    response_model=ApplicationDetailResponse,
    summary="Withdraw candidate's own application",
)
def withdraw_my_application(
    application_id: UUID,
    payload: WithdrawRequest | None = Body(default=None),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> ApplicationDetailResponse:
    return application_service.withdraw_application(
        db,
        candidate,
        application_id,
        note=payload.note if payload else None,
    )


@router.patch(
    "/{application_id}/resume",
    response_model=ApplicationDetailResponse,
    summary="Update attached resume on an application awaiting screening and re-run AI screening",
)
def update_my_application_resume(
    application_id: UUID,
    payload: ApplicationResumeUpdate,
    background_tasks: BackgroundTasks,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ApplicationDetailResponse:
    result = application_service.update_application_resume(
        db, candidate, application_id, payload.resume_id
    )
    if settings.ai_provider in {"openai", "gemini"} and settings.ai_is_configured:
        background_tasks.add_task(
            screening_service.run_auto_screening_in_background, result.id, settings
        )
    return result


@router.patch(
    "/{application_id}/status",
    response_model=ApplicationDetailResponse,
    summary="Update application pipeline status (owning approved recruiter only)",
)
def update_status(
    application_id: UUID,
    payload: ApplicationStatusUpdate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> ApplicationDetailResponse:
    return application_service.update_application_status(db, recruiter, application_id, payload)
