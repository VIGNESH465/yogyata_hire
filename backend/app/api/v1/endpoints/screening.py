"""Phase 6 AI resume screening endpoints."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_approved_recruiter, require_candidate
from app.core.config import Settings, get_settings
from app.database.connection import get_db
from app.models.enums import AIProcessingStatus
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.screening import (
    CandidateScreeningResponse,
    ResumeScreeningResponse,
    ScreeningConfigStatusResponse,
)
from app.services import screening_service

router = APIRouter(prefix="/screening", tags=["AI Resume Screening"])


@router.get(
    "/status",
    response_model=ScreeningConfigStatusResponse,
    summary="Check whether an AI screening provider is configured",
)
def get_provider_status(
    _: User = Depends(require_approved_recruiter),
    settings: Settings = Depends(get_settings),
) -> ScreeningConfigStatusResponse:
    return screening_service.get_screening_config_status(settings)


@router.post(
    "/applications/{application_id}/run",
    response_model=ResumeScreeningResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Run resume screening for an application (advisory; never auto-rejects)",
)
def run_screening(
    application_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ResumeScreeningResponse:
    record = screening_service.run_resume_screening(db, recruiter, application_id, settings)
    return ResumeScreeningResponse.model_validate(record)


@router.get(
    "/reports/{screening_id}",
    response_model=ResumeScreeningResponse,
    summary="Get a single screening report (owning approved recruiter only)",
)
def get_single_screening_report(
    screening_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> ResumeScreeningResponse:
    record = screening_service.get_screening_report(db, recruiter, screening_id)
    return ResumeScreeningResponse.model_validate(record)


@router.get(
    "/applications/{application_id}",
    response_model=PaginatedResponse[ResumeScreeningResponse],
    summary="List paginated screening history for an application",
)
def list_screenings_for_application(
    application_id: UUID,
    status_filter: AIProcessingStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> PaginatedResponse[ResumeScreeningResponse]:
    rows, total = screening_service.list_application_screenings(
        db,
        recruiter,
        application_id,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(
        items=[ResumeScreeningResponse.model_validate(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/jobs/{job_id}",
    response_model=PaginatedResponse[ResumeScreeningResponse],
    summary="List paginated screening reports for a job owned by the recruiter",
)
def list_screenings_for_job(
    job_id: UUID,
    status_filter: AIProcessingStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> PaginatedResponse[ResumeScreeningResponse]:
    rows, total = screening_service.list_job_screenings(
        db,
        recruiter,
        job_id,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(
        items=[ResumeScreeningResponse.model_validate(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/my-applications/{application_id}",
    response_model=PaginatedResponse[CandidateScreeningResponse],
    summary="Candidate-safe screening feedback for the authenticated candidate's own application",
)
def list_my_application_screenings(
    application_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> PaginatedResponse[CandidateScreeningResponse]:
    rows, total = screening_service.list_candidate_application_screenings(
        db,
        candidate,
        application_id,
        page=page,
        page_size=page_size,
    )
    items = [
        CandidateScreeningResponse(
            id=row.id,
            application_id=row.application_id,
            job_id=row.job_id,
            status=row.status,
            matching_skills=list(row.matching_skills or []),
            missing_skills=list(row.missing_skills or []),
            data_completeness=(row.score_breakdown or {}).get("data_completeness"),
            missing_information_notes=list((row.score_breakdown or {}).get("missing_information_notes") or []),
            recommendation_summary=row.recommendation_summary,
            created_at=row.created_at,
        )
        for row in rows
    ]
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)
