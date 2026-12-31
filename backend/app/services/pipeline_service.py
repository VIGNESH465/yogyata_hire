"""Service layer for the end-to-end automated AI hiring pipeline."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings
from app.models.application import JobApplication
from app.models.enums import (
    AIProcessingStatus,
    ApplicationStatus,
    HiringDecisionType,
    NotificationEventType,
    OfferStatus,
    RecruiterApprovalStatus,
    UserRole,
)
from app.models.hiring_decision import HiringDecision
from app.models.job import Job
from app.models.offer import Offer, OfferHistory
from app.models.pipeline import InterviewPipeline
from app.models.screening import ResumeScreening
from app.models.user import User
from app.schemas.pipeline import (
    PipelineAssessmentSubmitRequest,
    PipelineCandidateResponse,
    PipelineDebugSubmitRequest,
    PipelineQuestionCandidate,
    PipelineQuestionRecruiter,
    PipelineRecruiterDecisionRequest,
    PipelineRecruiterResponse,
    PipelineTabSwitchResponse,
)
from app.services.ai.pipeline_ai import (
    evaluate_debug_submission,
    extract_resume_highlights,
    generate_candidate_assessment,
    generate_debug_challenge,
    generate_hr_decision_message,
)
from app.services.application_service import (
    TERMINAL_STATUSES,
    record_status_transition,
)
from app.services.exceptions import (
    AuthorizationError,
    ConflictError,
    ExternalServiceError,
    NotFoundError,
    ServiceUnavailableError,
    ValidationError,
)
from app.services.notification_service import create_notification
from app.services.screening_service import (
    _get_candidate_profile_with_details,
    _resolve_attached_resume_and_text,
    _run_llm_screening,
    _run_rule_based_screening,
)
from app.utils.datetime_utils import ensure_utc, utc_now

SCREENING_WAIT_SECONDS = 35
RESUME_ELIGIBILITY_CUTOFF = 60.0
ASSESSMENT_DURATION_MINUTES = 25
ASSESSMENT_PASSING_SCORE = 80.0
DEBUG_DURATION_MINUTES = 50
DEBUG_PASSING_SCORE = 85.0
MAX_TAB_SWITCHES = 1
OFFER_EXPIRY_HOURS = 24


def compute_vacancy_cutoff(openings_count: int) -> float:
    """Dynamic eligibility cutoff based on role vacancies (more vacancies -> lower cutoff)."""
    count = max(1, int(openings_count or 1))
    if count >= 5:
        return 70.0
    if count >= 3:
        return 75.0
    if count == 2:
        return 80.0
    return 85.0


def _load_application(db: Session, application_id: UUID) -> JobApplication:
    app = db.execute(
        select(JobApplication)
        .options(
            selectinload(JobApplication.job).selectinload(Job.recruiter_profile),
            selectinload(JobApplication.candidate),
        )
        .where(JobApplication.id == application_id)
    ).scalar_one_or_none()
    if app is None:
        raise NotFoundError("Application not found.")
    return app


def _assert_candidate_owner(app: JobApplication, candidate: User) -> None:
    if app.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have access to this application pipeline.")


def _assert_recruiter_or_admin(app: JobApplication, viewer: User) -> None:
    if viewer.role == UserRole.ADMIN:
        return
    if viewer.role != UserRole.RECRUITER:
        raise AuthorizationError("Recruiter access is required.")
    profile = viewer.recruiter_profile
    if profile is None or profile.approval_status != RecruiterApprovalStatus.APPROVED:
        raise AuthorizationError("Recruiter account must be approved by an administrator.")
    if app.job.recruiter_user_id != viewer.id:
        raise AuthorizationError("You do not have permission to access this application.")


def _get_existing_pipeline(db: Session, application_id: UUID) -> InterviewPipeline | None:
    return db.execute(
        select(InterviewPipeline)
        .where(InterviewPipeline.application_id == application_id)
        .execution_options(populate_existing=True)
    ).scalar_one_or_none()


def _get_latest_offer(db: Session, application_id: UUID) -> Offer | None:
    return db.execute(
        select(Offer)
        .where(Offer.application_id == application_id)
        .order_by(Offer.created_at.desc(), Offer.id.desc())
        .limit(1)
    ).scalar_one_or_none()


def _seconds_until(target_dt, now=None) -> int:
    if target_dt is None:
        return 0
    ref = now or utc_now()
    diff = (ensure_utc(target_dt) - ref).total_seconds()
    return max(0, int(diff + 0.999)) if diff > 0 else 0


def _assessment_seconds_remaining(pipeline: InterviewPipeline) -> int | None:
    if pipeline.assessment_started_at is None or pipeline.assessment_submitted_at is not None:
        return None
    expires_at = ensure_utc(pipeline.assessment_started_at) + timedelta(
        minutes=pipeline.assessment_duration_minutes
    )
    return _seconds_until(expires_at)


def _debug_seconds_remaining(pipeline: InterviewPipeline) -> int | None:
    if pipeline.debug_started_at is None or pipeline.debug_submitted_at is not None:
        return None
    expires_at = ensure_utc(pipeline.debug_started_at) + timedelta(
        minutes=pipeline.debug_duration_minutes
    )
    return _seconds_until(expires_at)


def _build_candidate_response(
    db: Session,
    pipeline: InterviewPipeline,
    app: JobApplication,
) -> PipelineCandidateResponse:
    now = utc_now()
    company_name = (
        app.job.recruiter_profile.company_name
        if app.job and app.job.recruiter_profile
        else None
    )
    latest_offer = _get_latest_offer(db, app.id)

    # Reveal questions only once the candidate starts the assessment (never leak answer keys)
    candidate_qs: list[PipelineQuestionCandidate] = []
    if pipeline.assessment_started_at is not None or pipeline.assessment_submitted_at is not None:
        for q in (pipeline.assessment_questions or []):
            candidate_qs.append(
                PipelineQuestionCandidate(
                    id=str(q["id"]),
                    category=str(q.get("category", "Technical")),
                    source="resume" if q.get("source") == "resume" else "role",
                    prompt=str(q["prompt"]),
                    options=[str(o) for o in (q.get("options") or [])],
                    points=float(q.get("points", 10.0)),
                )
            )

    # Hide debug starter code until candidate clicks Start Debugging
    show_debug_code = (
        pipeline.debug_started_at is not None or pipeline.debug_submitted_at is not None
    )

    return PipelineCandidateResponse(
        id=pipeline.id,
        application_id=pipeline.application_id,
        job_id=pipeline.job_id,
        job_title=app.job.title,
        company_name=company_name,
        vacancies_count=int(app.job.openings_count or 1),
        stage=pipeline.stage,
        provider=pipeline.provider,
        screening_started_at=pipeline.screening_started_at,
        screening_ready_at=pipeline.screening_ready_at,
        screening_seconds_remaining=_seconds_until(pipeline.screening_ready_at, now),
        resume_score=pipeline.resume_score,
        resume_cutoff=RESUME_ELIGIBILITY_CUTOFF,
        resume_eligible=pipeline.resume_eligible,
        resume_summary=pipeline.resume_summary,
        matching_skills=list(pipeline.matching_skills or []),
        missing_skills=list(pipeline.missing_skills or []),
        resume_highlights=list(pipeline.resume_highlights or []),
        assessment_duration_minutes=pipeline.assessment_duration_minutes,
        assessment_passing_score=pipeline.assessment_passing_score,
        assessment_started_at=pipeline.assessment_started_at,
        assessment_submitted_at=pipeline.assessment_submitted_at,
        assessment_seconds_remaining=_assessment_seconds_remaining(pipeline),
        assessment_score=pipeline.assessment_score,
        assessment_passed=pipeline.assessment_passed,
        assessment_tab_switches=int(pipeline.assessment_tab_switches or 0),
        max_tab_switches=MAX_TAB_SWITCHES,
        assessment_auto_submitted_reason=pipeline.assessment_auto_submitted_reason,
        assessment_questions=candidate_qs,
        assessment_question_count=len(pipeline.assessment_questions or []),
        debug_project_title=pipeline.debug_project_title,
        debug_project_overview=pipeline.debug_project_overview,
        debug_problem_description=pipeline.debug_problem_description,
        debug_language=pipeline.debug_language,
        debug_starter_code=pipeline.debug_starter_code if show_debug_code else None,
        debug_hints=list(pipeline.debug_hints or []) if show_debug_code else [],
        debug_candidate_code=pipeline.debug_candidate_code,
        debug_duration_minutes=pipeline.debug_duration_minutes,
        debug_passing_score=pipeline.debug_passing_score,
        debug_started_at=pipeline.debug_started_at,
        debug_submitted_at=pipeline.debug_submitted_at,
        debug_seconds_remaining=_debug_seconds_remaining(pipeline),
        debug_score=pipeline.debug_score,
        debug_passed=pipeline.debug_passed,
        debug_feedback=pipeline.debug_feedback,
        debug_evaluation_details=dict(pipeline.debug_evaluation_details or {}),
        debug_tab_switches=int(pipeline.debug_tab_switches or 0),
        debug_auto_submitted_reason=pipeline.debug_auto_submitted_reason,
        vacancies_snapshot=pipeline.vacancies_snapshot or int(app.job.openings_count or 1),
        final_cutoff_percentage=pipeline.final_cutoff_percentage or compute_vacancy_cutoff(app.job.openings_count),
        final_overall_score=pipeline.final_overall_score,
        final_cleared=pipeline.final_cleared,
        final_result_message=pipeline.final_result_message,
        final_evaluated_at=pipeline.final_evaluated_at,
        recruiter_decision=pipeline.recruiter_decision,
        hr_message=pipeline.hr_message,
        recruiter_decided_at=pipeline.recruiter_decided_at,
        offer_id=latest_offer.id if latest_offer else pipeline.offer_id,
        offer_status=latest_offer.status.value if latest_offer else None,
        offer_expires_at=latest_offer.expires_at if latest_offer else None,
        created_at=pipeline.created_at,
        updated_at=pipeline.updated_at,
    )


def _build_recruiter_response(
    db: Session,
    pipeline: InterviewPipeline,
    app: JobApplication,
) -> PipelineRecruiterResponse:
    base = _build_candidate_response(db, pipeline, app)
    answer_map = {str(a.get("question_id")): a for a in (pipeline.assessment_answers or [])}
    full_qs: list[PipelineQuestionRecruiter] = []
    for q in (pipeline.assessment_questions or []):
        qid = str(q["id"])
        ans = answer_map.get(qid, {})
        full_qs.append(
            PipelineQuestionRecruiter(
                id=qid,
                category=str(q.get("category", "Technical")),
                source="resume" if q.get("source") == "resume" else "role",
                prompt=str(q["prompt"]),
                options=[str(o) for o in (q.get("options") or [])],
                points=float(q.get("points", 10.0)),
                correct_answer=str(q.get("correct_answer", "")),
                explanation=q.get("explanation"),
                selected_answer=ans.get("selected_answer"),
                is_correct=ans.get("is_correct"),
                points_awarded=ans.get("points_awarded"),
            )
        )

    data = base.model_dump()
    # Always show starter code in recruiter view (for PDF export even if candidate hasn't started)
    data["debug_starter_code"] = pipeline.debug_starter_code
    data["debug_hints"] = list(pipeline.debug_hints or [])
    return PipelineRecruiterResponse(
        **data,
        candidate_user_id=app.candidate_user_id,
        candidate_name=app.candidate.full_name,
        candidate_email=app.candidate.email,
        assessment_questions_full=full_qs,
        debug_expected_solution=pipeline.debug_expected_solution,
    )


def initialize_and_screen_pipeline(
    db: Session,
    app: JobApplication,
    settings: Settings,
    *,
    force_rescreen: bool = False,
) -> InterviewPipeline:
    """Create (or re-run screening on) an application's automated pipeline with 35s timer."""
    now = utc_now()
    pipeline = _get_existing_pipeline(db, app.id)
    if pipeline is None:
        pipeline = InterviewPipeline(
            application_id=app.id,
            job_id=app.job_id,
            candidate_user_id=app.candidate_user_id,
            stage="screening_pending",
            screening_started_at=now,
            screening_ready_at=now + timedelta(seconds=SCREENING_WAIT_SECONDS),
        )
        db.add(pipeline)
        db.flush()
    elif not force_rescreen and pipeline.resume_score is not None:
        return pipeline
    else:
        # Reset screening + timer on resume update
        pipeline.screening_started_at = now
        pipeline.screening_ready_at = now + timedelta(seconds=SCREENING_WAIT_SECONDS)
        pipeline.stage = "screening_pending"

    profile = _get_candidate_profile_with_details(db, app.candidate_user_id)
    resume, resume_text = _resolve_attached_resume_and_text(db, app, settings)
    profile_skills = [s.name.strip() for s in (profile.skills if profile else []) if s.name.strip()]
    project_titles = [p.title.strip() for p in (profile.projects if profile else []) if p.title.strip()]
    highlights = extract_resume_highlights(resume_text, profile_skills, project_titles)

    provider = "rule_based"
    model_name = "deterministic-matcher-v1"
    validated = None

    if settings.ai_provider in {"openai", "gemini"} and settings.ai_is_configured:
        try:
            provider, model_name, validated = _run_llm_screening(
                settings, app.job, profile, resume_text
            )
        except (ServiceUnavailableError, ExternalServiceError):
            validated = None

    if validated is None:
        provider = "rule_based"
        model_name = "deterministic-matcher-v1"
        validated = _run_rule_based_screening(app.job, profile, resume_text)

    resume_score = round(float(validated.overall_score), 2)

    # Also explicitly check job responsibilities & requirements terms against resume text
    import re as _re

    resp_req_text = " ".join(filter(None, [app.job.requirements or "", app.job.responsibilities or ""]))
    if resp_req_text.strip():
        _stopwords = {
            "with", "from", "that", "this", "have", "will", "your", "into", "using", "about",
            "must", "should", "able", "work", "team", "role", "good", "strong", "skills", "experience",
            "years", "year", "knowledge", "understanding", "ability", "including", "ensure", "build",
            "develop", "maintain", "support", "across", "other", "more", "than", "their", "them",
        }
        tokens = list(dict.fromkeys(
            w for w in _re.findall(r"[a-zA-Z0-9+#.]{4,}", resp_req_text.lower())
            if w not in _stopwords
        ))[:25]
        if tokens:
            haystack = f"{resume_text} {' '.join(profile_skills)} {' '.join(project_titles)}".lower()
            matched_tokens = [t for t in tokens if t in haystack]
            rr_score = round((len(matched_tokens) / len(tokens)) * 100.0, 2)
            # Blend 70% base screening score + 30% responsibilities/requirements alignment
            resume_score = round(resume_score * 0.70 + rr_score * 0.30, 2)

    is_eligible = resume_score >= RESUME_ELIGIBILITY_CUTOFF

    pipeline.provider = provider
    pipeline.model_name = model_name
    pipeline.resume_score = resume_score
    pipeline.resume_eligible = is_eligible
    pipeline.resume_summary = validated.recommendation_summary
    pipeline.matching_skills = list(validated.matching_skills or [])
    pipeline.missing_skills = list(validated.missing_skills or [])
    pipeline.resume_highlights = highlights

    # Also persist a standard ResumeScreening record so existing recruiter screening views stay in sync
    db.add(
        ResumeScreening(
            application_id=app.id,
            job_id=app.job_id,
            candidate_user_id=app.candidate_user_id,
            resume_id=resume.id if resume else None,
            triggered_by_user_id=None,
            provider=provider,
            model_name=model_name,
            status=AIProcessingStatus.COMPLETED,
            overall_score=resume_score,
            skills_score=validated.skills_score,
            experience_score=validated.experience_score,
            education_score=validated.education_score,
            matching_skills=list(validated.matching_skills or []),
            missing_skills=list(validated.missing_skills or []),
            extracted_data=validated.extracted_data.model_dump(),
            score_breakdown=dict(validated.score_breakdown or {}),
            recommendation_summary=validated.recommendation_summary,
        )
    )

    if is_eligible:
        # Generate fresh, unique per-candidate assessment questions (never reused)
        q_provider, q_model, questions = generate_candidate_assessment(
            settings,
            job_title=app.job.title,
            job_description=app.job.description,
            required_skills=list(app.job.required_skills or []),
            resume_text=resume_text,
            profile_skills=profile_skills,
            project_titles=project_titles,
            question_count=10,
        )
        pipeline.provider = q_provider
        pipeline.model_name = q_model
        pipeline.assessment_questions = questions
        pipeline.assessment_answers = []
        pipeline.assessment_started_at = None
        pipeline.assessment_submitted_at = None
        pipeline.assessment_score = None
        pipeline.assessment_passed = None
        pipeline.assessment_tab_switches = 0
        pipeline.assessment_auto_submitted_reason = None
        pipeline.stage = "assessment_ready"
        if app.status in {ApplicationStatus.APPLIED, ApplicationStatus.SCREENING}:
            record_status_transition(
                db,
                application=app,
                to_status=ApplicationStatus.SHORTLISTED,
                changed_by_user_id=None,
                note="Resume passed AI screening cutoff (60/100); assessment unlocked.",
            )
    else:
        company_name = (
            app.job.recruiter_profile.company_name
            if app.job and app.job.recruiter_profile
            else "the company"
        )
        reject_msg = (
            f"Dear {app.candidate.full_name},\n\n"
            f"Thank you for applying for the {app.job.title} role at {company_name}. "
            f"After AI resume screening against the job requirements and responsibilities "
            f"(Score: {resume_score:.0f}/100, required minimum: {RESUME_ELIGIBILITY_CUTOFF:.0f}/100), "
            f"your resume does not suit this job role at this time.\n\n"
            f"Please feel free to improve your resume and apply for other matching roles.\n\n"
            f"Best regards,\n{company_name} HR Team"
        )
        pipeline.stage = "screening_failed"
        pipeline.recruiter_decision = "rejected"
        pipeline.hr_message = reject_msg
        pipeline.recruiter_decided_at = now
        pipeline.final_cleared = False
        pipeline.final_evaluated_at = now
        pipeline.final_result_message = (
            f"Your resume does not suit this job role ({resume_score:.0f}/100, minimum required: 60/100). "
            "Your application has been rejected."
        )
        if app.status not in TERMINAL_STATUSES:
            prev_status = app.status.value
            record_status_transition(
                db,
                application=app,
                to_status=ApplicationStatus.REJECTED,
                changed_by_user_id=None,
                note="Resume did not suit job requirements and responsibilities (below 60/100).",
            )
            db.add(
                HiringDecision(
                    application_id=app.id,
                    decided_by_user_id=None,
                    decision=HiringDecisionType.REJECT,
                    previous_application_status=prev_status,
                    new_application_status=ApplicationStatus.REJECTED.value,
                    reason="Auto-rejected at resume screening (below 60/100).",
                    feedback=reject_msg,
                )
            )
        create_notification(
            db,
            recipient_user_id=app.candidate_user_id,
            event_type=NotificationEventType.HIRING_DECISION_UPDATED,
            title=f"Resume Screening Update — Not Suitable ({app.job.title})",
            message=reject_msg,
            entity_type="application",
            entity_id=app.id,
        )

    db.commit()
    db.refresh(pipeline)
    return pipeline


