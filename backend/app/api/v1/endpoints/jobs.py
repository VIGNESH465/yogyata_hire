"""Phase 4 job posting management endpoints."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_approved_recruiter
from app.core.config import Settings, get_settings
from app.core.security import decode_token
from app.database.connection import get_db
from app.models.enums import EmploymentType, JobStatus
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.job import JobCreate, JobResponse, JobUpdate
from app.services import job_service
from app.services.auth_service import assert_user_can_authenticate, get_user_with_profiles
from app.services.exceptions import AuthorizationError

router = APIRouter(prefix="/jobs", tags=["Jobs"])
_optional_bearer = HTTPBearer(auto_error=False)


def _get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_optional_bearer),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> User | None:
    if credentials is None or credentials.scheme.lower() != "bearer":
        return None
    try:
        claims = decode_token(credentials.credentials, expected_type="access", settings=settings)
        user_id = UUID(str(claims["sub"]))
    except (InvalidTokenError, KeyError, ValueError):
        return None
    user = get_user_with_profiles(db, user_id)
    if user is None:
        return None
    try:
        assert_user_can_authenticate(user)
    except AuthorizationError:
        return None
    return user


@router.get("", response_model=PaginatedResponse[JobResponse], summary="List and search published jobs")
def list_jobs(
    search: str | None = Query(default=None, max_length=200),
    location: str | None = Query(default=None, max_length=150),
    is_remote: bool | None = Query(default=None),
    skill: str | None = Query(default=None, max_length=100),
    employment_type: EmploymentType | None = Query(default=None),
    experience_min: float | None = Query(default=None, ge=0.0),
    experience_max: float | None = Query(default=None, ge=0.0),
    salary_min: float | None = Query(default=None, ge=0.0),
    salary_max: float | None = Query(default=None, ge=0.0),
    sort_by: job_service.JobSortField = Query(default="published_at"),
    sort_order: job_service.SortOrder = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> PaginatedResponse[JobResponse]:
    items, total = job_service.list_public_jobs(
        db,
        search=search,
        location=location,
        is_remote=is_remote,
        skill=skill,
        employment_type=employment_type,
        experience_min=experience_min,
        experience_max=experience_max,
        salary_min=salary_min,
        salary_max=salary_max,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/mine",
    response_model=PaginatedResponse[JobResponse],
    summary="List jobs owned by the authenticated approved recruiter",
)
def list_my_jobs(
    status_filter: JobStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> PaginatedResponse[JobResponse]:
    items, total = job_service.list_recruiter_jobs(
        db,
        recruiter,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.post(
    "",
    response_model=JobResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a job posting (approved recruiters only)",
)
def create_job(
    payload: JobCreate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> JobResponse:
    return job_service.create_job(db, recruiter, payload)


@router.get("/{job_id}", response_model=JobResponse, summary="Get job details")
def get_job(
    job_id: UUID,
    viewer: User | None = Depends(_get_optional_user),
    db: Session = Depends(get_db),
) -> JobResponse:
    return job_service.get_job_details(db, job_id, viewer)


@router.patch("/{job_id}", response_model=JobResponse, summary="Update an owned job posting")
def update_job(
    job_id: UUID,
    payload: JobUpdate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> JobResponse:
    return job_service.update_job(db, recruiter, job_id, payload)


@router.post("/{job_id}/publish", response_model=JobResponse, summary="Publish a job posting")
def publish_job(
    job_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> JobResponse:
    return job_service.publish_job(db, recruiter, job_id)


@router.post("/{job_id}/close", response_model=JobResponse, summary="Close a job posting")
def close_job(
    job_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> JobResponse:
    return job_service.close_job(db, recruiter, job_id)


@router.post("/{job_id}/archive", response_model=JobResponse, summary="Archive a job posting")
def archive_job(
    job_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> JobResponse:
    return job_service.archive_job(db, recruiter, job_id)


@router.delete("/{job_id}", response_model=MessageResponse, summary="Delete an owned job posting")
def delete_job(
    job_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> MessageResponse:
    job_service.delete_job(db, recruiter, job_id)
    return MessageResponse(message="Job posting deleted.")
