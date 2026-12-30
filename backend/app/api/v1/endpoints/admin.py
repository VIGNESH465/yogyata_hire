"""Administrator endpoints for approving and rejecting recruiter accounts."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_admin
from app.core.config import Settings, get_settings
from app.database.connection import get_db
from app.models.enums import AccountStatus, RecruiterApprovalStatus, UserRole
from app.models.user import User
from app.schemas.admin import (
    AccountStatusUpdateRequest,
    AdminSummaryResponse,
    AdminUserResponse,
    PendingRecruiterResponse,
    RecruiterDecisionResponse,
    RecruiterReviewRequest,
)
from app.schemas.common import PaginatedResponse
from app.services.admin_service import (
    get_admin_summary,
    list_pending_recruiters,
    list_recruiters,
    list_users,
    review_recruiter_account,
    update_user_account_status,
)
from app.services.exceptions import AuthorizationError, ConflictError, NotFoundError

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get(
    "/summary",
    response_model=AdminSummaryResponse,
    status_code=status.HTTP_200_OK,
    summary="Get real platform counts for the Admin dashboard",
)
def read_admin_summary(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminSummaryResponse:
    return get_admin_summary(db)


@router.get(
    "/recruiters",
    response_model=PaginatedResponse[PendingRecruiterResponse],
    status_code=status.HTTP_200_OK,
    summary="List paginated recruiter accounts across all approval statuses",
)
def get_all_recruiters(
    approval_status: RecruiterApprovalStatus | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PaginatedResponse[PendingRecruiterResponse]:
    items, total = list_recruiters(
        db,
        approval_status=approval_status,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/users",
    response_model=PaginatedResponse[AdminUserResponse],
    status_code=status.HTTP_200_OK,
    summary="List paginated platform users with optional filters",
)
def get_all_users(
    role: UserRole | None = Query(default=None),
    account_status: AccountStatus | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AdminUserResponse]:
    items, total = list_users(
        db,
        role=role,
        account_status=account_status,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.patch(
    "/users/{user_id}/status",
    response_model=AdminUserResponse,
    status_code=status.HTTP_200_OK,
    summary="Update account status (active/inactive/suspended) for a non-admin user",
)
def patch_user_status(
    user_id: UUID,
    payload: AccountStatusUpdateRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminUserResponse:
    try:
        return update_user_account_status(
            db,
            target_user_id=user_id,
            new_status=payload.account_status,
            admin_user=admin_user,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.message) from exc
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=exc.message) from exc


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