def get_candidate_pipeline(
    db: Session,
    candidate: User,
    application_id: UUID,
    settings: Settings,
) -> PipelineCandidateResponse:
    app = _load_application(db, application_id)
    _assert_candidate_owner(app, candidate)
    pipeline = _get_existing_pipeline(db, app.id)
    if pipeline is None:
        pipeline = initialize_and_screen_pipeline(db, app, settings, force_rescreen=False)
    return _build_candidate_response(db, pipeline, app)


def get_recruiter_pipeline(
    db: Session,
    viewer: User,
    application_id: UUID,
) -> PipelineRecruiterResponse | None:
    app = _load_application(db, application_id)
    _assert_recruiter_or_admin(app, viewer)
    pipeline = _get_existing_pipeline(db, app.id)
    if pipeline is None:
        return None
    return _build_recruiter_response(db, pipeline, app)


def rerun_candidate_screening(
    db: Session,
    candidate: User,
    application_id: UUID,
    settings: Settings,
) -> PipelineCandidateResponse:
    app = _load_application(db, application_id)
    _assert_candidate_owner(app, candidate)
    if app.status in TERMINAL_STATUSES:
        raise ConflictError("Cannot re-screen a closed or withdrawn application.")
    pipeline = _get_existing_pipeline(db, app.id)
    if pipeline is not None and pipeline.assessment_started_at is not None:
        raise ConflictError("Resume cannot be re-screened after the assessment has started.")
    pipeline = initialize_and_screen_pipeline(db, app, settings, force_rescreen=True)
    return _build_candidate_response(db, pipeline, app)


