"""AI interview session endpoints for recruiters, candidates, and admin read-only review."""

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
from app.models.enums import InterviewStatus, UserRole
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.interview import (
    InterviewAnswerSubmitRequest,
    InterviewCandidateResponse,
    InterviewCreateRequest,
    InterviewRecruiterNotesRequest,
    InterviewRecruiterResponse,
)
from app.services import interview_service

router = APIRouter(prefix="/interviews", tags=["AI Interviews"])


# --- Recruiter / Admin Endpoints ---
@router.post(
    "",
    response_model=InterviewRecruiterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Assign an AI interview and generate tailored questions via configured LLM",
)
def create_interview(
    payload: InterviewCreateRequest,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> InterviewRecruiterResponse:
    return interview_service.create_interview_session(db, recruiter, payload, settings)


@router.get(
    "/manage",
    response_model=PaginatedResponse[InterviewRecruiterResponse],
    summary="List paginated AI interview sessions (owning approved recruiter or admin RO)",
)
def list_recruiter_interviews(
    job_id: UUID | None = Query(default=None),
    application_id: UUID | None = Query(default=None),
    status_filter: InterviewStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> PaginatedResponse[InterviewRecruiterResponse]:
    items, total = interview_service.list_recruiter_interviews(
        db,
        viewer,
        job_id=job_id,
        application_id=application_id,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/manage/{session_id}",
    response_model=InterviewRecruiterResponse,
    summary="Get full AI interview details and rubric evaluation",
)
def get_recruiter_interview(
    session_id: UUID,
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> InterviewRecruiterResponse:
    return interview_service.get_recruiter_interview(db, viewer, session_id)


@router.patch(
    "/manage/{session_id}/notes",
    response_model=InterviewRecruiterResponse,
    summary="Save private recruiter notes on an interview session",
)
def update_interview_notes(
    session_id: UUID,
    payload: InterviewRecruiterNotesRequest,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> InterviewRecruiterResponse:
    return interview_service.update_recruiter_notes(db, recruiter, session_id, payload)


# --- Candidate Endpoints ---
@router.get(
    "/my-sessions",
    response_model=PaginatedResponse[InterviewCandidateResponse],
    summary="List paginated AI interview sessions assigned to the candidate",
)
def list_my_interviews(
    status_filter: InterviewStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> PaginatedResponse[InterviewCandidateResponse]:
    items, total = interview_service.list_candidate_interviews(
        db,
        candidate,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/my-sessions/{session_id}",
    response_model=InterviewCandidateResponse,
    summary="View candidate-safe AI interview session details",
)
def get_my_interview(
    session_id: UUID,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> InterviewCandidateResponse:
    return interview_service.get_candidate_interview(db, candidate, session_id)


@router.post(
    "/my-sessions/{session_id}/start",
    response_model=InterviewCandidateResponse,
    summary="Start an assigned AI interview session",
)
def start_my_interview(
    session_id: UUID,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> InterviewCandidateResponse:
    return interview_service.start_candidate_interview(db, candidate, session_id)


@router.post(
    "/my-sessions/{session_id}/answers",
    response_model=InterviewCandidateResponse,
    summary="Save an answer for an interview question",
)
def submit_my_interview_answer(
    session_id: UUID,
    payload: InterviewAnswerSubmitRequest,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> InterviewCandidateResponse:
    return interview_service.submit_candidate_answer(db, candidate, session_id, payload)


@router.post(
    "/my-sessions/{session_id}/complete",
    response_model=InterviewCandidateResponse,
    summary="Complete the AI interview and run LLM evaluation",
)
def complete_my_interview(
    session_id: UUID,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> InterviewCandidateResponse:
    return interview_service.complete_candidate_interview(db, candidate, session_id, settings)
