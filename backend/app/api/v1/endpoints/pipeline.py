"""Automated AI hiring pipeline API endpoints (35s screening -> 25m assessment -> 50m debug -> HR -> 24h offer)."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import (
    require_approved_recruiter,
    require_candidate,
    require_roles,
)
from app.core.config import Settings, get_settings
from app.database.connection import get_db
from app.models.enums import UserRole
from app.models.user import User
from app.schemas.pipeline import (
    PipelineATSCheckRequest,
    PipelineATSCheckResponse,
    PipelineAssessmentSubmitRequest,
    PipelineCandidateResponse,
    PipelineDebugSubmitRequest,
    PipelineRecruiterDecisionRequest,
    PipelineRecruiterResponse,
    PipelineTabSwitchRequest,
    PipelineTabSwitchResponse,
)
from app.services import pipeline_service

router = APIRouter(prefix="/pipeline", tags=["Automated AI Hiring Pipeline"])


@router.post(
    "/ats-check",
    response_model=PipelineATSCheckResponse,
    summary="Analyze candidate's uploaded resume for ATS score and improvement tips",
)
def ats_check(
    payload: PipelineATSCheckRequest,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PipelineATSCheckResponse:
    return pipeline_service.check_resume_with_ats(
        db,
        candidate,
        settings,
        resume_id=payload.resume_id,
        job_id=payload.job_id,
    )


@router.get(
    "/applications/{application_id}",
    response_model=PipelineCandidateResponse,
    summary="Get (or initialize with 35s screening) the candidate's automated interview pipeline",
)
def get_my_pipeline(
    application_id: UUID,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PipelineCandidateResponse:
    return pipeline_service.get_candidate_pipeline(db, candidate, application_id, settings)


@router.post(
    "/applications/{application_id}/rescreen",
    response_model=PipelineCandidateResponse,
    summary="Re-run resume screening with a fresh 35-second timer after updating resume",
)
def rescreen_my_application(
    application_id: UUID,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PipelineCandidateResponse:
    return pipeline_service.rerun_candidate_screening(db, candidate, application_id, settings)


@router.post(
    "/applications/{application_id}/assessment/start",
    response_model=PipelineCandidateResponse,
    summary="Start the 25-minute proctored role + resume assessment",
)
def start_assessment(
    application_id: UUID,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PipelineCandidateResponse:
    return pipeline_service.start_pipeline_assessment(db, candidate, application_id, settings)


@router.post(
    "/applications/{application_id}/assessment/submit",
    response_model=PipelineCandidateResponse,
    summary="Submit and auto-evaluate the assessment (80% pass criteria)",
)
def submit_assessment(
    application_id: UUID,
    payload: PipelineAssessmentSubmitRequest,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PipelineCandidateResponse:
    return pipeline_service.submit_pipeline_assessment(
        db, candidate, application_id, payload, settings
    )


@router.post(
    "/applications/{application_id}/debug/start",
    response_model=PipelineCandidateResponse,
    summary="Start the 50-minute proctored project debugging challenge",
)
def start_debug_round(
    application_id: UUID,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PipelineCandidateResponse:
    return pipeline_service.start_pipeline_debug(db, candidate, application_id, settings)


@router.post(
    "/applications/{application_id}/debug/submit",
    response_model=PipelineCandidateResponse,
    summary="Submit and evaluate the debugged code (85% pass criteria + vacancy eligibility check)",
)
def submit_debug_round(
    application_id: UUID,
    payload: PipelineDebugSubmitRequest,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PipelineCandidateResponse:
    return pipeline_service.submit_pipeline_debug(
        db, candidate, application_id, payload, settings
    )


@router.post(
    "/applications/{application_id}/tab-switch",
    response_model=PipelineTabSwitchResponse,
    summary="Record a tab-switch/focus-loss violation (auto-submits on violation 3)",
)
def report_tab_switch(
    application_id: UUID,
    payload: PipelineTabSwitchRequest,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PipelineTabSwitchResponse:
    return pipeline_service.record_tab_switch(
        db, candidate, application_id, payload.stage, settings
    )


@router.get(
    "/recruiter/summary",
    response_model=list[PipelineRecruiterResponse],
    summary="List all candidate interview pipeline evaluation reports across recruiter's jobs",
)
def list_recruiter_pipeline_reports(
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> list[PipelineRecruiterResponse]:
    return pipeline_service.list_recruiter_pipelines(db, viewer)


@router.get(
    "/recruiter/applications/{application_id}",
    response_model=PipelineRecruiterResponse | None,
    summary="Get full recruiter/admin pipeline report including Q&A, expected solutions, and marks",
)
def get_recruiter_pipeline(
    application_id: UUID,
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> PipelineRecruiterResponse | None:
    return pipeline_service.get_recruiter_pipeline(db, viewer, application_id)


@router.post(
    "/recruiter/applications/{application_id}/decision",
    response_model=PipelineRecruiterResponse,
    status_code=status.HTTP_200_OK,
    summary="Select or reject candidate with automatic AI HR message and 24-hour offer letter",
)
def decide_candidate(
    application_id: UUID,
    payload: PipelineRecruiterDecisionRequest,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PipelineRecruiterResponse:
    return pipeline_service.decide_candidate_with_hr_message(
        db, recruiter, application_id, payload, settings
    )
