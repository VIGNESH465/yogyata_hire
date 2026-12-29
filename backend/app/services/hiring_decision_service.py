"""Phase 9 service logic for consolidated review packets and hiring decisions."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.application import ApplicationStatusHistory, JobApplication
from app.models.assessment import Assessment, AssessmentAssignment
from app.models.candidate_profile import CandidateProfile, CandidateProject, CandidateSkill
from app.core.config import Settings, get_settings
from app.models.enums import (
    ApplicationStatus,
    HiringDecisionType,
    NotificationEventType,
    RecruiterApprovalStatus,
    UserRole,
)
from app.models.hiring_decision import HiringDecision
from app.models.job import Job
from app.models.offer import Offer
from app.models.project import (
    ProjectCandidateAssignment,
    ProjectEvaluation,
    ProjectSubmission,
)
from app.models.screening import ResumeScreening
from app.models.user import User
from app.schemas.application import ApplicationStatusHistoryResponse
from app.schemas.assessment import (
    AnswerRecruiterResponse,
    AssignmentRecruiterResponse,
)
from app.schemas.hiring_decision import (
    AssessmentSummaryItem,
    CandidateProfileSummary,
    CandidateProjectSummary,
    CandidateReviewPacketResponse,
    CandidateSkillSummary,
    HiringDecisionCandidateResponse,
    HiringDecisionCreate,
    HiringDecisionResponse,
    OfferSummary,
    PipelineSummaryResponse,
)
from app.schemas.project import ProjectEvaluationResponse
from app.schemas.screening import ResumeScreeningResponse
from app.services.application_service import (
    TERMINAL_STATUSES,
    record_status_transition,
    validate_recruiter_status_transition,
)
from app.services.exceptions import AuthorizationError, ConflictError, NotFoundError
from app.services.notification_service import create_notification

_DECISION_TO_APP_STATUS: dict[HiringDecisionType, ApplicationStatus | None] = {
    HiringDecisionType.SHORTLIST: ApplicationStatus.SHORTLISTED,
    HiringDecisionType.MOVE_TO_ASSESSMENT: ApplicationStatus.ASSESSMENT,
    HiringDecisionType.MOVE_TO_PROJECT: ApplicationStatus.PROJECT_EVALUATION,
    HiringDecisionType.SELECT: ApplicationStatus.SELECTED,
    HiringDecisionType.REJECT: ApplicationStatus.REJECTED,
    HiringDecisionType.HOLD: None,  # Keep current pipeline stage; no candidate notification
}


def _assert_approved_recruiter(user: User) -> None:
    if user.role != UserRole.RECRUITER:
        raise AuthorizationError("Recruiter access is required.")
    profile = user.recruiter_profile
    if profile is None or profile.approval_status != RecruiterApprovalStatus.APPROVED:
        raise AuthorizationError("Recruiter account must be approved by an administrator.")


def _load_application_for_access(
    db: Session,
    application_id: UUID,
    viewer: User,
    *,
    allow_admin: bool = True,
    for_update: bool = False,
) -> JobApplication:
    stmt = (
        select(JobApplication)
        .options(
            selectinload(JobApplication.job).selectinload(Job.recruiter_profile),
            selectinload(JobApplication.candidate),
        )
        .execution_options(populate_existing=True)
        .where(JobApplication.id == application_id)
    )
    if for_update:
        stmt = stmt.with_for_update()

    application = db.execute(stmt).scalar_one_or_none()
    if application is None:
        raise NotFoundError("Application not found.")

    if allow_admin and viewer.role == UserRole.ADMIN:
        return application
    _assert_approved_recruiter(viewer)
    if application.job.recruiter_user_id != viewer.id:
        raise AuthorizationError("You do not have permission to access this application.")
    return application


def _get_job_for_access(db: Session, job_id: UUID, viewer: User) -> Job:
    job = db.execute(select(Job).where(Job.id == job_id)).scalar_one_or_none()
    if job is None:
        raise NotFoundError("Job posting not found.")
    if viewer.role == UserRole.ADMIN:
        return job
    _assert_approved_recruiter(viewer)
    if job.recruiter_user_id != viewer.id:
        raise AuthorizationError("You do not own this job posting.")
    return job


def _build_candidate_profile_summary(
    db: Session, candidate_user_id: UUID
) -> CandidateProfileSummary | None:
    profile = db.execute(
        select(CandidateProfile).where(CandidateProfile.user_id == candidate_user_id)
    ).scalar_one_or_none()
    if profile is None:
        return None

    skills = (
        db.execute(
            select(CandidateSkill)
            .where(CandidateSkill.candidate_profile_id == profile.id)
            .order_by(CandidateSkill.name.asc(), CandidateSkill.id.asc())
        )
        .scalars()
        .all()
    )
    projects = (
        db.execute(
            select(CandidateProject)
            .where(CandidateProject.candidate_profile_id == profile.id)
            .order_by(CandidateProject.created_at.desc(), CandidateProject.id.desc())
        )
        .scalars()
        .all()
    )
    return CandidateProfileSummary(
        headline=profile.headline,
        location=profile.location,
        bio=profile.bio,
        linkedin_url=profile.linkedin_url,
        github_url=profile.github_url,
        portfolio_url=profile.portfolio_url,
        skills=[CandidateSkillSummary.model_validate(s) for s in skills],
        projects=[CandidateProjectSummary.model_validate(p) for p in projects],
    )


def get_candidate_review_packet(
    db: Session,
    viewer: User,
    application_id: UUID,
) -> CandidateReviewPacketResponse:
    application = _load_application_for_access(db, application_id, viewer, allow_admin=True)

    status_history = (
        db.execute(
            select(ApplicationStatusHistory)
            .where(ApplicationStatusHistory.application_id == application_id)
            .order_by(ApplicationStatusHistory.created_at.desc(), ApplicationStatusHistory.id.desc())
        )
        .scalars()
        .all()
    )

    screenings = (
        db.execute(
            select(ResumeScreening)
            .where(ResumeScreening.application_id == application_id)
            .order_by(ResumeScreening.created_at.desc(), ResumeScreening.id.desc())
        )
        .scalars()
        .all()
    )

    assignments = (
        db.execute(
            select(AssessmentAssignment)
            .options(
                selectinload(AssessmentAssignment.assessment).selectinload(Assessment.questions),
                selectinload(AssessmentAssignment.candidate),
                selectinload(AssessmentAssignment.answers),
            )
            .where(AssessmentAssignment.application_id == application_id)
            .order_by(AssessmentAssignment.created_at.desc(), AssessmentAssignment.id.desc())
        )
        .scalars()
        .all()
    )

    assessment_responses = [
        AssignmentRecruiterResponse(
            id=a.id,
            assessment_id=a.assessment_id,
            assessment_title=a.assessment.title,
            application_id=a.application_id,
            candidate_user_id=a.candidate_user_id,
            candidate_name=a.candidate.full_name if a.candidate else None,
            candidate_email=a.candidate.email if a.candidate else None,
            status=a.status,
            deadline=a.deadline,
            started_at=a.started_at,
            submitted_at=a.submitted_at,
            evaluated_at=a.evaluated_at,
            auto_score=a.auto_score,
            manual_score=a.manual_score,
            total_score=a.total_score,
            max_score=a.max_score,
            percentage=a.percentage,
            passed=a.passed,
            answers=[AnswerRecruiterResponse.model_validate(ans) for ans in a.answers],
            created_at=a.created_at,
            updated_at=a.updated_at,
        )
        for a in assignments
    ]
    assessment_summaries = [
        AssessmentSummaryItem(
            id=a.id,
            assessment_id=a.assessment_id,
            assessment_title=a.assessment.title,
            status=a.status,
            total_score=a.total_score,
            max_score=a.max_score,
            percentage=a.percentage,
            passed=a.passed,
            submitted_at=a.submitted_at,
            evaluated_at=a.evaluated_at,
        )
        for a in assignments
    ]

    evaluations = (
        db.execute(
            select(ProjectEvaluation)
            .join(ProjectSubmission, ProjectSubmission.id == ProjectEvaluation.submission_id)
            .join(
                ProjectCandidateAssignment,
                ProjectCandidateAssignment.id == ProjectSubmission.candidate_assignment_id,
            )
            .where(ProjectCandidateAssignment.application_id == application_id)
            .order_by(ProjectEvaluation.created_at.desc(), ProjectEvaluation.id.desc())
        )
        .scalars()
        .all()
    )

    decisions = (
        db.execute(
            select(HiringDecision)
            .where(HiringDecision.application_id == application_id)
            .order_by(HiringDecision.created_at.desc(), HiringDecision.id.desc())
        )
        .scalars()
        .all()
    )

    latest_offer_row = (
        db.execute(
            select(Offer)
            .where(Offer.application_id == application_id)
            .order_by(Offer.created_at.desc(), Offer.id.desc())
            .limit(1)
        )
        .scalar_one_or_none()
    )

    return CandidateReviewPacketResponse(
        application_id=application.id,
        job_id=application.job_id,
        job_title=application.job.title,
        candidate_user_id=application.candidate_user_id,
        candidate_name=application.candidate.full_name,
        candidate_email=application.candidate.email,
        application_status=application.status,
        resume_id=application.resume_id,
        cover_letter=application.cover_letter,
        applied_at=application.applied_at,
        candidate_profile=_build_candidate_profile_summary(db, application.candidate_user_id),
        status_history=[
            ApplicationStatusHistoryResponse.model_validate(h) for h in status_history
        ],
        screenings=[ResumeScreeningResponse.model_validate(s) for s in screenings],
        assessments=assessment_responses,
        assessment_summaries=assessment_summaries,
        project_evaluations=[ProjectEvaluationResponse.model_validate(e) for e in evaluations],
        latest_offer=(
            OfferSummary.model_validate(latest_offer_row) if latest_offer_row is not None else None
        ),
        decisions=[HiringDecisionResponse.model_validate(d) for d in decisions],
    )


def record_hiring_decision(
    db: Session,
    recruiter: User,
    application_id: UUID,
    payload: HiringDecisionCreate,
    settings: Settings | None = None,
) -> HiringDecisionResponse:
    active_settings = settings or get_settings()
    # Lock the JobApplication row to serialize concurrent hiring decisions.
    application = _load_application_for_access(
        db,
        application_id,
        recruiter,
        allow_admin=False,
        for_update=True,
    )

    # Block ALL decisions (including HOLD) on terminal applications.
    if application.status in TERMINAL_STATUSES:
        raise ConflictError(
            f"Cannot record a hiring decision on an application in terminal '{application.status.value}' status."
        )

    previous_status = application.status.value
    target_status = _DECISION_TO_APP_STATUS[payload.decision]
    new_status = previous_status

    if target_status is not None:
        # Enforces Phase 5 transition rules and rejects duplicate/no-op decisions with 409.
        validate_recruiter_status_transition(application.status, target_status)
        # Never leak recruiter-only reason or internal_notes into candidate-visible status history.
        record_status_transition(
            db,
            application=application,
            to_status=target_status,
            changed_by_user_id=recruiter.id,
            note=f"Application status updated to '{target_status.value}'.",
        )
        new_status = target_status.value

    decision = HiringDecision(
        application_id=application.id,
        decided_by_user_id=recruiter.id,
        decision=payload.decision,
        previous_application_status=previous_status,
        new_application_status=new_status,
        reason=payload.reason,
        feedback=payload.feedback,
        internal_notes=payload.internal_notes,
    )
    db.add(decision)

    # HOLD decisions do not change status and must not notify candidates.
    if target_status is not None:
        create_notification(
            db,
            recipient_user_id=application.candidate_user_id,
            event_type=NotificationEventType.HIRING_DECISION_UPDATED,
            title="Hiring update on your application",
            message=(
                f"Your application for '{application.job.title}' "
                f"has been updated to '{new_status}'."
            ),
            entity_type="application",
            entity_id=application.id,
        )

    # External email delivery is temporarily disabled for the MVP (in-app notifications preserved).
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(decision)
    return HiringDecisionResponse.model_validate(decision)


def list_decision_history(
    db: Session,
    viewer: User,
    application_id: UUID,
    *,
    decision_filter: HiringDecisionType | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[HiringDecisionResponse], int]:
    _load_application_for_access(db, application_id, viewer, allow_admin=True)
    filters = [HiringDecision.application_id == application_id]
    if decision_filter is not None:
        filters.append(HiringDecision.decision == decision_filter)

    total = db.execute(select(func.count(HiringDecision.id)).where(*filters)).scalar_one() or 0
    rows = (
        db.execute(
            select(HiringDecision)
            .where(*filters)
            .order_by(HiringDecision.created_at.desc(), HiringDecision.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return [HiringDecisionResponse.model_validate(r) for r in rows], total


def list_job_decisions(
    db: Session,
    viewer: User,
    job_id: UUID,
    *,
    decision_filter: HiringDecisionType | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[HiringDecisionResponse], int]:
    _get_job_for_access(db, job_id, viewer)
    filters = [JobApplication.job_id == job_id]
    if decision_filter is not None:
        filters.append(HiringDecision.decision == decision_filter)

    total = (
        db.execute(
            select(func.count(HiringDecision.id))
            .join(JobApplication, JobApplication.id == HiringDecision.application_id)
            .where(*filters)
        ).scalar_one()
        or 0
    )
    rows = (
        db.execute(
            select(HiringDecision)
            .join(JobApplication, JobApplication.id == HiringDecision.application_id)
            .where(*filters)
            .order_by(HiringDecision.created_at.desc(), HiringDecision.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return [HiringDecisionResponse.model_validate(r) for r in rows], total


def get_decision_detail(
    db: Session,
    viewer: User,
    decision_id: UUID,
) -> HiringDecisionResponse:
    decision = db.execute(
        select(HiringDecision)
        .options(
            selectinload(HiringDecision.application)
            .selectinload(JobApplication.job)
        )
        .where(HiringDecision.id == decision_id)
    ).scalar_one_or_none()
    if decision is None:
        raise NotFoundError("Hiring decision not found.")

    if viewer.role == UserRole.ADMIN:
        return HiringDecisionResponse.model_validate(decision)
    _assert_approved_recruiter(viewer)
    if decision.application.job.recruiter_user_id != viewer.id:
        raise AuthorizationError("You do not have permission to access this hiring decision.")
    return HiringDecisionResponse.model_validate(decision)


def get_job_pipeline_summary(
    db: Session,
    viewer: User,
    job_id: UUID,
) -> PipelineSummaryResponse:
    job = _get_job_for_access(db, job_id, viewer)

    app_counts_rows = db.execute(
        select(JobApplication.status, func.count(JobApplication.id))
        .where(JobApplication.job_id == job_id)
        .group_by(JobApplication.status)
    ).all()
    applications_by_status = {status.value: 0 for status in ApplicationStatus}
    for app_status, count in app_counts_rows:
        applications_by_status[app_status.value] = int(count)

    decision_counts_rows = db.execute(
        select(HiringDecision.decision, func.count(HiringDecision.id))
        .join(JobApplication, JobApplication.id == HiringDecision.application_id)
        .where(JobApplication.job_id == job_id)
        .group_by(HiringDecision.decision)
    ).all()
    decisions_by_type = {dec.value: 0 for dec in HiringDecisionType}
    for dec_type, count in decision_counts_rows:
        decisions_by_type[dec_type.value] = int(count)

    return PipelineSummaryResponse(
        job_id=job.id,
        job_title=job.title,
        total_applications=sum(applications_by_status.values()),
        applications_by_status=applications_by_status,
        total_decisions=sum(decisions_by_type.values()),
        decisions_by_type=decisions_by_type,
    )


def list_candidate_decision_history(
    db: Session,
    candidate: User,
    application_id: UUID,
    *,
    decision_filter: HiringDecisionType | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[HiringDecisionCandidateResponse], int]:
    application = db.execute(
        select(JobApplication).where(JobApplication.id == application_id)
    ).scalar_one_or_none()
    if application is None:
        raise NotFoundError("Application not found.")
    if application.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have permission to access these hiring decisions.")

    # Internal HOLD decisions are never exposed to candidates.
    if decision_filter == HiringDecisionType.HOLD:
        return [], 0

    filters = [
        HiringDecision.application_id == application_id,
        HiringDecision.decision != HiringDecisionType.HOLD,
    ]
    if decision_filter is not None:
        filters.append(HiringDecision.decision == decision_filter)

    total = db.execute(select(func.count(HiringDecision.id)).where(*filters)).scalar_one() or 0
    rows = (
        db.execute(
            select(HiringDecision)
            .where(*filters)
            .order_by(HiringDecision.created_at.desc(), HiringDecision.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return [HiringDecisionCandidateResponse.model_validate(r) for r in rows], total
