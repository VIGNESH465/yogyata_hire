"""Phase 11 onboarding management endpoints."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import (
    get_current_user,
    require_approved_recruiter,
    require_candidate,
    require_roles,
)
from app.database.connection import get_db
from app.models.enums import OnboardingStatus, UserRole
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.onboarding import (
    OnboardingRecordResponse,
    OnboardingTaskCandidateUpdate,
    OnboardingTaskCreate,
    OnboardingTaskRecruiterUpdate,
    OnboardingTaskResponse,
)
from app.services import onboarding_service

router = APIRouter(prefix="/onboarding", tags=["Onboarding"])


@router.post(
    "/offers/{offer_id}",
    response_model=OnboardingRecordResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an onboarding record for an accepted offer (if not already auto-created)",
)
def create_onboarding(
    offer_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> OnboardingRecordResponse:
    return onboarding_service.create_onboarding_for_offer(db, recruiter, offer_id)


@router.get(
    "/manage",
    response_model=PaginatedResponse[OnboardingRecordResponse],
    summary="List paginated onboarding records (owner approved recruiter or admin read-only)",
)
def list_recruiter_onboardings(
    status_filter: OnboardingStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> PaginatedResponse[OnboardingRecordResponse]:
    items, total = onboarding_service.list_recruiter_onboardings(
        db,
        viewer,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/me",
    response_model=PaginatedResponse[OnboardingRecordResponse],
    summary="List paginated onboarding records for the authenticated candidate",
)
def list_my_onboardings(
    status_filter: OnboardingStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> PaginatedResponse[OnboardingRecordResponse]:
    items, total = onboarding_service.list_candidate_onboardings(
        db,
        candidate,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/{onboarding_id}",
    response_model=OnboardingRecordResponse,
    summary="Get onboarding record details and task progress (owner recruiter, candidate, or admin RO)",
)
def get_onboarding(
    onboarding_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OnboardingRecordResponse:
    return onboarding_service.get_onboarding_details(db, current_user, onboarding_id)


@router.post(
    "/{onboarding_id}/tasks",
    response_model=OnboardingTaskResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add an onboarding task to a record (owner approved recruiter only)",
)
def add_onboarding_task(
    onboarding_id: UUID,
    payload: OnboardingTaskCreate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> OnboardingTaskResponse:
    return onboarding_service.add_task(db, recruiter, onboarding_id, payload)


@router.patch(
    "/{onboarding_id}/tasks/{task_id}",
    response_model=OnboardingTaskResponse,
    summary="Update an onboarding task (owner approved recruiter only)",
)
def recruiter_update_onboarding_task(
    onboarding_id: UUID,
    task_id: UUID,
    payload: OnboardingTaskRecruiterUpdate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> OnboardingTaskResponse:
    return onboarding_service.recruiter_update_task(db, recruiter, onboarding_id, task_id, payload)


@router.delete(
    "/{onboarding_id}/tasks/{task_id}",
    response_model=MessageResponse,
    summary="Delete an onboarding task (owner approved recruiter only)",
)
def delete_onboarding_task(
    onboarding_id: UUID,
    task_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> MessageResponse:
    onboarding_service.delete_task(db, recruiter, onboarding_id, task_id)
    return MessageResponse(message="Onboarding task deleted.")


@router.patch(
    "/{onboarding_id}/tasks/{task_id}/status",
    response_model=OnboardingTaskResponse,
    summary="Update onboarding task status/notes (owner candidate only)",
)
def candidate_update_onboarding_task(
    onboarding_id: UUID,
    task_id: UUID,
    payload: OnboardingTaskCandidateUpdate,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> OnboardingTaskResponse:
    return onboarding_service.candidate_update_task(db, candidate, onboarding_id, task_id, payload)
