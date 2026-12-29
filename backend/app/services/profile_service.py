"""Service logic for Phase 3 candidate and recruiter profile management."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings
from app.models.candidate_profile import (
    CandidateAchievement,
    CandidateEducation,
    CandidateExperience,
    CandidateProfile,
    CandidateProject,
    CandidateResume,
    CandidateSkill,
)
from app.models.recruiter_profile import RecruiterProfile
from app.models.user import User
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
from app.services.exceptions import (
    AuthorizationError,
    ConflictError,
    NotFoundError,
    ValidationError,
)
from app.services.resume_parser import extract_resume_text
from app.services.storage_service import (
    delete_stored_file,
    read_stored_bytes,
    save_bytes,
    validate_resume_file,
)


def _get_candidate_profile_full(db: Session, user_id: UUID) -> CandidateProfile:
    stmt = (
        select(CandidateProfile)
        .options(
            selectinload(CandidateProfile.user),
            selectinload(CandidateProfile.educations),
            selectinload(CandidateProfile.skills),
            selectinload(CandidateProfile.experiences),
            selectinload(CandidateProfile.projects),
            selectinload(CandidateProfile.achievements),
            selectinload(CandidateProfile.resumes),
        )
        .where(CandidateProfile.user_id == user_id)
        .execution_options(populate_existing=True)
    )
    profile = db.execute(stmt).scalar_one_or_none()
    if profile is None:
        raise NotFoundError("Candidate profile not found.")
    return profile


def _get_candidate_profile_row(db: Session, user_id: UUID) -> CandidateProfile:
    profile = db.execute(
        select(CandidateProfile).where(CandidateProfile.user_id == user_id)
    ).scalar_one_or_none()
    if profile is None:
        raise NotFoundError("Candidate profile not found.")
    return profile


def _to_candidate_full_response(profile: CandidateProfile) -> CandidateFullProfileResponse:
    return CandidateFullProfileResponse(
        id=profile.id,
        user_id=profile.user_id,
        full_name=profile.user.full_name,
        email=profile.user.email,
        headline=profile.headline,
        phone=profile.phone,
        location=profile.location,
        bio=profile.bio,
        linkedin_url=profile.linkedin_url,
        github_url=profile.github_url,
        portfolio_url=profile.portfolio_url,
        educations=[EducationResponse.model_validate(item) for item in profile.educations],
        skills=[SkillResponse.model_validate(item) for item in profile.skills],
        experiences=[ExperienceResponse.model_validate(item) for item in profile.experiences],
        projects=[CandidateProjectResponse.model_validate(item) for item in profile.projects],
        achievements=[AchievementResponse.model_validate(item) for item in profile.achievements],
        resumes=[ResumeResponse.model_validate(item) for item in profile.resumes],
        created_at=profile.created_at,
        updated_at=profile.updated_at,
    )


def get_candidate_profile(db: Session, user_id: UUID) -> CandidateFullProfileResponse:
    return _to_candidate_full_response(_get_candidate_profile_full(db, user_id))


def update_candidate_profile(
    db: Session,
    user: User,
    payload: CandidateProfileUpdate,
) -> CandidateFullProfileResponse:
    profile = _get_candidate_profile_full(db, user.id)
    data = payload.model_dump(exclude_unset=True)
    if "full_name" in data:
        if data["full_name"] is None:
            raise ValidationError("'full_name' cannot be null.")
        profile.user.full_name = data.pop("full_name")

    for key, value in data.items():
        setattr(profile, key, value)

    db.commit()
    return get_candidate_profile(db, user.id)


# --- Education CRUD ---
def add_education(db: Session, user: User, payload: EducationCreate) -> EducationResponse:
    profile = _get_candidate_profile_row(db, user.id)
    item = CandidateEducation(candidate_profile_id=profile.id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return EducationResponse.model_validate(item)


def update_education(
    db: Session,
    user: User,
    education_id: UUID,
    payload: EducationUpdate,
) -> EducationResponse:
    profile = _get_candidate_profile_row(db, user.id)
    item = db.execute(
        select(CandidateEducation).where(
            CandidateEducation.id == education_id,
            CandidateEducation.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Education entry not found.")

    updates = payload.model_dump(exclude_unset=True)
    for field in ("institution", "degree", "is_current"):
        if field in updates and updates[field] is None:
            raise ValidationError(f"'{field}' cannot be null.")
    for key, value in updates.items():
        setattr(item, key, value)
    if item.is_current:
        item.end_date = None
    if item.start_date and item.end_date and item.end_date < item.start_date:
        raise ValidationError("end_date cannot be earlier than start_date.")
    db.commit()
    db.refresh(item)
    return EducationResponse.model_validate(item)


def delete_education(db: Session, user: User, education_id: UUID) -> None:
    profile = _get_candidate_profile_row(db, user.id)
    item = db.execute(
        select(CandidateEducation).where(
            CandidateEducation.id == education_id,
            CandidateEducation.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Education entry not found.")
    db.delete(item)
    db.commit()


# --- Skills CRUD ---
def add_skill(db: Session, user: User, payload: SkillCreate) -> SkillResponse:
    profile = _get_candidate_profile_row(db, user.id)
    normalized = payload.name.strip().lower()
    existing = db.execute(
        select(CandidateSkill).where(
            CandidateSkill.candidate_profile_id == profile.id,
            CandidateSkill.normalized_name == normalized,
        )
    ).scalar_one_or_none()
    if existing is not None:
        raise ConflictError(f"Skill '{payload.name}' already exists in your profile.")

    item = CandidateSkill(
        candidate_profile_id=profile.id,
        name=payload.name,
        normalized_name=normalized,
        proficiency=payload.proficiency,
        years_of_experience=payload.years_of_experience,
    )
    db.add(item)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(f"Skill '{payload.name}' already exists in your profile.") from exc
    db.refresh(item)
    return SkillResponse.model_validate(item)


def update_skill(db: Session, user: User, skill_id: UUID, payload: SkillUpdate) -> SkillResponse:
    profile = _get_candidate_profile_row(db, user.id)
    item = db.execute(
        select(CandidateSkill).where(
            CandidateSkill.id == skill_id,
            CandidateSkill.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Skill not found.")

    updates = payload.model_dump(exclude_unset=True)
    for field in ("name", "proficiency"):
        if field in updates and updates[field] is None:
            raise ValidationError(f"'{field}' cannot be null.")
    if "name" in updates:
        cleaned = updates["name"].strip()
        if not cleaned:
            raise ValidationError("Skill name cannot be blank.")
        item.name = cleaned
        item.normalized_name = cleaned.lower()
    if "proficiency" in updates:
        item.proficiency = updates["proficiency"]
    if "years_of_experience" in updates:
        item.years_of_experience = updates["years_of_experience"]
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("A skill with that name already exists in your profile.") from exc
    db.refresh(item)
    return SkillResponse.model_validate(item)


def delete_skill(db: Session, user: User, skill_id: UUID) -> None:
    profile = _get_candidate_profile_row(db, user.id)
    item = db.execute(
        select(CandidateSkill).where(
            CandidateSkill.id == skill_id,
            CandidateSkill.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Skill not found.")
    db.delete(item)
    db.commit()


# --- Experience CRUD ---
def add_experience(db: Session, user: User, payload: ExperienceCreate) -> ExperienceResponse:
    profile = _get_candidate_profile_row(db, user.id)
    item = CandidateExperience(candidate_profile_id=profile.id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return ExperienceResponse.model_validate(item)


def update_experience(
    db: Session,
    user: User,
    experience_id: UUID,
    payload: ExperienceUpdate,
) -> ExperienceResponse:
    profile = _get_candidate_profile_row(db, user.id)
    item = db.execute(
        select(CandidateExperience).where(
            CandidateExperience.id == experience_id,
            CandidateExperience.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Work experience entry not found.")

    updates = payload.model_dump(exclude_unset=True)
    for field in ("company_name", "job_title", "start_date", "is_current"):
        if field in updates and updates[field] is None:
            raise ValidationError(f"'{field}' cannot be null.")
    for key, value in updates.items():
        setattr(item, key, value)
    if item.is_current:
        item.end_date = None
    if item.end_date and item.end_date < item.start_date:
        raise ValidationError("end_date cannot be earlier than start_date.")
    db.commit()
    db.refresh(item)
    return ExperienceResponse.model_validate(item)


def delete_experience(db: Session, user: User, experience_id: UUID) -> None:
    profile = _get_candidate_profile_row(db, user.id)
    item = db.execute(
        select(CandidateExperience).where(
            CandidateExperience.id == experience_id,
            CandidateExperience.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Work experience entry not found.")
    db.delete(item)
    db.commit()


# --- Candidate Portfolio Projects CRUD ---
def add_candidate_project(
    db: Session,
    user: User,
    payload: CandidateProjectCreate,
) -> CandidateProjectResponse:
    profile = _get_candidate_profile_row(db, user.id)
    item = CandidateProject(candidate_profile_id=profile.id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return CandidateProjectResponse.model_validate(item)


def update_candidate_project(
    db: Session,
    user: User,
    project_id: UUID,
    payload: CandidateProjectUpdate,
) -> CandidateProjectResponse:
    profile = _get_candidate_profile_row(db, user.id)
    item = db.execute(
        select(CandidateProject).where(
            CandidateProject.id == project_id,
            CandidateProject.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Project entry not found.")

    updates = payload.model_dump(exclude_unset=True)
    for field in ("title", "tech_stack"):
        if field in updates and updates[field] is None:
            raise ValidationError(f"'{field}' cannot be null.")
    for key, value in updates.items():
        setattr(item, key, value)
    if item.start_date and item.end_date and item.end_date < item.start_date:
        raise ValidationError("end_date cannot be earlier than start_date.")
    db.commit()
    db.refresh(item)
    return CandidateProjectResponse.model_validate(item)


def delete_candidate_project(db: Session, user: User, project_id: UUID) -> None:
    profile = _get_candidate_profile_row(db, user.id)
    item = db.execute(
        select(CandidateProject).where(
            CandidateProject.id == project_id,
            CandidateProject.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Project entry not found.")
    db.delete(item)
    db.commit()


# --- Achievements CRUD ---
def add_achievement(
    db: Session,
    user: User,
    payload: AchievementCreate,
) -> AchievementResponse:
    profile = _get_candidate_profile_row(db, user.id)
    item = CandidateAchievement(candidate_profile_id=profile.id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return AchievementResponse.model_validate(item)


def update_achievement(
    db: Session,
    user: User,
    achievement_id: UUID,
    payload: AchievementUpdate,
) -> AchievementResponse:
    profile = _get_candidate_profile_row(db, user.id)
    item = db.execute(
        select(CandidateAchievement).where(
            CandidateAchievement.id == achievement_id,
            CandidateAchievement.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Achievement entry not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "title" in updates and updates["title"] is None:
        raise ValidationError("'title' cannot be null.")
    for key, value in updates.items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return AchievementResponse.model_validate(item)


def delete_achievement(db: Session, user: User, achievement_id: UUID) -> None:
    profile = _get_candidate_profile_row(db, user.id)
    item = db.execute(
        select(CandidateAchievement).where(
            CandidateAchievement.id == achievement_id,
            CandidateAchievement.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Achievement entry not found.")
    db.delete(item)
    db.commit()


# --- Resume Management ---
def upload_resume(
    db: Session,
    user: User,
    *,
    filename: str,
    content_type: str | None,
    data: bytes,
    set_primary: bool,
    settings: Settings,
) -> ResumeResponse:
    profile = _get_candidate_profile_row(db, user.id)
    safe_name, canonical_mime = validate_resume_file(filename, content_type, data)
    extracted_text, extraction_status = extract_resume_text(safe_name, data)

    stored = save_bytes(
        settings,
        category="resumes",
        owner_id=str(user.id),
        original_filename=safe_name,
        content_type=canonical_mime,
        data=data,
    )

    if set_primary:
        db.execute(
            update(CandidateResume)
            .where(CandidateResume.candidate_profile_id == profile.id)
            .values(is_primary=False)
        )

    resume = CandidateResume(
        candidate_profile_id=profile.id,
        original_filename=stored.original_filename,
        stored_filename=stored.stored_filename,
        storage_key=stored.storage_key,
        content_type=stored.content_type,
        file_size_bytes=stored.file_size_bytes,
        sha256_hash=stored.sha256_hash,
        is_primary=set_primary,
        extracted_text=extracted_text,
        extraction_status=extraction_status,
    )
    db.add(resume)
    try:
        db.commit()
    except Exception:
        db.rollback()
        delete_stored_file(settings, stored.storage_key)
        raise
    db.refresh(resume)
    return ResumeResponse.model_validate(resume)


def list_candidate_resumes(db: Session, user: User) -> list[ResumeResponse]:
    profile = _get_candidate_profile_row(db, user.id)
    rows = db.execute(
        select(CandidateResume)
        .where(CandidateResume.candidate_profile_id == profile.id)
        .order_by(CandidateResume.created_at.desc())
    ).scalars().all()
    return [ResumeResponse.model_validate(row) for row in rows]


def set_primary_resume(db: Session, user: User, resume_id: UUID) -> ResumeResponse:
    profile = _get_candidate_profile_row(db, user.id)
    resume = db.execute(
        select(CandidateResume).where(
            CandidateResume.id == resume_id,
            CandidateResume.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if resume is None:
        raise NotFoundError("Resume not found.")

    db.execute(
        update(CandidateResume)
        .where(CandidateResume.candidate_profile_id == profile.id)
        .values(is_primary=False)
    )
    resume.is_primary = True
    db.commit()
    db.refresh(resume)
    return ResumeResponse.model_validate(resume)


def delete_resume(
    db: Session,
    user: User,
    resume_id: UUID,
    settings: Settings,
) -> None:
    profile = _get_candidate_profile_row(db, user.id)
    resume = db.execute(
        select(CandidateResume).where(
            CandidateResume.id == resume_id,
            CandidateResume.candidate_profile_id == profile.id,
        )
    ).scalar_one_or_none()
    if resume is None:
        raise NotFoundError("Resume not found.")
    storage_key = resume.storage_key
    was_primary = resume.is_primary
    db.delete(resume)
    db.flush()
    if was_primary:
        replacement = db.execute(
            select(CandidateResume)
            .where(CandidateResume.candidate_profile_id == profile.id)
            .order_by(CandidateResume.created_at.desc())
            .limit(1)
        ).scalar_one_or_none()
        if replacement is not None:
            replacement.is_primary = True
    db.commit()
    delete_stored_file(settings, storage_key)


def get_resume_download(
    db: Session,
    requester: User,
    resume_id: UUID,
    settings: Settings,
) -> tuple[CandidateResume, bytes]:
    """Authorize and return a resume file for its owner, an admin, or an approved recruiter whose owned job application explicitly references this resume."""
    from app.models.application import JobApplication
    from app.models.enums import RecruiterApprovalStatus, UserRole
    from app.models.job import Job

    resume = db.execute(
        select(CandidateResume)
        .options(selectinload(CandidateResume.candidate_profile))
        .where(CandidateResume.id == resume_id)
    ).scalar_one_or_none()
    if resume is None:
        raise NotFoundError("Resume not found.")

    owner_user_id = resume.candidate_profile.user_id
    allowed = requester.id == owner_user_id or requester.role == UserRole.ADMIN
    if not allowed and requester.role == UserRole.RECRUITER:
        is_approved = (
            requester.recruiter_profile is not None
            and requester.recruiter_profile.approval_status == RecruiterApprovalStatus.APPROVED
        )
        if is_approved:
            match = db.execute(
                select(JobApplication.id)
                .join(Job, Job.id == JobApplication.job_id)
                .where(
                    Job.recruiter_user_id == requester.id,
                    JobApplication.resume_id == resume.id,
                )
                .limit(1)
            ).scalar_one_or_none()
            allowed = match is not None

    if not allowed:
        raise AuthorizationError("You are not authorized to download this resume.")

    try:
        content = read_stored_bytes(settings, resume.storage_key)
    except FileNotFoundError as exc:
        raise NotFoundError("Resume file is missing from storage.") from exc
    return resume, content


# --- Recruiter Profile ---
def _to_recruiter_full_response(profile: RecruiterProfile) -> RecruiterFullProfileResponse:
    return RecruiterFullProfileResponse(
        id=profile.id,
        user_id=profile.user_id,
        full_name=profile.user.full_name,
        email=profile.user.email,
        company_name=profile.company_name,
        job_title=profile.job_title,
        phone=profile.phone,
        company_description=profile.company_description,
        industry=profile.industry,
        company_website=profile.company_website,
        company_size=profile.company_size,
        company_location=profile.company_location,
        contact_email=profile.contact_email,
        contact_phone=profile.contact_phone,
        approval_status=profile.approval_status,
        reviewed_at=profile.reviewed_at,
        review_note=profile.review_note,
        created_at=profile.created_at,
        updated_at=profile.updated_at,
    )


def get_recruiter_profile(db: Session, user_id: UUID) -> RecruiterFullProfileResponse:
    profile = db.execute(
        select(RecruiterProfile)
        .options(selectinload(RecruiterProfile.user))
        .where(RecruiterProfile.user_id == user_id)
    ).scalar_one_or_none()
    if profile is None:
        raise NotFoundError("Recruiter profile not found.")
    return _to_recruiter_full_response(profile)


def update_recruiter_profile(
    db: Session,
    user: User,
    payload: RecruiterProfileUpdate,
) -> RecruiterFullProfileResponse:
    profile = db.execute(
        select(RecruiterProfile)
        .options(selectinload(RecruiterProfile.user))
        .where(RecruiterProfile.user_id == user.id)
    ).scalar_one_or_none()
    if profile is None:
        raise NotFoundError("Recruiter profile not found.")

    data = payload.model_dump(exclude_unset=True)
    if "full_name" in data:
        if data["full_name"] is None:
            raise ValidationError("'full_name' cannot be null.")
        profile.user.full_name = data.pop("full_name")

    if "company_name" in data and data["company_name"] is None:
        raise ValidationError("'company_name' cannot be null.")

    for key, value in data.items():
        setattr(profile, key, value)

    db.commit()
    db.refresh(profile)
    return _to_recruiter_full_response(profile)
