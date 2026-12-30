"""Phase 8 project assignment, safe ZIP/URL submission, and AI/manual evaluation endpoints."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import (
    get_current_user,
    require_approved_recruiter,
    require_candidate,
    require_roles,
)
from app.core.config import Settings, get_settings
from app.database.connection import get_db
from app.models.enums import (
    AIProcessingStatus,
    ProjectAssignmentStatus,
    ProjectEvaluationSource,
    UserRole,
)
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.project import (
    AssignProjectRequest,
    ManualProjectEvaluationRequest,
    ProjectAssignmentCreate,
    ProjectAssignmentResponse,
    ProjectAssignmentUpdate,
    ProjectAutoGenerateRequest,
    ProjectAutoGenerateResponse,
    ProjectCandidateAssignmentResponse,
    ProjectEvaluationResponse,
    ProjectSubmissionResponse,
)
from app.services import project_service
from app.services.storage_service import read_upload_with_limit

router = APIRouter(prefix="/projects", tags=["Projects & AI Evaluation"])


# --- Recruiter Management ---
@router.post(
    "/auto-generate",
    response_model=ProjectAutoGenerateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Auto-generate a take-home project assignment and rubric from a job title using AI",
)
def auto_generate_project(
    payload: ProjectAutoGenerateRequest,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ProjectAutoGenerateResponse:
    project, provider, model_name, assigned_count = (
        project_service.auto_generate_project_for_job(db, recruiter, payload, settings)
    )
    return ProjectAutoGenerateResponse(
        project=project,
        provider=provider,
        model_name=model_name,
        assigned_count=assigned_count,
    )


@router.post(
    "",
    response_model=ProjectAssignmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a project assignment (defaults to unpublished draft)",
)
def create_project(
    payload: ProjectAssignmentCreate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> ProjectAssignmentResponse:
    return project_service.create_project_assignment(db, recruiter, payload)


@router.get(
    "/manage",
    response_model=PaginatedResponse[ProjectAssignmentResponse],
    summary="List paginated project assignments owned by the recruiter",
)
def list_recruiter_projects(
    job_id: UUID | None = Query(default=None),
    is_published: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> PaginatedResponse[ProjectAssignmentResponse]:
    items, total = project_service.list_recruiter_projects(
        db,
        recruiter,
        job_id=job_id,
        is_published=is_published,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/manage/{project_id}",
    response_model=ProjectAssignmentResponse,
    summary="Get details of an owned project assignment",
)
def get_project_detail(
    project_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> ProjectAssignmentResponse:
    return project_service.get_recruiter_project(db, recruiter, project_id)


@router.patch(
    "/manage/{project_id}",
    response_model=ProjectAssignmentResponse,
    summary="Update an owned project assignment (config locked after candidate assignment)",
)
def update_project(
    project_id: UUID,
    payload: ProjectAssignmentUpdate,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> ProjectAssignmentResponse:
    return project_service.update_project_assignment(db, recruiter, project_id, payload)


@router.delete(
    "/manage/{project_id}",
    response_model=MessageResponse,
    summary="Delete an unassigned owned project assignment",
)
def delete_project(
    project_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> MessageResponse:
    project_service.delete_project_assignment(db, recruiter, project_id)
    return MessageResponse(message="Project assignment deleted.")


@router.post(
    "/manage/{project_id}/assign",
    response_model=ProjectCandidateAssignmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Assign a published project to an eligible candidate application",
)
def assign_project(
    project_id: UUID,
    payload: AssignProjectRequest,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> ProjectCandidateAssignmentResponse:
    return project_service.assign_project_to_candidate(db, recruiter, project_id, payload)


@router.get(
    "/manage/{project_id}/submissions",
    response_model=PaginatedResponse[ProjectCandidateAssignmentResponse],
    summary="View paginated candidate submissions (owner approved recruiter or admin read-only)",
)
def view_project_submissions(
    project_id: UUID,
    status_filter: ProjectAssignmentStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> PaginatedResponse[ProjectCandidateAssignmentResponse]:
    items, total = project_service.list_project_submissions_for_viewer(
        db,
        viewer,
        project_id,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/submissions/{submission_id}/download",
    summary="Download a submitted project ZIP archive (owner approved recruiter or admin read-only)",
)
def download_submission_archive(
    submission_id: UUID,
    viewer: User = Depends(require_roles(UserRole.RECRUITER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Response:
    content, safe_filename, content_type = project_service.get_submission_archive_download(
        db, viewer, submission_id, settings
    )
    return Response(
        content=content,
        media_type=content_type,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_filename}"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    )


@router.post(
    "/submissions/{submission_id}/evaluate",
    response_model=ProjectEvaluationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Run AI evaluation on a submitted project ZIP (never executes code or fetches URLs)",
)
def evaluate_submission(
    submission_id: UUID,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ProjectEvaluationResponse:
    return project_service.run_project_ai_evaluation(db, recruiter, submission_id, settings)


@router.post(
    "/submissions/{submission_id}/evaluations/manual",
    response_model=ProjectEvaluationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record a manual recruiter evaluation for a submitted project",
)
def create_manual_evaluation(
    submission_id: UUID,
    payload: ManualProjectEvaluationRequest,
    recruiter: User = Depends(require_approved_recruiter),
    db: Session = Depends(get_db),
) -> ProjectEvaluationResponse:
    return project_service.create_manual_evaluation(db, recruiter, submission_id, payload)


@router.get(
    "/submissions/{submission_id}/evaluations",
    response_model=PaginatedResponse[ProjectEvaluationResponse],
    summary="List paginated evaluation reports for a project submission",
)
def get_submission_evaluations(
    submission_id: UUID,
    evaluation_source: ProjectEvaluationSource | None = Query(default=None),
    status_filter: AIProcessingStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[ProjectEvaluationResponse]:
    items, total = project_service.list_submission_evaluations(
        db,
        current_user,
        submission_id,
        evaluation_source=evaluation_source,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


# --- Candidate Endpoints ---
@router.get(
    "/my-assignments",
    response_model=PaginatedResponse[ProjectCandidateAssignmentResponse],
    summary="List paginated projects assigned to the current candidate",
)
def list_my_project_assignments(
    status_filter: ProjectAssignmentStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> PaginatedResponse[ProjectCandidateAssignmentResponse]:
    items, total = project_service.list_candidate_projects(
        db,
        candidate,
        status_filter=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(items=items, total=total, page=page, page_size=page_size)


@router.get(
    "/my-assignments/{candidate_assignment_id}",
    response_model=ProjectCandidateAssignmentResponse,
    summary="Get details of a project assigned to the current candidate",
)
def get_my_project_assignment(
    candidate_assignment_id: UUID,
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> ProjectCandidateAssignmentResponse:
    return project_service.get_candidate_project_assignment(db, candidate, candidate_assignment_id)


@router.post(
    "/my-assignments/{candidate_assignment_id}/submit",
    response_model=ProjectSubmissionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a project ZIP archive and/or public repository URL (never executed or fetched)",
)
async def submit_my_project(
    candidate_assignment_id: UUID,
    file: UploadFile | None = File(default=None),
    notes: str | None = Form(default=None),
    repo_url: str | None = Form(default=None),
    candidate: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ProjectSubmissionResponse:
    # Verify ownership, eligibility, deadline, and duplicate status BEFORE reading file bytes.
    max_bytes = project_service.prepare_candidate_submission_upload(
        db, candidate, candidate_assignment_id, settings
    )

    data: bytes | None = None
    filename: str | None = None
    content_type: str | None = None
    has_repo_url = bool(repo_url and repo_url.strip())
    if file is not None:
        # Treat an empty multipart file part paired with a repo_url as URL-only.
        is_empty_named_file = not (file.filename and file.filename.strip()) and (file.size in (None, 0))
        if is_empty_named_file and has_repo_url:
            first_byte = await file.read(1)
            if not first_byte:
                file = None
            else:
                await file.seek(0)

    if file is not None:
        data = await read_upload_with_limit(file, max_bytes=max_bytes)
        filename = file.filename or "project.zip"
        content_type = file.content_type

    return project_service.submit_project(
        db,
        candidate,
        candidate_assignment_id,
        filename=filename,
        content_type=content_type,
        data=data,
        notes=notes,
        repo_url=repo_url,
        settings=settings,
    )