def start_pipeline_assessment(
    db: Session,
    candidate: User,
    application_id: UUID,
    settings: Settings,
) -> PipelineCandidateResponse:
    app = _load_application(db, application_id)
    _assert_candidate_owner(app, candidate)
    pipeline = _get_existing_pipeline(db, app.id)
    if pipeline is None:
        pipeline = initialize_and_screen_pipeline(db, app, settings)

    if not pipeline.resume_eligible:
        raise ConflictError(
            "Resume screening score did not meet the 60/100 eligibility requirement."
        )
    if _seconds_until(pipeline.screening_ready_at) > 0:
        raise ConflictError("Resume screening timer is still processing. Please wait.")
    if pipeline.assessment_submitted_at is not None:
        raise ConflictError("Assessment has already been submitted.")

    if pipeline.assessment_started_at is None:
        # Ensure fresh questions exist (regenerate if empty)
        if not pipeline.assessment_questions:
            profile = _get_candidate_profile_with_details(db, app.candidate_user_id)
            _, resume_text = _resolve_attached_resume_and_text(db, app, settings)
            profile_skills = [s.name.strip() for s in (profile.skills if profile else []) if s.name.strip()]
            project_titles = [p.title.strip() for p in (profile.projects if profile else []) if p.title.strip()]
            q_provider, q_model, qs = generate_candidate_assessment(
                settings,
                job_title=app.job.title,
                job_description=app.job.description,
                required_skills=list(app.job.required_skills or []),
                resume_text=resume_text,
                profile_skills=profile_skills,
                project_titles=project_titles,
                question_count=10,
            )
            pipeline.provider = q_provider
            pipeline.model_name = q_model
            pipeline.assessment_questions = qs

        pipeline.assessment_started_at = utc_now()
        pipeline.stage = "assessment_in_progress"
        if app.status in {ApplicationStatus.APPLIED, ApplicationStatus.SCREENING, ApplicationStatus.SHORTLISTED}:
            record_status_transition(
                db,
                application=app,
                to_status=ApplicationStatus.ASSESSMENT,
                changed_by_user_id=candidate.id,
                note="Candidate started the 25-minute AI role & resume assessment.",
            )
        db.commit()
        db.refresh(pipeline)

    return _build_candidate_response(db, pipeline, app)


