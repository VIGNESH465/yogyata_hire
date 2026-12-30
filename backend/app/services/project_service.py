"""Phase 8 service logic for project assignments, safe submissions, and AI/manual evaluation."""

from __future__ import annotations

from dataclasses import asdict
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings
from app.models.application import JobApplication
from app.models.enums import (
    AIProcessingStatus,
    ApplicationStatus,
    NotificationEventType,
    ProjectAssignmentStatus,
    ProjectEvaluationSource,
    ProjectSubmissionStatus,
    RecruiterApprovalStatus,
    UserRole,
)
from app.models.job import Job
from app.models.project import (
    ProjectAssignment,
    ProjectCandidateAssignment,
    ProjectEvaluation,
    ProjectSubmission,
)
from app.models.user import User
from app.schemas.project import (
    AssignProjectRequest,
    ManualProjectEvaluationRequest,
    ProjectAssignmentCreate,
    ProjectAssignmentResponse,
    ProjectAssignmentUpdate,
    ProjectCandidateAssignmentResponse,
    ProjectEvaluationResponse,
    ProjectSubmissionResponse,
)
from app.services.ai.project_evaluator import evaluate_project_archive
from app.services.ai.providers import ensure_ai_provider_configured
from app.services.exceptions import (
    AuthorizationError,
    ConflictError,
    ExternalServiceError,
    FileValidationError,
    NotFoundError,
    ServiceUnavailableError,
    ValidationError,
)
from app.services.job_service import get_job_owned_by_recruiter
from app.services.notification_service import create_notification
from app.services.storage_service import (
    delete_stored_file,
    read_stored_bytes,
    sanitize_original_filename,
    save_bytes,
    validate_project_zip_file,
)
from app.utils.archive_safety import inspect_zip_bytes
from app.utils.datetime_utils import ensure_utc, utc_now
from app.utils.url_safety import validate_repository_url

_INELIGIBLE_APP_STATUSES: frozenset[ApplicationStatus] = frozenset(
    {
        ApplicationStatus.WITHDRAWN,
        ApplicationStatus.REJECTED,
        ApplicationStatus.SELECTED,
    }
)
_INELIGIBLE_EVALUATION_APP_STATUSES: frozenset[ApplicationStatus] = _INELIGIBLE_APP_STATUSES
_LOCKED_CONFIG_FIELDS: tuple[str, ...] = (
    "title",
    "description",
    "requirements",
    "evaluation_criteria",
    "deadline",
    "max_file_size_mb",
)


def _assert_approved_recruiter(user: User) -> None:
    if user.role != UserRole.RECRUITER:
        raise AuthorizationError("Recruiter access is required.")
    profile = user.recruiter_profile
    if profile is None or profile.approval_status != RecruiterApprovalStatus.APPROVED:
        raise AuthorizationError("Recruiter account must be approved by an administrator.")


def _get_owned_project(db: Session, project_id: UUID, recruiter: User) -> ProjectAssignment:
    _assert_approved_recruiter(recruiter)
    project = db.execute(
        select(ProjectAssignment)
        .options(selectinload(ProjectAssignment.job))
        .where(ProjectAssignment.id == project_id)
    ).scalar_one_or_none()
    if project is None:
        raise NotFoundError("Project assignment not found.")
    if project.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not own this project assignment.")
    return project


def _get_project_for_read(db: Session, project_id: UUID, requester: User) -> ProjectAssignment:
    project = db.execute(
        select(ProjectAssignment)
        .options(selectinload(ProjectAssignment.job))
        .where(ProjectAssignment.id == project_id)
    ).scalar_one_or_none()
    if project is None:
        raise NotFoundError("Project assignment not found.")
    if requester.role == UserRole.ADMIN:
        return project
    _assert_approved_recruiter(requester)
    if project.job.recruiter_user_id != requester.id:
        raise AuthorizationError("You do not own this project assignment.")
    return project


