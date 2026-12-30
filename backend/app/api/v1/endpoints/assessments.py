"""Phase 7 assessment management endpoints."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_approved_recruiter, require_candidate
from app.core.config import Settings, get_settings
from app.database.connection import get_db
from app.models.enums import AssessmentAssignmentStatus
from app.models.user import User
from app.schemas.assessment import (
    AssessmentAutoGenerateRequest,
    AssessmentAutoGenerateResponse,
    AssessmentCreate,
    AssessmentRecruiterResponse,
    AssessmentUpdate,
    AssignAssessmentRequest,
    AssignmentCandidateResponse,
    AssignmentRecruiterResponse,
    ManualGradeRequest,
    QuestionCreate,
    QuestionRecruiterResponse,
    QuestionUpdate,
    SubmitAssessmentRequest,
)
from app.schemas.common import MessageResponse, PaginatedResponse
from app.services import assessment_service

router = APIRouter(prefix="/assessments", tags=["Assessments"])


# --- Recruiter Endpoints ---
@router.post(
    "/auto-generate",
    response_model=AssessmentAutoGenerateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Auto-generate an assessment and questions from a job title using AI",
)
def auto_generate_assessment(
    payload: AssessmentAutoGenerateRequest,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AssessmentAutoGenerateResponse:
    assessment, provider, model_name, assigned_count = (
        assessment_service.auto_generate_assessment_for_job(db, recruiter, payload, settings)
    )
    return AssessmentAutoGenerateResponse(
        assessment=assessment,
        provider=provider,
        model_name=model_name,
        assigned_count=assigned_count,
    )


@router.post(
    "",
    response_model=AssessmentRecruiterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an assessment linked to an owned job",
)
def create_assessment(
    payload: AssessmentCreate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> AssessmentRecruiterResponse:
    return assessment_service.create_assessment(db, recruiter, payload)


@router.get(
    "/manage",
    response_model=PaginatedResponse[AssessmentRecruiterResponse],
    summary="List paginated assessments owned by the recruiter",
)
def list_recruiter_assessments(
    job_id: UUID | None = Query(default=None),
    is_published: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AssessmentRecruiterResponse]:
    items, total = assessment_service.list_recruiter_assessments(
        db,
        recruiter,
        job_id=job_id,
        is_published=is_published,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/manage/{assessment_id}",
    response_model=AssessmentRecruiterResponse,
    summary="Get assessment details including answer keys (owner recruiter only)",
)
def get_assessment_for_recruiter(
    assessment_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> AssessmentRecruiterResponse:
    return assessment_service.get_recruiter_assessment(db, recruiter, assessment_id)


@router.patch(
    "/manage/{assessment_id}",
    response_model=AssessmentRecruiterResponse,
    summary="Update an owned assessment",
)
def update_assessment(
    assessment_id: UUID,
    payload: AssessmentUpdate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> AssessmentRecruiterResponse:
    return assessment_service.update_assessment(db, recruiter, assessment_id, payload)


@router.delete(
    "/manage/{assessment_id}",
    response_model=MessageResponse,
    summary="Delete an unassigned owned assessment",
)
def delete_assessment(
    assessment_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> MessageResponse:
    assessment_service.delete_assessment(db, recruiter, assessment_id)
    return MessageResponse(message="Assessment deleted.")


@router.post(
    "/manage/{assessment_id}/questions",
    response_model=QuestionRecruiterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a question to an unassigned owned assessment",
)
def add_question(
    assessment_id: UUID,
    payload: QuestionCreate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> QuestionRecruiterResponse:
    return assessment_service.add_question(db, recruiter, assessment_id, payload)


@router.patch(
    "/manage/{assessment_id}/questions/{question_id}",
    response_model=QuestionRecruiterResponse,
    summary="Edit a question on an unassigned owned assessment",
)
def update_question(
    assessment_id: UUID,
    question_id: UUID,
    payload: QuestionUpdate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> QuestionRecruiterResponse:
    return assessment_service.update_question(db, recruiter, assessment_id, question_id, payload)


@router.delete(
    "/manage/{assessment_id}/questions/{question_id}",
    response_model=MessageResponse,
    summary="Delete a question from an unassigned owned assessment",
)
def delete_question(
    assessment_id: UUID,
    question_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> MessageResponse:
    assessment_service.delete_question(db, recruiter, assessment_id, question_id)
    return MessageResponse(message="Question deleted.")


@router.post(
    "/manage/{assessment_id}/assign",
    response_model=AssignmentRecruiterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Assign a published assessment to an eligible candidate application",
)
def assign_assessment(
    assessment_id: UUID,
    payload: AssignAssessmentRequest,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> AssignmentRecruiterResponse:
    return assessment_service.assign_assessment(db, recruiter, assessment_id, payload)


@router.get(
    "/manage/{assessment_id}/results",
    response_model=PaginatedResponse[AssignmentRecruiterResponse],
    summary="View paginated candidate results for an owned assessment",
)
def get_assessment_results(
    assessment_id: UUID,
    status_filter: AssessmentAssignmentStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AssignmentRecruiterResponse]:
    items, total = assessment_service.list_assessment_results(
        db,
        recruiter,
        assessment_id,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/assignments/{assignment_id}",
    response_model=AssignmentRecruiterResponse,
    summary="Get a single candidate assignment detail (owning approved recruiter only)",
)
def get_assignment_detail_for_recruiter(
    assignment_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> AssignmentRecruiterResponse:
    return assessment_service.get_recruiter_assignment_detail(db, recruiter, assignment_id)


@router.patch(
    "/assignments/{assignment_id}/grade",
    response_model=AssignmentRecruiterResponse,
    summary="Manually grade short_answer questions in a submitted assignment",
)
def grade_assignment(
    assignment_id: UUID,
    payload: ManualGradeRequest,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> AssignmentRecruiterResponse:
    return assessment_service.grade_assignment_manually(db, recruiter, assignment_id, payload)


# --- Candidate Endpoints ---
@router.get(
    "/my-assignments",
    response_model=PaginatedResponse[AssignmentCandidateResponse],
    summary="List paginated assessments assigned to the current candidate (no answer keys)",
)
def list_my_assignments(
    status_filter: AssessmentAssignmentStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AssignmentCandidateResponse]:
    items, total = assessment_service.list_candidate_assignments(
        db,
        candidate,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/my-assignments/{assignment_id}",
    response_model=AssignmentCandidateResponse,
    summary="View an assigned assessment (answer keys withheld)",
)
def get_my_assignment(
    assignment_id: UUID,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> AssignmentCandidateResponse:
    return assessment_service.get_candidate_assignment(db, candidate, assignment_id)


@router.post(
    "/my-assignments/{assignment_id}/start",
    response_model=AssignmentCandidateResponse,
    summary="Start an assigned assessment attempt (sets started_at for timer enforcement)",
)
def start_my_assignment(
    assignment_id: UUID,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> AssignmentCandidateResponse:
    return assessment_service.start_assignment(db, candidate, assignment_id)


@router.post(
    "/my-assignments/{assignment_id}/submit",
    response_model=AssignmentCandidateResponse,
    summary="Submit answers for an assigned assessment (immutable after submit)",
)
def submit_my_assignment(
    assignment_id: UUID,
    payload: SubmitAssessmentRequest,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> AssignmentCandidateResponse:
    return assessment_service.submit_assessment(db, candidate, assignment_id, payload)