def submit_pipeline_assessment(
    db: Session,
    candidate: User,
    application_id: UUID,
    payload: PipelineAssessmentSubmitRequest,
    settings: Settings,
) -> PipelineCandidateResponse:
    app = _load_application(db, application_id)
    _assert_candidate_owner(app, candidate)
    pipeline = _get_existing_pipeline(db, app.id)
    if pipeline is None or pipeline.assessment_started_at is None:
        raise ConflictError("Assessment has not been started yet.")
    if pipeline.assessment_submitted_at is not None:
        return _build_candidate_response(db, pipeline, app)

    answer_map = {a.question_id: a.selected_answer for a in payload.answers}
    questions = list(pipeline.assessment_questions or [])
    total_points = 0.0
    earned_points = 0.0
    graded_answers: list[dict] = []

    for q in questions:
        qid = str(q["id"])
        pts = float(q.get("points", 10.0))
        total_points += pts
        selected = (answer_map.get(qid) or "").strip()
        correct = str(q.get("correct_answer", "")).strip()
        is_correct = bool(selected) and selected.lower() == correct.lower()
        awarded = pts if is_correct else 0.0
        earned_points += awarded
        graded_answers.append(
            {
                "question_id": qid,
                "selected_answer": selected or None,
                "is_correct": is_correct,
                "points_awarded": awarded,
            }
        )

    score_pct = round((earned_points / total_points) * 100.0, 2) if total_points > 0 else 0.0
    passed = score_pct >= float(pipeline.assessment_passing_score)

    pipeline.assessment_answers = graded_answers
    pipeline.assessment_submitted_at = utc_now()
    pipeline.assessment_score = score_pct
    pipeline.assessment_passed = passed
    if payload.auto_submitted_reason:
        pipeline.assessment_auto_submitted_reason = payload.auto_submitted_reason[:160]

    # Always generate the debugging challenge once Assessment is submitted so the
    # candidate completes ALL THREE stages before the Final Result is announced.
    challenge = generate_debug_challenge(
        settings,
        job_title=app.job.title,
        required_skills=list(app.job.required_skills or []),
        resume_highlights=list(pipeline.resume_highlights or []),
    )
    pipeline.debug_challenge_key = challenge["key"]
    pipeline.debug_project_title = challenge["title"]
    pipeline.debug_project_overview = challenge["project_overview"]
    pipeline.debug_problem_description = challenge["problem_description"]
    pipeline.debug_language = challenge["language"]
    pipeline.debug_starter_code = challenge["starter_code"]
    pipeline.debug_expected_solution = challenge["expected_solution"]
    pipeline.debug_hints = challenge["hints"]
    pipeline.debug_evaluation_rules = challenge["rules"]
    pipeline.stage = "debug_ready"
    # Keep final result blank until all three stages (Resume, Assessment, Project) are completed
    pipeline.final_cleared = None
    pipeline.final_evaluated_at = None
    pipeline.final_result_message = None

    create_notification(
        db,
        recipient_user_id=candidate.id,
        event_type=NotificationEventType.ASSESSMENT_COMPLETED,
        title="Assessment Submitted — Next: Project Test",
        message=(
            f"Your Assessment Test for '{app.job.title}' has been recorded. "
            "Complete the Project Test next to receive your Final Result."
        ),
        entity_type="application",
        entity_id=app.id,
    )

    db.commit()
    db.refresh(pipeline)
    return _build_candidate_response(db, pipeline, app)