def _project_has_assignments(db: Session, project_id: UUID) -> bool:
    exists_id = db.execute(
        select(ProjectCandidateAssignment.id)
        .where(ProjectCandidateAssignment.project_id == project_id)
        .limit(1)
    ).scalar_one_or_none()
    return exists_id is not None


def _load_candidate_assignment(
    db: Session,
    ca_id: UUID,
    *,
    for_update: bool = False,
) -> ProjectCandidateAssignment:
    stmt = (
        select(ProjectCandidateAssignment)
        .options(
            selectinload(ProjectCandidateAssignment.project).selectinload(ProjectAssignment.job),
            selectinload(ProjectCandidateAssignment.application),
            selectinload(ProjectCandidateAssignment.candidate),
            selectinload(ProjectCandidateAssignment.submissions),
        )
        .execution_options(populate_existing=True)
        .where(ProjectCandidateAssignment.id == ca_id)
    )
    if for_update:
        stmt = stmt.with_for_update()
    ca = db.execute(stmt).scalar_one_or_none()
    if ca is None:
        raise NotFoundError("Assigned project not found.")
    return ca


def _to_candidate_assignment_response(
    ca: ProjectCandidateAssignment,
) -> ProjectCandidateAssignmentResponse:
    project = ca.project
    return ProjectCandidateAssignmentResponse(
        id=ca.id,
        project_id=project.id,
        project_title=project.title,
        project_description=project.description,
        project_requirements=project.requirements,
        project_is_published=project.is_published,
        evaluation_criteria=list(project.evaluation_criteria or []),
        max_file_size_mb=project.max_file_size_mb,
        application_id=ca.application_id,
        candidate_user_id=ca.candidate_user_id,
        candidate_name=ca.candidate.full_name if ca.candidate else None,
        deadline=ca.deadline,
        status=ca.status,
        submissions=[ProjectSubmissionResponse.model_validate(s) for s in ca.submissions],
        created_at=ca.created_at,
        updated_at=ca.updated_at,
    )


def _assert_evaluation_application_eligible(ca: ProjectCandidateAssignment) -> None:
    """Shared eligibility guard for both manual and AI project evaluations."""
    if ca.application is not None and ca.application.status in _INELIGIBLE_EVALUATION_APP_STATUSES:
        raise ConflictError(
            f"Cannot evaluate a submission for an application in '{ca.application.status.value}' status."
        )


def _validate_manual_criteria_against_project(
    payload: ManualProjectEvaluationRequest,
    criteria: list[dict],
) -> None:
    if not criteria:
        return
    if not payload.criteria_scores:
        raise ValidationError(
            "criteria_scores cannot be empty when the project has configured evaluation criteria."
        )
    defined_max: dict[str, float] = {}
    for item in criteria:
        name = str(item.get("criterion", "")).strip().lower()
        max_pts = item.get("max_points")
        if name and isinstance(max_pts, (int, float)) and max_pts > 0:
            defined_max[name] = float(max_pts)
    provided_names: set[str] = set()
    for cs in payload.criteria_scores:
        key = cs.criterion.strip().lower()
        provided_names.add(key)
        expected = defined_max.get(key)
        if expected is not None and (cs.max_points > expected or cs.score > expected):
            raise ValidationError(
                f"Score for criterion '{cs.criterion}' exceeds configured maximum ({expected})."
            )
    missing = set(defined_max) - provided_names
    if missing:
        missing_list = ", ".join(sorted(missing))
        raise ValidationError(
            f"Missing required evaluation criteria: {missing_list}."
        )


