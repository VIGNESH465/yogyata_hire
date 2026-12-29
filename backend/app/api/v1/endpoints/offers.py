"""Phase 10 employment offer management endpoints."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Body, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import (
    get_current_user,
    require_approved_recruiter,
    require_candidate,
    require_roles,
)
from app.core.config import Settings, get_settings
from app.database.connection import get_db
from app.models.enums import OfferStatus, UserRole
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.offer import (
    OfferCandidateDecisionRequest,
    OfferCreate,
    OfferResponse,
    OfferUpdate,
)
from app.services import offer_service

router = APIRouter(prefix="/offers", tags=["Offers"])


@router.post(
    "",
    response_model=OfferResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an offer for a SELECTED application (draft or immediately sent)",
)
def create_offer(
    payload: OfferCreate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> OfferResponse:
    return offer_service.create_offer(db, recruiter, payload, settings=settings)


@router.get(
    "/manage",
    response_model=PaginatedResponse[OfferResponse],
    summary="List paginated offers (owner approved recruiter or admin read-only)",
)
def list_recruiter_offers(
    status_filter: OfferStatus | None = Query(default=None, alias="status"),
    job_id: UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> PaginatedResponse[OfferResponse]:
    items, total = offer_service.list_recruiter_offers(
        db,
        viewer,
        status_filter=status_filter,
        job_id=job_id,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/me",
    response_model=PaginatedResponse[OfferResponse],
    summary="List paginated offers sent to the authenticated candidate (drafts excluded)",
)
def list_my_offers(
    status_filter: OfferStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> PaginatedResponse[OfferResponse]:
    items, total = offer_service.list_candidate_offers(
        db,
        candidate,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/{offer_id}",
    response_model=OfferResponse,
    summary="Get offer details and history (owner recruiter, candidate non-draft, or admin RO)",
)
def get_offer(
    offer_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OfferResponse:
    return offer_service.get_offer_details(db, current_user, offer_id)


@router.patch(
    "/{offer_id}",
    response_model=OfferResponse,
    summary="Modify a draft offer (owner approved recruiter only)",
)
def update_offer(
    offer_id: UUID,
    payload: OfferUpdate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> OfferResponse:
    return offer_service.update_offer(db, recruiter, offer_id, payload)


@router.post(
    "/{offer_id}/send",
    response_model=OfferResponse,
    summary="Send a draft offer to the candidate (owner approved recruiter only)",
)
def send_offer(
    offer_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> OfferResponse:
    return offer_service.send_offer(db, recruiter, offer_id, settings=settings)


@router.post(
    "/{offer_id}/withdraw",
    response_model=OfferResponse,
    summary="Withdraw a draft or active sent offer (owner approved recruiter only)",
)
def withdraw_offer(
    offer_id: UUID,
    payload: OfferCandidateDecisionRequest | None = Body(default=None),
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> OfferResponse:
    return offer_service.withdraw_offer(
        db,
        recruiter,
        offer_id,
        note=payload.note if payload else None,
        settings=settings,
    )


@router.post(
    "/{offer_id}/accept",
    response_model=OfferResponse,
    summary="Accept a sent offer (candidate only; creates onboarding record)",
)
def accept_offer(
    offer_id: UUID,
    payload: OfferCandidateDecisionRequest | None = Body(default=None),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> OfferResponse:
    return offer_service.respond_to_offer(
        db,
        candidate,
        offer_id,
        accept=True,
        note=payload.note if payload else None,
        settings=settings,
    )


@router.post(
    "/{offer_id}/decline",
    response_model=OfferResponse,
    summary="Decline a sent offer (candidate only)",
)
def decline_offer(
    offer_id: UUID,
    payload: OfferCandidateDecisionRequest | None = Body(default=None),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> OfferResponse:
    return offer_service.respond_to_offer(
        db,
        candidate,
        offer_id,
        accept=False,
        note=payload.note if payload else None,
        settings=settings,
    )
