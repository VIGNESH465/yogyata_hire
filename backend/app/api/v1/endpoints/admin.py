"""Administrator endpoints for approving and rejecting recruiter accounts."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_admin
from app.core.config import Settings, get_settings
from app.database.connection import get_db
from app.models.enums import RecruiterApprovalStatus
from app.models.user import User
from app.schemas.admin import (
    PendingRecruiterResponse,
    RecruiterDecisionResponse,
    RecruiterReviewRequest,
)
from app.services.admin_service import (
    list_pending_recruiters,
    review_recruiter_account,
)
from app.services.exceptions import ConflictError, NotFoundError

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get(
    "/recruiters/pending",
    response_model=list[PendingRecruiterResponse],
    status_code=status.HTTP_200_OK,
    summary="List pending recruiter registrations",
)
def get_pending_recruiters(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[PendingRecruiterResponse]:
    """Return recruiter accounts awaiting administrator approval."""
    return list_pending_recruiters(db)


@router.patch(
    "/recruiters/{user_id}/approve",
    response_model=RecruiterDecisionResponse,
    status_code=status.HTTP_200_OK,
    summary="Approve a recruiter account",
)
def approve_recruiter(
    user_id: UUID,
    payload: RecruiterReviewRequest | None = Body(default=None),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> RecruiterDecisionResponse:
    """Approve a recruiter account so it gains recruiter privileges."""
    try:
        return review_recruiter_account(
            db=db,
            recruiter_user_id=user_id,
            admin_user=admin_user,
            decision=RecruiterApprovalStatus.APPROVED,
            review_note=payload.review_note if payload else None,
            settings=settings,
        )
    except NotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=exc.message,
        ) from exc
    except ConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=exc.message,
        ) from exc


@router.patch(
    "/recruiters/{user_id}/reject",
    response_model=RecruiterDecisionResponse,
    status_code=status.HTTP_200_OK,
    summary="Reject a recruiter account",
)
def reject_recruiter(
    user_id: UUID,
    payload: RecruiterReviewRequest | None = Body(default=None),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> RecruiterDecisionResponse:
    """Reject a recruiter account and revoke any active refresh tokens."""
    try:
        return review_recruiter_account(
            db=db,
            recruiter_user_id=user_id,
            admin_user=admin_user,
            decision=RecruiterApprovalStatus.REJECTED,
            review_note=payload.review_note if payload else None,
            settings=settings,
        )
    except NotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=exc.message,
        ) from exc
    except ConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=exc.message,
        ) from exc