def _validate_candidate_submission_eligibility(
    db: Session,
    ca: ProjectCandidateAssignment,
    candidate: User,
) -> None:
    if ca.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have access to this project assignment.")
    if ca.application is not None and ca.application.status in _INELIGIBLE_APP_STATUSES:
        raise ConflictError(
            f"Cannot submit a project for an application in '{ca.application.status.value}' status."
        )
    if ca.deadline is not None and ensure_utc(ca.deadline) < utc_now():
        raise ConflictError("The submission deadline for this project assignment has passed.")
    existing_sub_id = db.execute(
        select(ProjectSubmission.id)
        .where(ProjectSubmission.candidate_assignment_id == ca.id)
        .limit(1)
    ).scalar_one_or_none()
    if existing_sub_id is not None or ca.status != ProjectAssignmentStatus.ASSIGNED:
        raise ConflictError("Only one submission is allowed per candidate assignment.")


def create_project_assignment(
    db: Session, recruiter: User, payload: ProjectAssignmentCreate
) -> ProjectAssignmentResponse:
    _assert_approved_recruiter(recruiter)
    job = get_job_owned_by_recruiter(db, payload.job_id, recruiter)
    if payload.deadline is not None and ensure_utc(payload.deadline) <= utc_now():
        raise ValidationError("Project deadline must be in the future.")

    project = ProjectAssignment(
        job_id=job.id,
        created_by_user_id=recruiter.id,
        title=payload.title,
        description=payload.description,
        requirements=payload.requirements,
        evaluation_criteria=[c.model_dump() for c in payload.evaluation_criteria],
        deadline=payload.deadline,
        max_file_size_mb=payload.max_file_size_mb,
        is_published=payload.is_published,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return ProjectAssignmentResponse.model_validate(project)


def get_recruiter_project(
    db: Session, recruiter: User, project_id: UUID
) -> ProjectAssignmentResponse:
    project = _get_owned_project(db, project_id, recruiter)
    return ProjectAssignmentResponse.model_validate(project)


def update_project_assignment(
    db: Session,
    recruiter: User,
    project_id: UUID,
    payload: ProjectAssignmentUpdate,
) -> ProjectAssignmentResponse:
    project = _get_owned_project(db, project_id, recruiter)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return ProjectAssignmentResponse.model_validate(project)

    # Reject configuration changes once any candidate has been assigned.
    config_fields_changed = [f for f in _LOCKED_CONFIG_FIELDS if f in updates]
    if config_fields_changed and _project_has_assignments(db, project.id):
        raise ConflictError(
            "Project configuration cannot be modified after candidates have been assigned."
        )

    if "deadline" in updates and updates["deadline"] is not None:
        if ensure_utc(updates["deadline"]) <= utc_now():
            raise ValidationError("Project deadline must be in the future.")

    if "evaluation_criteria" in updates and updates["evaluation_criteria"] is not None:
        updates["evaluation_criteria"] = [
            c.model_dump() if hasattr(c, "model_dump") else c
            for c in updates["evaluation_criteria"]
        ]

    for key, value in updates.items():
        setattr(project, key, value)
    db.commit()
    db.refresh(project)
    return ProjectAssignmentResponse.model_validate(project)


def delete_project_assignment(db: Session, recruiter: User, project_id: UUID) -> None:
    project = _get_owned_project(db, project_id, recruiter)
    if _project_has_assignments(db, project.id):
        raise ConflictError(
            "Cannot delete a project assignment that already has candidate assignments."
        )
    db.delete(project)
    db.commit()


def list_recruiter_projects(
    db: Session,
    recruiter: User,
    *,
    job_id: UUID | None = None,
    is_published: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[ProjectAssignmentResponse], int]:
    _assert_approved_recruiter(recruiter)
    filters = [Job.recruiter_user_id == recruiter.id]
    if job_id is not None:
        filters.append(ProjectAssignment.job_id == job_id)
    if is_published is not None:
        filters.append(ProjectAssignment.is_published == is_published)

    total = (
        db.execute(
            select(func.count(ProjectAssignment.id))
            .join(Job, Job.id == ProjectAssignment.job_id)
            .where(*filters)
        ).scalar_one()
        or 0
    )
    rows = (
        db.execute(
            select(ProjectAssignment)
            .join(Job, Job.id == ProjectAssignment.job_id)
            .where(*filters)
            .order_by(ProjectAssignment.created_at.desc(), ProjectAssignment.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return [ProjectAssignmentResponse.model_validate(r) for r in rows], total


def assign_project_to_candidate(
    db: Session,
    recruiter: User,
    project_id: UUID,
    payload: AssignProjectRequest,
) -> ProjectCandidateAssignmentResponse:
    project = _get_owned_project(db, project_id, recruiter)
    if not project.is_published:
        raise ConflictError("Only published project assignments can be assigned to candidates.")

    application = db.execute(
        select(JobApplication).where(JobApplication.id == payload.application_id)
    ).scalar_one_or_none()
    if application is None:
        raise NotFoundError("Application not found.")
    if application.job_id != project.job_id:
        raise ValidationError("Application does not belong to this project's job posting.")
    if application.status in _INELIGIBLE_APP_STATUSES:
        raise ValidationError(
            f"Cannot assign a project to an application in '{application.status.value}' status."
        )

    effective_deadline = payload.deadline or project.deadline
    if effective_deadline is not None and ensure_utc(effective_deadline) <= utc_now():
        raise ValidationError("Project deadline must be in the future.")

    ca = ProjectCandidateAssignment(
        project_id=project.id,
        application_id=application.id,
        candidate_user_id=application.candidate_user_id,
        assigned_by_user_id=recruiter.id,
        deadline=effective_deadline,
        status=ProjectAssignmentStatus.ASSIGNED,
    )
    db.add(ca)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("This project is already assigned to this application.") from exc

    create_notification(
        db,
        recipient_user_id=application.candidate_user_id,
        event_type=NotificationEventType.PROJECT_ASSIGNED,
        title="New project assignment",
        message=f"You have been assigned the project '{project.title}'.",
        entity_type="project_assignment",
        entity_id=ca.id,
    )
    db.commit()
    return _to_candidate_assignment_response(_load_candidate_assignment(db, ca.id))


def list_candidate_projects(
    db: Session,
    candidate: User,
    *,
    status_filter: ProjectAssignmentStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[ProjectCandidateAssignmentResponse], int]:
    filters = [ProjectCandidateAssignment.candidate_user_id == candidate.id]
    if status_filter is not None:
        filters.append(ProjectCandidateAssignment.status == status_filter)

    total = (
        db.execute(select(func.count(ProjectCandidateAssignment.id)).where(*filters)).scalar_one()
        or 0
    )
    rows = (
        db.execute(
            select(ProjectCandidateAssignment)
            .options(
                selectinload(ProjectCandidateAssignment.project),
                selectinload(ProjectCandidateAssignment.candidate),
                selectinload(ProjectCandidateAssignment.submissions),
            )
            .execution_options(populate_existing=True)
            .where(*filters)
            .order_by(
                ProjectCandidateAssignment.created_at.desc(),
                ProjectCandidateAssignment.id.desc(),
            )
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return [_to_candidate_assignment_response(r) for r in rows], total


def get_candidate_project_assignment(
    db: Session,
    candidate: User,
    candidate_assignment_id: UUID,
) -> ProjectCandidateAssignmentResponse:
    ca = _load_candidate_assignment(db, candidate_assignment_id)
    if ca.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have access to this project assignment.")
    return _to_candidate_assignment_response(ca)


def list_project_submissions_for_viewer(
    db: Session,
    viewer: User,
    project_id: UUID,
    *,
    status_filter: ProjectAssignmentStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[ProjectCandidateAssignmentResponse], int]:
    _get_project_for_read(db, project_id, viewer)
    filters = [ProjectCandidateAssignment.project_id == project_id]
    if status_filter is not None:
        filters.append(ProjectCandidateAssignment.status == status_filter)

    total = (
        db.execute(select(func.count(ProjectCandidateAssignment.id)).where(*filters)).scalar_one()
        or 0
    )
    rows = (
        db.execute(
            select(ProjectCandidateAssignment)
            .options(
                selectinload(ProjectCandidateAssignment.project),
                selectinload(ProjectCandidateAssignment.candidate),
                selectinload(ProjectCandidateAssignment.submissions),
            )
            .execution_options(populate_existing=True)
            .where(*filters)
            .order_by(
                ProjectCandidateAssignment.created_at.desc(),
                ProjectCandidateAssignment.id.desc(),
            )
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return [_to_candidate_assignment_response(r) for r in rows], total


def prepare_candidate_submission_upload(
    db: Session,
    candidate: User,
    candidate_assignment_id: UUID,
    settings: Settings,
) -> int:
    """Validate ownership and eligibility before reading or buffering upload bytes.

    Returns the effective hard upload size cap in bytes.
    """
    ca = _load_candidate_assignment(db, candidate_assignment_id)
    _validate_candidate_submission_eligibility(db, ca, candidate)
    return min(ca.project.max_file_size_mb, settings.max_project_zip_size_mb) * 1024 * 1024


def submit_project(
    db: Session,
    candidate: User,
    candidate_assignment_id: UUID,
    *,
    filename: str | None,
    content_type: str | None,
    data: bytes | None,
    notes: str | None,
    repo_url: str | None,
    settings: Settings,
) -> ProjectSubmissionResponse:
    cleaned_notes = notes.strip() or None if notes is not None else None
    cleaned_repo: str | None = None
    if repo_url is not None and repo_url.strip():
        cleaned_repo = validate_repository_url(repo_url)

    has_file = data is not None
    if not has_file and cleaned_repo is None:
        raise ValidationError(
            "Provide either a project ZIP archive or a valid repository URL."
        )

    # Lock the assignment row to serialize concurrent submission attempts.
    ca = _load_candidate_assignment(db, candidate_assignment_id, for_update=True)
    _validate_candidate_submission_eligibility(db, ca, candidate)

    stored = None
    manifest: dict = {}
    if has_file and data is not None:
        project_max_bytes = (
            min(ca.project.max_file_size_mb, settings.max_project_zip_size_mb) * 1024 * 1024
        )
        if len(data) > project_max_bytes:
            raise FileValidationError(
                f"ZIP file exceeds allowed limit of {project_max_bytes // (1024 * 1024)} MB."
            )
        safe_name, canonical_mime = validate_project_zip_file(
            filename or "project.zip", content_type, data
        )
        inspection = inspect_zip_bytes(
            data,
            max_entries=settings.max_archive_entries,
            max_uncompressed_bytes=settings.max_archive_uncompressed_mb * 1024 * 1024,
            max_single_file_bytes=settings.max_archive_single_file_mb * 1024 * 1024,
            max_compression_ratio=settings.max_archive_compression_ratio,
        )
        manifest = asdict(inspection)
        stored = save_bytes(
            settings,
            category="projects",
            owner_id=str(candidate.id),
            original_filename=safe_name,
            content_type=canonical_mime,
            data=data,
        )

    now = utc_now()
    submission = ProjectSubmission(
        candidate_assignment_id=ca.id,
        candidate_user_id=candidate.id,
        original_filename=stored.original_filename if stored else None,
        stored_filename=stored.stored_filename if stored else None,
        storage_key=stored.storage_key if stored else None,
        content_type=stored.content_type if stored else None,
        file_size_bytes=stored.file_size_bytes if stored else None,
        sha256_hash=stored.sha256_hash if stored else None,
        notes=cleaned_notes,
        repo_url=cleaned_repo,
        archive_manifest=manifest,
        status=ProjectSubmissionStatus.SUBMITTED,
        submitted_at=now,
    )
    db.add(submission)
    ca.status = ProjectAssignmentStatus.SUBMITTED

    create_notification(
        db,
        recipient_user_id=ca.project.job.recruiter_user_id,
        event_type=NotificationEventType.PROJECT_SUBMITTED,
        title="Project submission received",
        message=f"A candidate submitted a solution for '{ca.project.title}'.",
        entity_type="project_submission",
        entity_id=submission.id,
    )

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if stored is not None:
            delete_stored_file(settings, stored.storage_key)
        raise ConflictError("Submission conflicts with an existing record.") from exc
    except Exception:
        db.rollback()
        if stored is not None:
            delete_stored_file(settings, stored.storage_key)
        raise
    db.refresh(submission)
    return ProjectSubmissionResponse.model_validate(submission)


def get_submission_archive_download(
    db: Session,
    viewer: User,
    submission_id: UUID,
    settings: Settings,
) -> tuple[bytes, str, str]:
    """Return ``(bytes, safe_filename, content_type)`` for an authorized recruiter or admin."""
    submission = db.execute(
        select(ProjectSubmission)
        .options(
            selectinload(ProjectSubmission.candidate_assignment)
            .selectinload(ProjectCandidateAssignment.project)
            .selectinload(ProjectAssignment.job)
        )
        .where(ProjectSubmission.id == submission_id)
    ).scalar_one_or_none()
    if submission is None:
        raise NotFoundError("Project submission not found.")

    owner_recruiter_id = submission.candidate_assignment.project.job.recruiter_user_id
    if viewer.role == UserRole.ADMIN:
        pass
    elif viewer.role == UserRole.RECRUITER:
        _assert_approved_recruiter(viewer)
        if viewer.id != owner_recruiter_id:
            raise AuthorizationError("You do not have permission to download this submission.")
    else:
        raise AuthorizationError("You do not have permission to download this submission.")

    if not submission.storage_key:
        raise NotFoundError("This submission does not include a ZIP archive.")

    try:
        content = read_stored_bytes(settings, submission.storage_key)
    except FileNotFoundError as exc:
        raise NotFoundError("Submitted project archive is missing from storage.") from exc

    safe_name = sanitize_original_filename(
        submission.original_filename or "project.zip", fallback="project.zip"
    )
    return content, safe_name, "application/zip"


def create_manual_evaluation(
    db: Session,
    recruiter: User,
    submission_id: UUID,
    payload: ManualProjectEvaluationRequest,
) -> ProjectEvaluationResponse:
    _assert_approved_recruiter(recruiter)
    submission = db.execute(
        select(ProjectSubmission)
        .options(
            selectinload(ProjectSubmission.candidate_assignment)
            .selectinload(ProjectCandidateAssignment.project)
            .selectinload(ProjectAssignment.job),
            selectinload(ProjectSubmission.candidate_assignment).selectinload(
                ProjectCandidateAssignment.application
            ),
        )
        .where(ProjectSubmission.id == submission_id)
    ).scalar_one_or_none()
    if submission is None:
        raise NotFoundError("Project submission not found.")

    ca = submission.candidate_assignment
    if ca.project.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not own this project assignment.")
    _assert_evaluation_application_eligible(ca)

    _validate_manual_criteria_against_project(
        payload, list(ca.project.evaluation_criteria or [])
    )

    evaluation = ProjectEvaluation(
        submission_id=submission.id,
        triggered_by_user_id=recruiter.id,
        evaluator_user_id=recruiter.id,
        evaluation_source=ProjectEvaluationSource.MANUAL,
        provider="manual",
        model_name=None,
        status=AIProcessingStatus.COMPLETED,
        overall_score=payload.overall_score,
        criteria_scores=[c.model_dump() for c in payload.criteria_scores],
        strengths=payload.strengths,
        weaknesses=payload.weaknesses,
        recommendations=payload.recommendations,
        summary=payload.summary,
    )
    db.add(evaluation)
    submission.status = ProjectSubmissionStatus.EVALUATED
    ca.status = ProjectAssignmentStatus.EVALUATED

    create_notification(
        db,
        recipient_user_id=submission.candidate_user_id,
        event_type=NotificationEventType.PROJECT_EVALUATED,
        title="Project submission evaluated",
        message=f"Your submission for '{ca.project.title}' has been evaluated.",
        entity_type="project_submission",
        entity_id=submission.id,
    )
    db.commit()
    db.refresh(evaluation)
    return ProjectEvaluationResponse.model_validate(evaluation)


def run_project_ai_evaluation(
    db: Session,
    recruiter: User,
    submission_id: UUID,
    settings: Settings,
) -> ProjectEvaluationResponse:
    _assert_approved_recruiter(recruiter)
    submission = db.execute(
        select(ProjectSubmission)
        .options(
            selectinload(ProjectSubmission.candidate_assignment)
            .selectinload(ProjectCandidateAssignment.project)
            .selectinload(ProjectAssignment.job),
            selectinload(ProjectSubmission.candidate_assignment).selectinload(
                ProjectCandidateAssignment.application
            ),
        )
        .where(ProjectSubmission.id == submission_id)
    ).scalar_one_or_none()
    if submission is None:
        raise NotFoundError("Project submission not found.")

    ca = submission.candidate_assignment
    if ca.project.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not own this project assignment.")
    _assert_evaluation_application_eligible(ca)
    if not submission.storage_key:
        raise ValidationError(
            "AI archive evaluation requires a submitted ZIP file. Repository URLs are never "
            "fetched automatically; use manual evaluation instead."
        )

    provider, model_name = ensure_ai_provider_configured(settings)
    try:
        zip_bytes = read_stored_bytes(settings, submission.storage_key)
    except FileNotFoundError as exc:
        raise NotFoundError("Submitted project archive is missing from storage.") from exc

    try:
        provider, model_name, validated = evaluate_project_archive(
            settings,
            title=ca.project.title,
            description=ca.project.description,
            requirements=ca.project.requirements,
            criteria=list(ca.project.evaluation_criteria or []),
            manifest=dict(submission.archive_manifest or {}),
            zip_bytes=zip_bytes,
        )
    except (ServiceUnavailableError, ExternalServiceError) as exc:
        failed = ProjectEvaluation(
            submission_id=submission.id,
            triggered_by_user_id=recruiter.id,
            evaluator_user_id=None,
            evaluation_source=ProjectEvaluationSource.AI,
            provider=provider,
            model_name=model_name,
            status=AIProcessingStatus.FAILED,
            error_message=exc.message,
        )
        db.add(failed)
        db.commit()
        raise

    # Always append a new AI evaluation record; never overwrite manual evaluations.
    evaluation = ProjectEvaluation(
        submission_id=submission.id,
        triggered_by_user_id=recruiter.id,
        evaluator_user_id=None,
        evaluation_source=ProjectEvaluationSource.AI,
        provider=provider,
        model_name=model_name,
        status=AIProcessingStatus.COMPLETED,
        overall_score=validated.overall_score,
        criteria_scores=[c.model_dump() for c in validated.criteria_scores],
        strengths=validated.strengths,
        weaknesses=validated.weaknesses,
        recommendations=validated.recommendations,
        summary=validated.summary,
    )
    db.add(evaluation)
    submission.status = ProjectSubmissionStatus.EVALUATED
    ca.status = ProjectAssignmentStatus.EVALUATED

    create_notification(
        db,
        recipient_user_id=submission.candidate_user_id,
        event_type=NotificationEventType.PROJECT_EVALUATED,
        title="Project submission evaluated",
        message=f"Your submission for '{ca.project.title}' has been evaluated.",
        entity_type="project_submission",
        entity_id=submission.id,
    )
    create_notification(
        db,
        recipient_user_id=recruiter.id,
        event_type=NotificationEventType.PROJECT_EVALUATED,
        title="Project AI evaluation completed",
        message=f"Evaluation for '{ca.project.title}' completed (score: {validated.overall_score}/100).",
        entity_type="project_submission",
        entity_id=submission.id,
    )

    db.commit()
    db.refresh(evaluation)
    return ProjectEvaluationResponse.model_validate(evaluation)


def list_submission_evaluations(
    db: Session,
    requester: User,
    submission_id: UUID,
    *,
    evaluation_source: ProjectEvaluationSource | None = None,
    status_filter: AIProcessingStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[ProjectEvaluationResponse], int]:
    submission = db.execute(
        select(ProjectSubmission)
        .options(
            selectinload(ProjectSubmission.candidate_assignment)
            .selectinload(ProjectCandidateAssignment.project)
            .selectinload(ProjectAssignment.job)
        )
        .where(ProjectSubmission.id == submission_id)
    ).scalar_one_or_none()
    if submission is None:
        raise NotFoundError("Project submission not found.")

    owner_recruiter_id = submission.candidate_assignment.project.job.recruiter_user_id
    if requester.role == UserRole.ADMIN:
        pass
    elif requester.role == UserRole.CANDIDATE:
        if requester.id != submission.candidate_user_id:
            raise AuthorizationError("You do not have access to these evaluation results.")
    elif requester.role == UserRole.RECRUITER:
        _assert_approved_recruiter(requester)
        if requester.id != owner_recruiter_id:
            raise AuthorizationError("You do not have access to these evaluation results.")
    else:
        raise AuthorizationError("You do not have access to these evaluation results.")

    filters = [ProjectEvaluation.submission_id == submission_id]
    if requester.role == UserRole.CANDIDATE:
        # Candidates must never see failed AI rows or internal provider diagnostics.
        if status_filter == AIProcessingStatus.FAILED:
            return [], 0
        filters.append(ProjectEvaluation.status == AIProcessingStatus.COMPLETED)
    elif status_filter is not None:
        filters.append(ProjectEvaluation.status == status_filter)
    if evaluation_source is not None:
        filters.append(ProjectEvaluation.evaluation_source == evaluation_source)

    total = (
        db.execute(select(func.count(ProjectEvaluation.id)).where(*filters)).scalar_one() or 0
    )
    rows = (
        db.execute(
            select(ProjectEvaluation)
            .where(*filters)
            .order_by(ProjectEvaluation.created_at.desc(), ProjectEvaluation.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return [ProjectEvaluationResponse.model_validate(e) for e in rows], total


def auto_generate_project_for_job(
    db: Session,
    recruiter: User,
    payload: "ProjectAutoGenerateRequest",
    settings: Settings,
) -> tuple[ProjectAssignmentResponse, str, str, int]:
    """Generate a take-home project assignment & rubric from a job title using AI."""
    from app.services.ai.generator import generate_project_spec_from_job

    job = get_job_owned_by_recruiter(db, payload.job_id, recruiter)
    effective_title = payload.job_title or job.title
    provider, model_name, gen_title, gen_desc, gen_reqs, gen_criteria = (
        generate_project_spec_from_job(
            settings,
            job_title=effective_title,
            job_description=job.description,
            required_skills=list(job.required_skills or []),
            difficulty=payload.difficulty,
        )
    )

    project = create_project_assignment(
        db,
        recruiter,
        ProjectAssignmentCreate(
            job_id=job.id,
            title=gen_title,
            description=gen_desc,
            requirements=gen_reqs,
            evaluation_criteria=gen_criteria,
            is_published=True,
        ),
    )

    assigned_count = 0
    if payload.assign_to_shortlisted:
        eligible_apps = db.execute(
            select(JobApplication.id).where(
                JobApplication.job_id == job.id,
                JobApplication.status.in_(
                    {
                        ApplicationStatus.SHORTLISTED,
                        ApplicationStatus.ASSESSMENT,
                        ApplicationStatus.PROJECT_EVALUATION,
                    }
                ),
            )
        ).scalars().all()
        for app_id in eligible_apps:
            try:
                assign_project_to_candidate(
                    db,
                    recruiter,
                    project.id,
                    AssignProjectRequest(application_id=app_id),
                )
                assigned_count += 1
            except ConflictError:
                continue

    return get_recruiter_project(db, recruiter, project.id), provider, model_name, assigned_count
