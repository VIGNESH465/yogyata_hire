"""Phase 4 service logic for creating, searching, filtering, and managing jobs."""

from __future__ import annotations

from typing import Literal
from uuid import UUID

from sqlalchemy import String, cast, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.enums import EmploymentType, JobStatus, UserRole
from app.models.job import Job
from app.models.user import User
from app.schemas.job import JobCreate, JobResponse, JobUpdate
from app.services.exceptions import (
    AuthorizationError,
    ConflictError,
    NotFoundError,
    ValidationError,
)
from app.utils.datetime_utils import utc_now
from app.utils.pagination import paginate_query

JobSortField = Literal["created_at", "published_at", "salary_min", "salary_max", "title"]
SortOrder = Literal["asc", "desc"]


def to_job_response(job: Job) -> JobResponse:
    profile = job.recruiter_profile
    return JobResponse(
        id=job.id,
        recruiter_user_id=job.recruiter_user_id,
        recruiter_profile_id=job.recruiter_profile_id,
        company_name=profile.company_name if profile else None,
        company_location=profile.company_location if profile else None,
        company_industry=profile.industry if profile else None,
        title=job.title,
        description=job.description,
        responsibilities=job.responsibilities,
        requirements=job.requirements,
        location=job.location,
        is_remote=job.is_remote,
        employment_type=job.employment_type,
        experience_min_years=job.experience_min_years,
        experience_max_years=job.experience_max_years,
        salary_min=float(job.salary_min) if job.salary_min is not None else None,
        salary_max=float(job.salary_max) if job.salary_max is not None else None,
        salary_currency=job.salary_currency,
        required_skills=list(job.required_skills or []),
        preferred_skills=list(job.preferred_skills or []),
        education_requirement=job.education_requirement,
        openings_count=job.openings_count,
        application_deadline=job.application_deadline,
        status=job.status,
        published_at=job.published_at,
        closed_at=job.closed_at,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


def get_job_owned_by_recruiter(db: Session, job_id: UUID, recruiter: User) -> Job:
    job = db.execute(
        select(Job).options(selectinload(Job.recruiter_profile)).where(Job.id == job_id)
    ).scalar_one_or_none()
    if job is None:
        raise NotFoundError("Job posting not found.")
    if job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not own this job posting.")
    return job


def create_job(db: Session, recruiter: User, payload: JobCreate) -> JobResponse:
    if recruiter.recruiter_profile is None:
        raise AuthorizationError("Recruiter profile is missing.")

    now = utc_now()
    status = JobStatus.PUBLISHED if payload.publish_immediately else JobStatus.DRAFT
    data = payload.model_dump(exclude={"publish_immediately"})
    job = Job(
        recruiter_user_id=recruiter.id,
        recruiter_profile_id=recruiter.recruiter_profile.id,
        status=status,
        published_at=now if status == JobStatus.PUBLISHED else None,
        **data,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    loaded = db.execute(
        select(Job).options(selectinload(Job.recruiter_profile)).where(Job.id == job.id)
    ).scalar_one()
    return to_job_response(loaded)


def update_job(
    db: Session,
    recruiter: User,
    job_id: UUID,
    payload: JobUpdate,
) -> JobResponse:
    job = get_job_owned_by_recruiter(db, job_id, recruiter)
    if job.status == JobStatus.ARCHIVED:
        raise ConflictError("Archived job postings cannot be modified.")

    updates = payload.model_dump(exclude_unset=True)
    non_nullable_fields = (
        "title",
        "description",
        "location",
        "is_remote",
        "employment_type",
        "openings_count",
        "salary_currency",
        "required_skills",
        "preferred_skills",
    )
    for field in non_nullable_fields:
        if field in updates and updates[field] is None:
            raise ValidationError(f"'{field}' cannot be null.")

    if "salary_currency" in updates:
        updates["salary_currency"] = updates["salary_currency"].upper()

    for key, value in updates.items():
        setattr(job, key, value)

    if (
        job.experience_min_years is not None
        and job.experience_max_years is not None
        and job.experience_max_years < job.experience_min_years
    ):
        raise ValidationError("experience_max_years cannot be less than experience_min_years.")
    if job.salary_min is not None and job.salary_max is not None and job.salary_max < job.salary_min:
        raise ValidationError("salary_max cannot be less than salary_min.")

    db.commit()
    db.refresh(job)
    return to_job_response(job)


def publish_job(db: Session, recruiter: User, job_id: UUID) -> JobResponse:
    job = get_job_owned_by_recruiter(db, job_id, recruiter)
    if job.status == JobStatus.PUBLISHED:
        raise ConflictError("Job is already published.")
    if job.status == JobStatus.ARCHIVED:
        raise ConflictError("Archived job cannot be published.")
    job.status = JobStatus.PUBLISHED
    job.published_at = job.published_at or utc_now()
    job.closed_at = None
    db.commit()
    db.refresh(job)
    return to_job_response(job)


def close_job(db: Session, recruiter: User, job_id: UUID) -> JobResponse:
    job = get_job_owned_by_recruiter(db, job_id, recruiter)
    if job.status == JobStatus.CLOSED:
        raise ConflictError("Job is already closed.")
    if job.status == JobStatus.ARCHIVED:
        raise ConflictError("Archived job cannot be closed.")
    if job.status == JobStatus.DRAFT:
        raise ConflictError("Draft job must be published before it can be closed.")
    job.status = JobStatus.CLOSED
    job.closed_at = utc_now()
    db.commit()
    db.refresh(job)
    return to_job_response(job)


def archive_job(db: Session, recruiter: User, job_id: UUID) -> JobResponse:
    job = get_job_owned_by_recruiter(db, job_id, recruiter)
    if job.status == JobStatus.ARCHIVED:
        raise ConflictError("Job is already archived.")
    job.status = JobStatus.ARCHIVED
    job.closed_at = job.closed_at or utc_now()
    db.commit()
    db.refresh(job)
    return to_job_response(job)


def delete_job(db: Session, recruiter: User, job_id: UUID) -> None:
    job = get_job_owned_by_recruiter(db, job_id, recruiter)
    db.delete(job)
    db.commit()


def get_job_details(db: Session, job_id: UUID, viewer: User | None) -> JobResponse:
    job = db.execute(
        select(Job).options(selectinload(Job.recruiter_profile)).where(Job.id == job_id)
    ).scalar_one_or_none()
    if job is None:
        raise NotFoundError("Job posting not found.")

    if job.status != JobStatus.PUBLISHED:
        if viewer is None:
            raise NotFoundError("Job posting not found.")
        if viewer.role != UserRole.ADMIN and job.recruiter_user_id != viewer.id:
            raise NotFoundError("Job posting not found.")

    return to_job_response(job)


def list_public_jobs(
    db: Session,
    *,
    search: str | None = None,
    location: str | None = None,
    is_remote: bool | None = None,
    skill: str | None = None,
    employment_type: EmploymentType | None = None,
    experience_min: float | None = None,
    experience_max: float | None = None,
    salary_min: float | None = None,
    salary_max: float | None = None,
    sort_by: JobSortField = "published_at",
    sort_order: SortOrder = "desc",
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[JobResponse], int]:
    if (
        experience_min is not None
        and experience_max is not None
        and experience_max < experience_min
    ):
        raise ValidationError("experience_max cannot be less than experience_min.")
    if salary_min is not None and salary_max is not None and salary_max < salary_min:
        raise ValidationError("salary_max cannot be less than salary_min.")

    stmt = (
        select(Job)
        .options(selectinload(Job.recruiter_profile))
        .where(Job.status == JobStatus.PUBLISHED)
    )

    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Job.title.ilike(term),
                Job.description.ilike(term),
                Job.requirements.ilike(term),
            )
        )
    if location and location.strip():
        stmt = stmt.where(Job.location.ilike(f"%{location.strip()}%"))
    if is_remote is not None:
        stmt = stmt.where(Job.is_remote == is_remote)
    if skill and skill.strip():
        skill_term = f"%{skill.strip()}%"
        stmt = stmt.where(
            or_(
                cast(Job.required_skills, String).ilike(skill_term),
                cast(Job.preferred_skills, String).ilike(skill_term),
            )
        )
    if employment_type is not None:
        stmt = stmt.where(Job.employment_type == employment_type)
    if experience_min is not None:
        stmt = stmt.where(
            or_(Job.experience_max_years.is_(None), Job.experience_max_years >= experience_min)
        )
    if experience_max is not None:
        stmt = stmt.where(
            or_(Job.experience_min_years.is_(None), Job.experience_min_years <= experience_max)
        )
    if salary_min is not None:
        stmt = stmt.where(Job.salary_max >= salary_min)
    if salary_max is not None:
        stmt = stmt.where(Job.salary_min <= salary_max)

    sort_map = {
        "created_at": Job.created_at,
        "published_at": Job.published_at,
        "salary_min": Job.salary_min,
        "salary_max": Job.salary_max,
        "title": Job.title,
    }
    column = sort_map.get(sort_by, Job.published_at)
    order_clause = column.asc() if sort_order == "asc" else column.desc()
    stmt = stmt.order_by(order_clause, Job.created_at.desc())

    rows, total = paginate_query(db, stmt, page=page, page_size=page_size)
    return [to_job_response(job) for job in rows], total


def list_recruiter_jobs(
    db: Session,
    recruiter: User,
    *,
    status_filter: JobStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[JobResponse], int]:
    stmt = (
        select(Job)
        .options(selectinload(Job.recruiter_profile))
        .where(Job.recruiter_user_id == recruiter.id)
    )
    if status_filter is not None:
        stmt = stmt.where(Job.status == status_filter)
    stmt = stmt.order_by(Job.created_at.desc())
    rows, total = paginate_query(db, stmt, page=page, page_size=page_size)
    return [to_job_response(job) for job in rows], total