def start_pipeline_debug(
    db: Session,
    candidate: User,
    application_id: UUID,
    settings: Settings,
) -> PipelineCandidateResponse:
    app = _load_application(db, application_id)
    _assert_candidate_owner(app, candidate)
    pipeline = _get_existing_pipeline(db, app.id)
    if pipeline is None or pipeline.assessment_submitted_at is None:
        raise ConflictError("Please complete the Assessment Test before starting the Project Test.")
    if pipeline.debug_submitted_at is not None:
        raise ConflictError("Debugging challenge has already been submitted.")

    if not pipeline.debug_starter_code:
        challenge = generate_debug_challenge(
            settings,
            job_title=app.job.title,
            required_skills=list(app.job.required_skills or []),
            resume_highlights=list(pipeline.resume_highlights or []),
        )
        pipeline.debug_challenge_key = challenge["key"]
        pipeline.debug_project_title = challenge["title"]
        pipeline.debug_project_overview = challenge["project_overview"]
        pipeline.debug_problem_description = challenge["problem_description"]
        pipeline.debug_language = challenge["language"]
        pipeline.debug_starter_code = challenge["starter_code"]
        pipeline.debug_expected_solution = challenge["expected_solution"]
        pipeline.debug_hints = challenge["hints"]
        pipeline.debug_evaluation_rules = challenge["rules"]

    if pipeline.debug_started_at is None:
        pipeline.debug_started_at = utc_now()
        pipeline.stage = "debug_in_progress"
        if app.status == ApplicationStatus.ASSESSMENT:
            record_status_transition(
                db,
                application=app,
                to_status=ApplicationStatus.PROJECT_EVALUATION,
                changed_by_user_id=candidate.id,
                note="Candidate started the 50-minute project debugging round.",
            )
        db.commit()
        db.refresh(pipeline)

    return _build_candidate_response(db, pipeline, app)


def submit_pipeline_debug(
    db: Session,
    candidate: User,
    application_id: UUID,
    payload: PipelineDebugSubmitRequest,
    settings: Settings,
) -> PipelineCandidateResponse:
    app = _load_application(db, application_id)
    _assert_candidate_owner(app, candidate)
    pipeline = _get_existing_pipeline(db, app.id)
    if pipeline is None or pipeline.debug_started_at is None:
        raise ConflictError("Debugging round has not been started yet.")
    if pipeline.debug_submitted_at is not None:
        return _build_candidate_response(db, pipeline, app)

    debug_score, feedback, details = evaluate_debug_submission(
        settings,
        title=pipeline.debug_project_title or "Debugging Challenge",
        language=pipeline.debug_language or "python",
        project_overview=pipeline.debug_project_overview or "",
        problem_description=pipeline.debug_problem_description or "",
        starter_code=pipeline.debug_starter_code or "",
        expected_solution=pipeline.debug_expected_solution or "",
        rules=list(pipeline.debug_evaluation_rules or []),
        candidate_code=payload.code,
    )

    debug_passed = debug_score >= float(pipeline.debug_passing_score)
    pipeline.debug_candidate_code = payload.code
    pipeline.debug_submitted_at = utc_now()
    pipeline.debug_score = debug_score
    pipeline.debug_passed = debug_passed
    pipeline.debug_feedback = feedback
    pipeline.debug_evaluation_details = details
    if payload.auto_submitted_reason:
        pipeline.debug_auto_submitted_reason = payload.auto_submitted_reason[:160]

    # --- Final Vacancy-Based Result Calculation ---
    vacancies = max(1, int(app.job.openings_count or 1))
    cutoff = compute_vacancy_cutoff(vacancies)
    resume_s = float(pipeline.resume_score or 0.0)
    assess_s = float(pipeline.assessment_score or 0.0)
    overall = round(0.20 * resume_s + 0.40 * assess_s + 0.40 * debug_score, 2)

    cleared_all = (
        bool(pipeline.resume_eligible)
        and bool(pipeline.assessment_passed)
        and debug_passed
        and overall >= cutoff
    )

    pipeline.vacancies_snapshot = vacancies
    pipeline.final_cutoff_percentage = cutoff
    pipeline.final_overall_score = overall
    pipeline.final_cleared = cleared_all
    pipeline.final_evaluated_at = utc_now()

    if cleared_all:
        pipeline.stage = "cleared_waiting_hr"
        pipeline.final_result_message = (
            f"Congratulations! You cleared the interview test with an overall score of {overall:.1f}% "
            f"(vacancy-adjusted eligibility cutoff: {cutoff:.0f}% for {vacancies} opening(s)). "
            "Please wait for the HR round — your full report has been submitted to the recruiter."
        )
        create_notification(
            db,
            recipient_user_id=candidate.id,
            event_type=NotificationEventType.PROJECT_EVALUATED,
            title="You cleared the interview test!",
            message=f"Overall score: {overall:.1f}% (cutoff: {cutoff:.0f}%). Please wait for the HR round.",
            entity_type="application",
            entity_id=app.id,
        )
        create_notification(
            db,
            recipient_user_id=app.job.recruiter_user_id,
            event_type=NotificationEventType.PROJECT_EVALUATED,
            title="Candidate cleared all AI interview rounds",
            message=(
                f"{app.candidate.full_name} cleared '{app.job.title}' "
                f"(Resume: {resume_s:.0f}, Assessment: {assess_s:.0f}%, Debug: {debug_score:.0f}%, Overall: {overall:.1f}%). "
                "Ready for Select/Reject decision."
            ),
            entity_type="application",
            entity_id=app.id,
        )
    else:
        pipeline.stage = "not_cleared"
        reasons = []
        if not pipeline.assessment_passed:
            reasons.append(f"Assessment score {assess_s:.0f}% is below the required 80%")
        if not debug_passed:
            reasons.append(f"Project Test score {debug_score:.0f}% is below the required 85%")
        if overall < cutoff:
            reasons.append(f"Overall score {overall:.1f}% is below the {cutoff:.0f}% vacancy cutoff ({vacancies} opening(s))")
        pipeline.final_result_message = (
            "Thank you for completing all three interview stages. Unfortunately, you did not meet "
            "the eligibility criteria this time: " + "; ".join(reasons) + "."
        )
        create_notification(
            db,
            recipient_user_id=candidate.id,
            event_type=NotificationEventType.PROJECT_EVALUATED,
            title="Interview evaluation completed",
            message=pipeline.final_result_message,
            entity_type="application",
            entity_id=app.id,
        )

    db.commit()
    db.refresh(pipeline)
    return _build_candidate_response(db, pipeline, app)


