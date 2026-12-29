"""Phase 3 profile management endpoints for candidates and recruiters."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import get_current_user, require_candidate, require_recruiter
from app.core.config import Settings, get_settings
from app.database.connection import get_db
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.profile import (
    AchievementCreate,
    AchievementResponse,
    AchievementUpdate,
    CandidateFullProfileResponse,
    CandidateProfileUpdate,
    CandidateProjectCreate,
    CandidateProjectResponse,
    CandidateProjectUpdate,
    EducationCreate,
    EducationResponse,
    EducationUpdate,
    ExperienceCreate,
    ExperienceResponse,
    ExperienceUpdate,
    RecruiterFullProfileResponse,
    RecruiterProfileUpdate,
    ResumeResponse,
    SkillCreate,
    SkillResponse,
    SkillUpdate,
)
from app.services import profile_service
from app.services.storage_service import read_upload_with_limit, sanitize_original_filename

router = APIRouter(prefix="/profiles", tags=["Profiles"])


# --- Candidate Profile ---
@router.get("/candidate/me", response_model=CandidateFullProfileResponse)
def get_my_candidate_profile(
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> CandidateFullProfileResponse:
    return profile_service.get_candidate_profile(db, current_user.id)


@router.patch("/candidate/me", response_model=CandidateFullProfileResponse)
def update_my_candidate_profile(
    payload: CandidateProfileUpdate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> CandidateFullProfileResponse:
    return profile_service.update_candidate_profile(db, current_user, payload)


# --- Education ---
@router.post(
    "/candidate/me/educations",
    response_model=EducationResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_my_education(
    payload: EducationCreate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> EducationResponse:
    return profile_service.add_education(db, current_user, payload)


@router.patch("/candidate/me/educations/{education_id}", response_model=EducationResponse)
def update_my_education(
    education_id: UUID,
    payload: EducationUpdate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> EducationResponse:
    return profile_service.update_education(db, current_user, education_id, payload)


@router.delete("/candidate/me/educations/{education_id}", response_model=MessageResponse)
def delete_my_education(
    education_id: UUID,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> MessageResponse:
    profile_service.delete_education(db, current_user, education_id)
    return MessageResponse(message="Education entry deleted.")


# --- Skills ---
@router.post(
    "/candidate/me/skills",
    response_model=SkillResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_my_skill(
    payload: SkillCreate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> SkillResponse:
    return profile_service.add_skill(db, current_user, payload)


@router.patch("/candidate/me/skills/{skill_id}", response_model=SkillResponse)
def update_my_skill(
    skill_id: UUID,
    payload: SkillUpdate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> SkillResponse:
    return profile_service.update_skill(db, current_user, skill_id, payload)


@router.delete("/candidate/me/skills/{skill_id}", response_model=MessageResponse)
def delete_my_skill(
    skill_id: UUID,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> MessageResponse:
    profile_service.delete_skill(db, current_user, skill_id)
    return MessageResponse(message="Skill deleted.")


# --- Experience ---
@router.post(
    "/candidate/me/experiences",
    response_model=ExperienceResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_my_experience(
    payload: ExperienceCreate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> ExperienceResponse:
    return profile_service.add_experience(db, current_user, payload)


@router.patch("/candidate/me/experiences/{experience_id}", response_model=ExperienceResponse)
def update_my_experience(
    experience_id: UUID,
    payload: ExperienceUpdate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> ExperienceResponse:
    return profile_service.update_experience(db, current_user, experience_id, payload)


@router.delete("/candidate/me/experiences/{experience_id}", response_model=MessageResponse)
def delete_my_experience(
    experience_id: UUID,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> MessageResponse:
    profile_service.delete_experience(db, current_user, experience_id)
    return MessageResponse(message="Work experience deleted.")


# --- Projects ---
@router.post(
    "/candidate/me/projects",
    response_model=CandidateProjectResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_my_project(
    payload: CandidateProjectCreate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> CandidateProjectResponse:
    return profile_service.add_candidate_project(db, current_user, payload)


@router.patch("/candidate/me/projects/{project_id}", response_model=CandidateProjectResponse)
def update_my_project(
    project_id: UUID,
    payload: CandidateProjectUpdate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> CandidateProjectResponse:
    return profile_service.update_candidate_project(db, current_user, project_id, payload)


@router.delete("/candidate/me/projects/{project_id}", response_model=MessageResponse)
def delete_my_project(
    project_id: UUID,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> MessageResponse:
    profile_service.delete_candidate_project(db, current_user, project_id)
    return MessageResponse(message="Project deleted.")


# --- Achievements ---
@router.post(
    "/candidate/me/achievements",
    response_model=AchievementResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_my_achievement(
    payload: AchievementCreate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> AchievementResponse:
    return profile_service.add_achievement(db, current_user, payload)


@router.patch("/candidate/me/achievements/{achievement_id}", response_model=AchievementResponse)
def update_my_achievement(
    achievement_id: UUID,
    payload: AchievementUpdate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> AchievementResponse:
    return profile_service.update_achievement(db, current_user, achievement_id, payload)


@router.delete("/candidate/me/achievements/{achievement_id}", response_model=MessageResponse)
def delete_my_achievement(
    achievement_id: UUID,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> MessageResponse:
    profile_service.delete_achievement(db, current_user, achievement_id)
    return MessageResponse(message="Achievement deleted.")


# --- Resumes ---
@router.post(
    "/candidate/me/resumes",
    response_model=ResumeResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a candidate resume (PDF, DOCX, or TXT)",
)
async def upload_my_resume(
    file: UploadFile = File(...),
    set_primary: bool = Form(default=True),
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ResumeResponse:
    max_bytes = settings.max_resume_size_mb * 1024 * 1024
    data = await read_upload_with_limit(file, max_bytes=max_bytes)
    return profile_service.upload_resume(
        db,
        current_user,
        filename=file.filename or "resume",
        content_type=file.content_type,
        data=data,
        set_primary=set_primary,
        settings=settings,
    )


@router.get("/candidate/me/resumes", response_model=list[ResumeResponse])
def list_my_resumes(
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> list[ResumeResponse]:
    return profile_service.list_candidate_resumes(db, current_user)


@router.patch("/candidate/me/resumes/{resume_id}/primary", response_model=ResumeResponse)
def make_resume_primary(
    resume_id: UUID,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
) -> ResumeResponse:
    return profile_service.set_primary_resume(db, current_user, resume_id)


@router.delete("/candidate/me/resumes/{resume_id}", response_model=MessageResponse)
def delete_my_resume(
    resume_id: UUID,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> MessageResponse:
    profile_service.delete_resume(db, current_user, resume_id, settings)
    return MessageResponse(message="Resume deleted.")


@router.get(
    "/resumes/{resume_id}/download",
    summary="Authorized resume download",
    description="Accessible only by the owning candidate, an admin, or a recruiter who received an application from this candidate.",
)
def download_resume(
    resume_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Response:
    resume, content = profile_service.get_resume_download(db, current_user, resume_id, settings)
    safe_filename = sanitize_original_filename(resume.original_filename, fallback="resume")
    return Response(
        content=content,
        media_type=resume.content_type,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_filename}"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
            "Pragma": "no-cache",
        },
    )


# --- Recruiter Profile ---
@router.get("/recruiter/me", response_model=RecruiterFullProfileResponse)
def get_my_recruiter_profile(
    current_user: User = Depends(require_recruiter),
    db: Session = Depends(get_db),
) -> RecruiterFullProfileResponse:
    return profile_service.get_recruiter_profile(db, current_user.id)


@router.patch("/recruiter/me", response_model=RecruiterFullProfileResponse)
def update_my_recruiter_profile(
    payload: RecruiterProfileUpdate,
    current_user: User = Depends(require_recruiter),
    db: Session = Depends(get_db),
) -> RecruiterFullProfileResponse:
    return profile_service.update_recruiter_profile(db, current_user, payload)
