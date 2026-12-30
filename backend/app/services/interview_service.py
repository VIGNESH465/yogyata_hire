"""AI interview session lifecycle, ownership checks, and persistence service."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings
from app.models.enums import (
    ApplicationStatus,
    InterviewStatus,
    NotificationEventType,
    UserRole,
)
from app.models.interview import InterviewQuestion, InterviewSession
from app.models.job import Job
from app.models.recruiter_profile import RecruiterProfile
from app.models.user import User
from app.schemas.interview import (
    InterviewAnswerSubmitRequest,
    InterviewCandidateResponse,
    InterviewCreateRequest,
    InterviewQuestionCandidateResponse,
    InterviewQuestionRecruiterResponse,
    InterviewRecruiterNotesRequest,
    InterviewRecruiterResponse,
)
from app.services.ai.interviewer import (
    evaluate_interview_responses,
    generate_interview_questions,
)
from app.services.application_service import get_application_for_recruiter
from app.services.exceptions import (
    AuthorizationError,
    ConflictError,
    NotFoundError,
    ValidationError,
)
from app.services.notification_service import create_notification
from app.services.screening_service import (
    _build_profile_summary,
    _get_candidate_profile_with_details,
    _resolve_attached_resume_and_text,
)
from app.utils.datetime_utils import utc_now
from app.utils.pagination import paginate_query


def _load_session(db: Session, session_id: UUID) -> InterviewSession:
    stmt = (
        select(InterviewSession)
        .options(
            selectinload(InterviewSession.questions),
            selectinload(InterviewSession.job).selectinload(Job.recruiter_profile),
            selectinload(InterviewSession.candidate),
        )
        .where(InterviewSession.id == session_id)
    )
    session = db.execute(stmt).scalar_one_or_none()
    if session is None:
        raise NotFoundError("Interview session not found.")
    return session


def _company_name(session: InterviewSession) -> str | None:
    profile: RecruiterProfile | None = session.job.recruiter_profile if session.job else None
    return profile.company_name if profile else None


def _to_candidate_response(session: InterviewSession) -> InterviewCandidateResponse:
    return InterviewCandidateResponse(
        id=session.id,
        application_id=session.application_id,
        job_id=session.job_id,
        job_title=session.job.title if session.job else None,
        company_name=_company_name(session),
        difficulty=session.difficulty,
        focus_areas=list(session.focus_areas or []),
        question_count=session.question_count,
        duration_minutes=session.duration_minutes,
        status=session.status,
        provider=session.provider,
        candidate_feedback=session.candidate_feedback if session.status == InterviewStatus.COMPLETED else None,
        started_at=session.started_at,
        completed_at=session.completed_at,
        questions=[
            InterviewQuestionCandidateResponse.model_validate(q) for q in session.questions
        ],
        created_at=session.created_at,
        updated_at=session.updated_at,
    )


def _to_recruiter_response(session: InterviewSession) -> InterviewRecruiterResponse:
    return InterviewRecruiterResponse(
        id=session.id,
        application_id=session.application_id,
        job_id=session.job_id,
        job_title=session.job.title if session.job else None,
        company_name=_company_name(session),
        candidate_user_id=session.candidate_user_id,
        candidate_name=session.candidate.full_name if session.candidate else None,
        candidate_email=session.candidate.email if session.candidate else None,
        difficulty=session.difficulty,
        focus_areas=list(session.focus_areas or []),
        question_count=session.question_count,
        duration_minutes=session.duration_minutes,
        status=session.status,
        provider=session.provider,
        model_name=session.model_name,
        overall_score=session.overall_score,
        relevance_score=session.relevance_score,
        technical_score=session.technical_score,
        explanation_score=session.explanation_score,
        problem_solving_score=session.problem_solving_score,
        communication_score=session.communication_score,
        summary=session.summary,
        candidate_feedback=session.candidate_feedback,
        recruiter_notes=session.recruiter_notes,
        error_message=session.error_message,
        started_at=session.started_at,
        completed_at=session.completed_at,
        questions=[
            InterviewQuestionRecruiterResponse.model_validate(q) for q in session.questions
        ],
        created_at=session.created_at,
        updated_at=session.updated_at,
    )


def create_interview_session(
    db: Session,
    recruiter: User,
    payload: InterviewCreateRequest,
    settings: Settings,
) -> InterviewRecruiterResponse:
    """Create an AI interview session and generate tailored questions via the LLM."""
    application = get_application_for_recruiter(db, payload.application_id, recruiter)
    if application.status in {ApplicationStatus.WITHDRAWN, ApplicationStatus.REJECTED}:
        raise ConflictError(
            f"Cannot assign an interview to an application in '{application.status.value}' status."
        )

    profile = _get_candidate_profile_with_details(db, application.candidate_user_id)
    _, resume_text = _resolve_attached_resume_and_text(db, application, settings)
    candidate_summary = _build_profile_summary(profile, resume_text)

    provider, model_name, generated = generate_interview_questions(
        settings,
        job_title=application.job.title,
        job_description=application.job.description,
        required_skills=list(application.job.required_skills or []),
        candidate_summary=candidate_summary,
        difficulty=payload.difficulty,
        focus_areas=payload.focus_areas,
        question_count=payload.question_count,
    )

    session = InterviewSession(
        application_id=application.id,
        job_id=application.job_id,
        candidate_user_id=application.candidate_user_id,
        created_by_user_id=recruiter.id,
        difficulty=payload.difficulty,
        focus_areas=payload.focus_areas,
        question_count=len(generated.questions),
        duration_minutes=payload.duration_minutes,
        status=InterviewStatus.ASSIGNED,
        provider=provider,
        model_name=model_name,
    )
    db.add(session)
    db.flush()

    for idx, q in enumerate(generated.questions):
        db.add(
            InterviewQuestion(
                session_id=session.id,
                order_index=idx,
                category=q.category,
                question_text=q.question_text,
                expected_concepts=q.expected_concepts,
            )
        )

    create_notification(
        db,
        recipient_user_id=application.candidate_user_id,
        event_type=NotificationEventType.INTERVIEW_ASSIGNED,
        title="AI Interview Assigned",
        message=f"You have been assigned an AI interview for '{application.job.title}'.",
        entity_type="interview_session",
        entity_id=session.id,
    )
    db.commit()
    return _to_recruiter_response(_load_session(db, session.id))


def list_recruiter_interviews(
    db: Session,
    viewer: User,
    *,
    job_id: UUID | None = None,
    application_id: UUID | None = None,
    status_filter: InterviewStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[InterviewRecruiterResponse], int]:
    stmt = (
        select(InterviewSession)
        .join(Job, Job.id == InterviewSession.job_id)
        .options(
            selectinload(InterviewSession.questions),
            selectinload(InterviewSession.job).selectinload(Job.recruiter_profile),
            selectinload(InterviewSession.candidate),
        )
    )
    if viewer.role == UserRole.RECRUITER:
        stmt = stmt.where(Job.recruiter_user_id == viewer.id)
    if job_id is not None:
        stmt = stmt.where(InterviewSession.job_id == job_id)
    if application_id is not None:
        stmt = stmt.where(InterviewSession.application_id == application_id)
    if status_filter is not None:
        stmt = stmt.where(InterviewSession.status == status_filter)
    stmt = stmt.order_by(InterviewSession.created_at.desc(), InterviewSession.id.desc())
    rows, total = paginate_query(db, stmt, page=page, page_size=page_size)
    return [_to_recruiter_response(r) for r in rows], total


def get_recruiter_interview(
    db: Session,
    viewer: User,
    session_id: UUID,
) -> InterviewRecruiterResponse:
    session = _load_session(db, session_id)
    if viewer.role == UserRole.RECRUITER and session.job.recruiter_user_id != viewer.id:
        raise AuthorizationError("You do not have permission to access this interview session.")
    return _to_recruiter_response(session)


def update_recruiter_notes(
    db: Session,
    recruiter: User,
    session_id: UUID,
    payload: InterviewRecruiterNotesRequest,
) -> InterviewRecruiterResponse:
    session = _load_session(db, session_id)
    if session.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not have permission to update this interview session.")
    session.recruiter_notes = payload.recruiter_notes
    db.commit()
    return _to_recruiter_response(_load_session(db, session.id))


def list_candidate_interviews(
    db: Session,
    candidate: User,
    *,
    status_filter: InterviewStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[InterviewCandidateResponse], int]:
    stmt = (
        select(InterviewSession)
        .options(
            selectinload(InterviewSession.questions),
            selectinload(InterviewSession.job).selectinload(Job.recruiter_profile),
        )
        .where(InterviewSession.candidate_user_id == candidate.id)
    )
    if status_filter is not None:
        stmt = stmt.where(InterviewSession.status == status_filter)
    stmt = stmt.order_by(InterviewSession.created_at.desc(), InterviewSession.id.desc())
    rows, total = paginate_query(db, stmt, page=page, page_size=page_size)
    return [_to_candidate_response(r) for r in rows], total


def get_candidate_interview(
    db: Session,
    candidate: User,
    session_id: UUID,
) -> InterviewCandidateResponse:
    session = _load_session(db, session_id)
    if session.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have permission to access this interview session.")
    return _to_candidate_response(session)


def start_candidate_interview(
    db: Session,
    candidate: User,
    session_id: UUID,
) -> InterviewCandidateResponse:
    session = _load_session(db, session_id)
    if session.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have permission to start this interview session.")
    if session.status == InterviewStatus.COMPLETED:
        raise ConflictError("This interview session has already been completed.")
    if session.status == InterviewStatus.ASSIGNED:
        session.status = InterviewStatus.IN_PROGRESS
        session.started_at = utc_now()
        db.commit()
    return _to_candidate_response(_load_session(db, session.id))


def submit_candidate_answer(
    db: Session,
    candidate: User,
    session_id: UUID,
    payload: InterviewAnswerSubmitRequest,
) -> InterviewCandidateResponse:
    session = _load_session(db, session_id)
    if session.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have permission to update this interview session.")
    if session.status == InterviewStatus.COMPLETED:
        raise ConflictError("Cannot submit answers to a completed interview session.")
    if session.status == InterviewStatus.ASSIGNED:
        session.status = InterviewStatus.IN_PROGRESS
        session.started_at = utc_now()

    question = next((q for q in session.questions if q.id == payload.question_id), None)
    if question is None:
        raise NotFoundError("Interview question not found in this session.")

    question.candidate_answer = payload.answer
    question.answered_at = utc_now()
    db.commit()
    return _to_candidate_response(_load_session(db, session.id))


def complete_candidate_interview(
    db: Session,
    candidate: User,
    session_id: UUID,
    settings: Settings,
) -> InterviewCandidateResponse:
    session = _load_session(db, session_id)
    if session.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have permission to complete this interview session.")
    if session.status == InterviewStatus.COMPLETED:
        raise ConflictError("This interview session has already been completed.")

    unanswered = [q for q in session.questions if not (q.candidate_answer and q.candidate_answer.strip())]
    if unanswered:
        raise ValidationError("Please answer all interview questions before completing the session.")

    qa_items = [
        {
            "question_id": str(q.id),
            "category": q.category,
            "question_text": q.question_text,
            "expected_concepts": list(q.expected_concepts or []),
            "candidate_answer": q.candidate_answer,
        }
        for q in session.questions
    ]

    try:
        provider, model_name, evaluation = evaluate_interview_responses(
            settings,
            job_title=session.job.title,
            required_skills=list(session.job.required_skills or []),
            difficulty=session.difficulty,
            qa_items=qa_items,
        )
    except Exception as exc:
        if hasattr(exc, "message"):
            session.error_message = str(exc.message)[:1000]
            db.commit()
        raise

    eval_map = {item.question_id: item for item in evaluation.question_evaluations}
    for q in session.questions:
        ev = eval_map.get(str(q.id))
        if ev is not None:
            q.score = ev.score
            q.criteria_scores = ev.criteria_scores.model_dump()
            q.feedback = ev.feedback

    session.provider = provider
    session.model_name = model_name
    session.overall_score = evaluation.overall_score
    session.relevance_score = evaluation.relevance_score
    session.technical_score = evaluation.technical_score
    session.explanation_score = evaluation.explanation_score
    session.problem_solving_score = evaluation.problem_solving_score
    session.communication_score = evaluation.communication_score
    session.summary = evaluation.summary
    session.candidate_feedback = evaluation.candidate_feedback
    session.error_message = None
    session.status = InterviewStatus.COMPLETED
    session.completed_at = utc_now()

    if session.job and session.job.recruiter_user_id:
        create_notification(
            db,
            recipient_user_id=session.job.recruiter_user_id,
            event_type=NotificationEventType.INTERVIEW_COMPLETED,
            title="AI Interview Completed",
            message=(
                f"{candidate.full_name} completed the AI interview for '{session.job.title}'."
            ),
            entity_type="interview_session",
            entity_id=session.id,
        )
    create_notification(
        db,
        recipient_user_id=candidate.id,
        event_type=NotificationEventType.INTERVIEW_COMPLETED,
        title="Interview Completed",
        message=f"Your AI interview for '{session.job.title}' has been submitted and evaluated.",
        entity_type="interview_session",
        entity_id=session.id,
    )

    db.commit()
    return _to_candidate_response(_load_session(db, session.id))