def record_tab_switch(
    db: Session,
    candidate: User,
    application_id: UUID,
    stage: str,
    settings: Settings,
) -> PipelineTabSwitchResponse:
    """Strict 1-strike anti-malpractice enforcement.

    Switching tabs during Assessment or Project Test immediately ends the test,
    marks it as FAIL (0%), rejects the application, and sends an automatic
    malpractice rejection message to both the candidate's Inbox and recruiter's Inbox.
    """
    app = _load_application(db, application_id)
    _assert_candidate_owner(app, candidate)
    pipeline = _get_existing_pipeline(db, app.id)
    if pipeline is None:
        raise NotFoundError("Interview pipeline not found.")

    now = utc_now()
    company_name = (
        app.job.recruiter_profile.company_name
        if app.job and app.job.recruiter_profile
        else "the company"
    )
    round_label = "Assessment Test" if stage == "assessment" else "Project Test"

    # Ignore if already submitted/ended
    if stage == "assessment" and pipeline.assessment_submitted_at is not None:
        return PipelineTabSwitchResponse(
            stage="assessment",
            tab_switches=int(pipeline.assessment_tab_switches or 0),
            max_tab_switches=MAX_TAB_SWITCHES,
            auto_submitted=False,
            message="Assessment already ended.",
            pipeline=_build_candidate_response(db, pipeline, app),
        )
    if stage == "debug" and pipeline.debug_submitted_at is not None:
        return PipelineTabSwitchResponse(
            stage="debug",
            tab_switches=int(pipeline.debug_tab_switches or 0),
            max_tab_switches=MAX_TAB_SWITCHES,
            auto_submitted=False,
            message="Project test already ended.",
            pipeline=_build_candidate_response(db, pipeline, app),
        )

    reason_text = f"Malpractice detected: switched tab during {round_label}. Test ended and marked as FAIL."
    malpractice_msg = (
        f"Dear {app.candidate.full_name},\n\n"
        f"MALPRACTICE DETECTED — Our proctoring system recorded that you switched tabs or left "
        f"the fullscreen window during the {round_label} for '{app.job.title}' at {company_name}.\n\n"
        f"As per the interview rules, your test has been immediately ENDED, marked as FAIL (0%), "
        f"and your application has been automatically REJECTED.\n\n"
        f"Regards,\n{company_name} HR Team"
    )

    if stage == "assessment":
        pipeline.assessment_tab_switches = int(pipeline.assessment_tab_switches or 0) + 1
        pipeline.assessment_submitted_at = now
        pipeline.assessment_score = 0.0
        pipeline.assessment_passed = False
        pipeline.assessment_auto_submitted_reason = reason_text
        count = pipeline.assessment_tab_switches
    else:
        pipeline.debug_tab_switches = int(pipeline.debug_tab_switches or 0) + 1
        pipeline.debug_submitted_at = now
        pipeline.debug_score = 0.0
        pipeline.debug_passed = False
        pipeline.debug_feedback = reason_text
        pipeline.debug_auto_submitted_reason = reason_text
        count = pipeline.debug_tab_switches

    pipeline.stage = "malpractice_rejected"
    pipeline.final_overall_score = 0.0
    pipeline.final_cleared = False
    pipeline.final_evaluated_at = now
    pipeline.final_result_message = reason_text
    pipeline.recruiter_decision = "rejected"
    pipeline.hr_message = malpractice_msg
    pipeline.recruiter_decided_at = now

    if app.status not in TERMINAL_STATUSES:
        prev_status = app.status.value
        record_status_transition(
            db,
            application=app,
            to_status=ApplicationStatus.REJECTED,
            changed_by_user_id=None,
            note=reason_text,
        )
        db.add(
            HiringDecision(
                application_id=app.id,
                decided_by_user_id=None,
                decision=HiringDecisionType.REJECT,
                previous_application_status=prev_status,
                new_application_status=ApplicationStatus.REJECTED.value,
                reason=reason_text,
                feedback=malpractice_msg,
            )
        )

    # Send automatic malpractice rejection to candidate's Inbox
    create_notification(
        db,
        recipient_user_id=app.candidate_user_id,
        event_type=NotificationEventType.HIRING_DECISION_UPDATED,
        title=f"Malpractice Detected — Application Rejected ({app.job.title})",
        message=malpractice_msg,
        entity_type="application",
        entity_id=app.id,
    )
    # Alert recruiter's Inbox as well
    create_notification(
        db,
        recipient_user_id=app.job.recruiter_user_id,
        event_type=NotificationEventType.HIRING_DECISION_UPDATED,
        title=f"Malpractice Alert — {app.candidate.full_name}",
        message=f"{app.candidate.full_name} switched tabs during the {round_label} for '{app.job.title}'. Test was ended, marked as FAIL, and application was automatically rejected.",
        entity_type="application",
        entity_id=app.id,
    )

    db.commit()
    db.refresh(pipeline)
    return PipelineTabSwitchResponse(
        stage="assessment" if stage == "assessment" else "debug",
        tab_switches=count,
        max_tab_switches=MAX_TAB_SWITCHES,
        auto_submitted=True,
        message=reason_text + " A rejection message has been sent to your Inbox.",
        pipeline=_build_candidate_response(db, pipeline, app),
    )


