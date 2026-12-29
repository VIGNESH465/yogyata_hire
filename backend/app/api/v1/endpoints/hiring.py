"""Phase 9 hiring decision and consolidated candidate review packet endpoints."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import (
    require_approved_recruiter,
    require_candidate,
    require_roles,
)
from app.core.config import Settings, get_settings
from app.database.connection import get_db
from app.models.enums import HiringDecisionType, UserRole
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.hiring_decision import (
    CandidateReviewPacketResponse,
    HiringDecisionCandidateResponse,
    HiringDecisionCreate,
    HiringDecisionResponse,
    PipelineSummaryResponse,
)
from app.services import hiring_decision_service

router = APIRouter(prefix="/hiring", tags=["Hiring Decisions"])


@router.get(
    "/applications/{application_id}/review",
    response_model=CandidateReviewPacketResponse,
    summary="Consolidated candidate review packet (owner approved recruiter or admin read-only)",
)
def get_review_packet(
    application_id: UUID,
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> CandidateReviewPacketResponse:
    return hiring_decision_service.get_candidate_review_packet(db, viewer, application_id)


@router.post(
    "/applications/{application_id}/decisions",
    response_model=HiringDecisionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record an append-only recruiter hiring decision (owner approved recruiter only)",
)
def create_decision(
    application_id: UUID,
    payload: HiringDecisionCreate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> HiringDecisionResponse:
    return hiring_decision_service.record_hiring_decision(
        db, recruiter, application_id, payload, settings=settings
    )


@router.get(
    "/applications/{application_id}/decisions",
    response_model=PaginatedResponse[HiringDecisionResponse],
    summary="List paginated hiring decision history for an application (recruiter owner or admin RO)",
)
def get_decisions(
    application_id: UUID,
    decision_filter: HiringDecisionType | None = Query(default=None, alias="decision"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> PaginatedResponse[HiringDecisionResponse]:
    items, total = hiring_decision_service.list_decision_history(
        db,
        viewer,
        application_id,
        decision_filter=decision_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/jobs/{job_id}/decisions",
    response_model=PaginatedResponse[HiringDecisionResponse],
    summary="List paginated hiring decisions across all applications for a job (recruiter owner or admin RO)",
)
def get_job_decisions(
    job_id: UUID,
    decision_filter: HiringDecisionType | None = Query(default=None, alias="decision"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> PaginatedResponse[HiringDecisionResponse]:
    items, total = hiring_decision_service.list_job_decisions(
        db,
        viewer,
        job_id,
        decision_filter=decision_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/jobs/{job_id}/pipeline-summary",
    response_model=PipelineSummaryResponse,
    summary="Get application-status and hiring-decision counts for a job (recruiter owner or admin RO)",
)
def get_pipeline_summary(
    job_id: UUID,
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> PipelineSummaryResponse:
    return hiring_decision_service.get_job_pipeline_summary(db, viewer, job_id)


@router.get(
    "/decisions/{decision_id}",
    response_model=HiringDecisionResponse,
    summary="Get a single hiring decision detail (recruiter owner or admin RO)",
)
def get_decision_by_id(
    decision_id: UUID,
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> HiringDecisionResponse:
    return hiring_decision_service.get_decision_detail(db, viewer, decision_id)


@router.get(
    "/my-applications/{application_id}/decisions",
    response_model=PaginatedResponse[HiringDecisionCandidateResponse],
    summary="Candidate-safe paginated hiring decision history (excludes internal notes, reason, reviewer ID, HOLD)",
)
def get_my_application_decisions(
    application_id: UUID,
    decision_filter: HiringDecisionType | None = Query(default=None, alias="decision"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> PaginatedResponse[HiringDecisionCandidateResponse]:
    items, total = hiring_decision_service.list_candidate_decision_history(
        db,
        candidate,
        application_id,
        decision_filter=decision_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)