def decide_candidate_with_hr_message(
    db: Session,
    recruiter: User,
    application_id: UUID,
    payload: PipelineRecruiterDecisionRequest,
    settings: Settings,
) -> PipelineRecruiterResponse:
    """Recruiter Select/Reject with automatic AI HR message & 24-hour offer letter."""
    app = _load_application(db, application_id)
    _assert_recruiter_or_admin(app, recruiter)
    if viewer_is_admin := (recruiter.role == UserRole.ADMIN):
        raise AuthorizationError("Only the owning recruiter can make hiring decisions.")

    if app.status in TERMINAL_STATUSES:
        raise ConflictError(
            f"Application is already in terminal '{app.status.value}' status."
        )

    pipeline = _get_existing_pipeline(db, app.id)
    if pipeline is None:
        pipeline = initialize_and_screen_pipeline(db, app, settings)

    company_name = (
        app.job.recruiter_profile.company_name
        if app.job and app.job.recruiter_profile
        else "the company"
    )
    hr_message = generate_hr_decision_message(
        settings,
        decision=payload.decision,
        candidate_name=app.candidate.full_name,
        job_title=app.job.title,
        company_name=company_name,
        resume_score=pipeline.resume_score,
        assessment_score=pipeline.assessment_score,
        debug_score=pipeline.debug_score,
        final_overall_score=pipeline.final_overall_score,
        custom_note=payload.custom_note,
    )

    now = utc_now()
    previous_status = app.status.value
    target_status = (
        ApplicationStatus.SELECTED if payload.decision == "select" else ApplicationStatus.REJECTED
    )
    dec_type = (
        HiringDecisionType.SELECT if payload.decision == "select" else HiringDecisionType.REJECT
    )

    record_status_transition(
        db,
        application=app,
        to_status=target_status,
        changed_by_user_id=recruiter.id,
        note=(
            "Candidate selected — offer sent with 24-hour acceptance window."
            if target_status == ApplicationStatus.SELECTED
            else "Application decision updated to rejected."
        ),
    )

    db.add(
        HiringDecision(
            application_id=app.id,
            decided_by_user_id=recruiter.id,
            decision=dec_type,
            previous_application_status=previous_status,
            new_application_status=target_status.value,
            reason=payload.custom_note or f"Pipeline decision: {payload.decision}",
            feedback=hr_message,
        )
    )

    pipeline.recruiter_decision = target_status.value
    pipeline.hr_message = hr_message
    pipeline.recruiter_decided_at = now
    pipeline.stage = target_status.value

    if target_status == ApplicationStatus.SELECTED:
        # Auto-send offer letter with strict 24-hour acceptance countdown
        existing_offer = _get_latest_offer(db, app.id)
        if existing_offer is None or existing_offer.status in {
            OfferStatus.DECLINED,
            OfferStatus.EXPIRED,
            OfferStatus.WITHDRAWN,
        }:
            comp_amount = payload.compensation_amount or float(app.job.salary_min or 600000)
            offer_start = payload.start_date or (date.today() + timedelta(days=14))
            if offer_start < date.today():
                offer_start = date.today() + timedelta(days=14)
            expires_at = now + timedelta(hours=OFFER_EXPIRY_HOURS)
            offer = Offer(
                application_id=app.id,
                job_id=app.job_id,
                candidate_user_id=app.candidate_user_id,
                created_by_user_id=recruiter.id,
                job_title=app.job.title,
                compensation_amount=comp_amount,
                compensation_currency=payload.compensation_currency or app.job.salary_currency or "INR",
                compensation_period=payload.compensation_period or "annual",
                employment_type=app.job.employment_type,
                work_location=payload.work_location or app.job.location,
                start_date=offer_start,
                expires_at=expires_at,
                terms=hr_message,
                status=OfferStatus.SENT,
                sent_at=now,
            )
            db.add(offer)
            db.flush()
            db.add(
                OfferHistory(
                    offer_id=offer.id,
                    from_status=None,
                    to_status=OfferStatus.SENT.value,
                    changed_by_user_id=recruiter.id,
                    note="Auto-sent on recruiter selection with 24-hour acceptance deadline.",
                )
            )
            pipeline.offer_id = offer.id

        create_notification(
            db,
            recipient_user_id=app.candidate_user_id,
            event_type=NotificationEventType.OFFER_RECEIVED,
            title=f"Congratulations! Selected for {app.job.title}",
            message="You have been selected! Please accept your offer letter within 24 hours.",
            entity_type="application",
            entity_id=app.id,
        )
    else:
        create_notification(
            db,
            recipient_user_id=app.candidate_user_id,
            event_type=NotificationEventType.HIRING_DECISION_UPDATED,
            title=f"Update on your {app.job.title} application",
            message=f"Thank you for applying for {app.job.title}. Please view the HR message on your application page.",
            entity_type="application",
            entity_id=app.id,
        )

    db.commit()
    db.refresh(pipeline)
    return _build_recruiter_response(db, pipeline, app)


def list_recruiter_pipelines(
    db: Session,
    viewer: User,
) -> list[PipelineRecruiterResponse]:
    """Return full pipeline evaluation reports for every candidate across the recruiter's jobs."""
    stmt = (
        select(InterviewPipeline)
        .join(Job, Job.id == InterviewPipeline.job_id)
        .options(
            selectinload(InterviewPipeline.application)
            .selectinload(JobApplication.job)
            .selectinload(Job.recruiter_profile),
            selectinload(InterviewPipeline.application).selectinload(JobApplication.candidate),
        )
        .order_by(InterviewPipeline.updated_at.desc())
    )
    if viewer.role != UserRole.ADMIN:
        if viewer.role != UserRole.RECRUITER:
            raise AuthorizationError("Recruiter access is required.")
        profile = viewer.recruiter_profile
        if profile is None or profile.approval_status != RecruiterApprovalStatus.APPROVED:
            raise AuthorizationError("Recruiter account must be approved by an administrator.")
        stmt = stmt.where(Job.recruiter_user_id == viewer.id)

    rows = db.execute(stmt).scalars().all()
    return [_build_recruiter_response(db, row, row.application) for row in rows]



def check_resume_with_ats(
    db: Session,
    candidate: User,
    settings: Settings,
    *,
    resume_id: UUID | None = None,
    job_id: UUID | None = None,
):
    """Run a real ATS diagnostic on a candidate's uploaded resume (PDF/DOCX/TXT) and profile."""
    import re

    from app.models.candidate_profile import CandidateProfile, CandidateResume
    from app.schemas.pipeline import ATSSectionCheck, PipelineATSCheckResponse
    from app.services.resume_parser import extract_resume_text
    from app.services.storage_service import read_stored_bytes

    profile = _get_candidate_profile_with_details(db, candidate.id)
    resume = None
    if resume_id is not None:
        resume = db.execute(
            select(CandidateResume)
            .join(CandidateProfile, CandidateProfile.id == CandidateResume.candidate_profile_id)
            .where(
                CandidateResume.id == resume_id,
                CandidateProfile.user_id == candidate.id,
            )
        ).scalar_one_or_none()
        if resume is None:
            raise NotFoundError("Selected resume was not found in your profile.")
    elif profile is not None:
        resume = db.execute(
            select(CandidateResume)
            .where(CandidateResume.candidate_profile_id == profile.id)
            .order_by(CandidateResume.is_primary.desc(), CandidateResume.created_at.desc())
            .limit(1)
        ).scalar_one_or_none()

    resume_text = ""
    if resume is not None:
        if resume.extracted_text:
            resume_text = resume.extracted_text
        else:
            try:
                raw = read_stored_bytes(settings, resume.storage_key)
                extracted, _ = extract_resume_text(resume.original_filename, raw)
                resume_text = extracted or ""
            except FileNotFoundError:
                resume_text = ""

    # Include structured profile text as fallback supplement
    profile_skills = [s.name.strip() for s in (profile.skills if profile else []) if s.name.strip()]
    profile_parts = [
        candidate.email or "",
        profile.phone if profile and profile.phone else "",
        profile.bio if profile and profile.bio else "",
        " ".join(profile_skills),
        " ".join(f"{e.degree} {e.institution}" for e in (profile.educations if profile else [])),
        " ".join(f"{ex.job_title} {ex.company_name} {ex.description or ''}" for ex in (profile.experiences if profile else [])),
        " ".join(f"{p.title} {p.description or ''} {' '.join(p.tech_stack or [])}" for p in (profile.projects if profile else [])),
    ]
    combined = f"{resume_text}\n" + "\n".join(profile_parts)
    lower = combined.lower()
    words = re.findall(r"\b\w+\b", resume_text or combined)
    word_count = len(words)

    # Target keywords
    job = None
    if job_id is not None:
        job = db.execute(select(Job).where(Job.id == job_id)).scalar_one_or_none()

    if job is not None and (job.required_skills or job.preferred_skills):
        target_keywords = list(dict.fromkeys(list(job.required_skills or []) + list(job.preferred_skills or [])))
    else:
        target_keywords = [
            "Python", "JavaScript", "TypeScript", "React", "SQL", "PostgreSQL",
            "Git", "REST API", "Docker", "Testing", "Problem Solving", "Communication",
        ]

    matched_kw: list[str] = []
    missing_kw: list[str] = []
    for kw in target_keywords:
        pat = r"(?<!\w)" + re.escape(kw.strip().lower()) + r"(?!\w)"
        if re.search(pat, lower):
            matched_kw.append(kw)
        else:
            missing_kw.append(kw)

    has_email = bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", combined))
    has_phone = bool(re.search(r"(\+?\d[\d\s\-()]{7,}\d)", combined))
    has_skills = bool(profile_skills) or bool(re.search(r"\b(skills|technologies|tech stack)\b", lower))
    has_experience = bool(profile and profile.experiences) or bool(re.search(r"\b(experience|internship|worked at|engineer|developer)\b", lower))
    has_education = bool(profile and profile.educations) or bool(re.search(r"\b(education|b\.?tech|b\.?e\.?|bachelor|master|university|college|degree)\b", lower))
    has_projects = bool(profile and profile.projects) or bool(re.search(r"\b(project|built|developed|github)\b", lower))
    has_metrics = bool(re.search(r"\b\d+\s*(%|percent|\+|x|users|ms|seconds|requests|hours|days)\b", lower))
    action_verbs = [v for v in ("built", "developed", "designed", "implemented", "optimized", "led", "created", "improved", "deployed", "automated") if v in lower]
    has_verbs = len(action_verbs) >= 2
    good_length = 120 <= word_count <= 1200

    checks = [
        ATSSectionCheck(label="Readable Resume File", passed=bool(resume_text.strip()), detail="Uploaded PDF/DOCX/TXT parsed cleanly." if resume_text.strip() else "Upload a text-based PDF, DOCX, or TXT resume."),
        ATSSectionCheck(label="Contact Information", passed=has_email and has_phone, detail="Email and phone detected." if (has_email and has_phone) else "Add both email address and phone number."),
        ATSSectionCheck(label="Skills Section", passed=has_skills, detail=f"{len(matched_kw)} target keyword(s) found." if has_skills else "Add a clear Technical Skills section."),
        ATSSectionCheck(label="Experience / Internships", passed=has_experience, detail="Experience entries detected." if has_experience else "Include work experience, internships, or freelance roles."),
        ATSSectionCheck(label="Education Section", passed=has_education, detail="Education background detected." if has_education else "Add degree, institution, and graduation year."),
        ATSSectionCheck(label="Projects Section", passed=has_projects, detail="Projects detected." if has_projects else "Add 2–3 concrete projects with tech stack."),
        ATSSectionCheck(label="Measurable Impact (Numbers)", passed=has_metrics, detail="Quantified achievements found." if has_metrics else "Add metrics like 'reduced load time by 35%' or '1000+ users'."),
        ATSSectionCheck(label="Strong Action Verbs", passed=has_verbs, detail=f"Found verbs: {', '.join(action_verbs[:5])}" if has_verbs else "Start bullets with Built, Designed, Optimized, Deployed, etc."),
        ATSSectionCheck(label="Optimal Word Count", passed=good_length, detail=f"{word_count} words (recommended 120–1200)." if not good_length else f"{word_count} words — great length."),
    ]

    check_score = (sum(1 for c in checks if c.passed) / len(checks)) * 65.0
    kw_score = (len(matched_kw) / max(1, len(target_keywords))) * 35.0
    ats_score = round(min(100.0, check_score + kw_score), 1)

    improvements: list[str] = []
    if not resume_text.strip():
        improvements.append("Upload a readable PDF, DOCX, or TXT resume file (avoid scanned image-only PDFs).")
    if missing_kw:
        improvements.append(f"Consider adding relevant keywords you genuinely know: {', '.join(missing_kw[:6])}.")
    if not has_metrics:
        improvements.append("Quantify impact in bullet points using percentages, latency improvements, or scale numbers.")
    if not has_verbs:
        improvements.append("Use stronger action verbs (e.g., Built, Implemented, Optimized, Deployed, Automated).")
    if not has_projects:
        improvements.append("Add a dedicated Projects section detailing what you built, tools used, and the outcome.")
    if not has_phone:
        improvements.append("Include your contact phone number near the top header.")
    if not good_length:
        improvements.append("Keep resume concise between 150 and 900 words (1–2 pages) for best ATS parsing.")
    if not improvements:
        improvements.append("Your resume looks ATS-ready! Tailor your summary slightly for each specific role.")

    return PipelineATSCheckResponse(
        resume_filename=resume.original_filename if resume else None,
        job_title=job.title if job else None,
        ats_score=ats_score,
        word_count=word_count,
        matched_keywords=matched_kw,
        missing_keywords=missing_kw,
        section_checks=checks,
        improvements=improvements,
    )

