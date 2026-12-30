"""Phase 7 service logic for assessments, objective auto-grading, and manual grading."""

from __future__ import annotations

from datetime import timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.models.application import JobApplication
from app.models.assessment import (
    Assessment,
    AssessmentAnswer,
    AssessmentAssignment,
    AssessmentQuestion,
)
from app.models.enums import (
    ApplicationStatus,
    AssessmentAssignmentStatus,
    NotificationEventType,
    QuestionType,
)
from app.models.job import Job
from app.models.user import User
from app.schemas.assessment import (
    AnswerCandidateResponse,
    AnswerRecruiterResponse,
    AnswerSubmissionItem,
    AssessmentCreate,
    AssessmentRecruiterResponse,
    AssessmentUpdate,
    AssignAssessmentRequest,
    AssignmentCandidateResponse,
    AssignmentRecruiterResponse,
    ManualGradeRequest,
    QuestionCandidateResponse,
    QuestionCreate,
    QuestionRecruiterResponse,
    QuestionUpdate,
    SubmitAssessmentRequest,
    _validate_options_and_answers,
)
from app.services.exceptions import (
    AuthorizationError,
    ConflictError,
    NotFoundError,
    ValidationError,
)
from app.services.job_service import get_job_owned_by_recruiter
from app.services.notification_service import create_notification
from app.utils.datetime_utils import ensure_utc, utc_now
from app.utils.pagination import paginate_query

INELIGIBLE_APPLICATION_STATUSES: frozenset[ApplicationStatus] = frozenset(
    {
        ApplicationStatus.WITHDRAWN,
        ApplicationStatus.REJECTED,
        ApplicationStatus.SELECTED,
    }
)


def _get_owned_assessment(db: Session, assessment_id: UUID, recruiter: User) -> Assessment:
    stmt = (
        select(Assessment)
        .options(selectinload(Assessment.questions), selectinload(Assessment.job))
        .where(Assessment.id == assessment_id)
        .execution_options(populate_existing=True)
    )
    assessment = db.execute(stmt).scalar_one_or_none()
    if assessment is None:
        raise NotFoundError("Assessment not found.")
    if assessment.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not own this assessment.")
    return assessment


def _assessment_has_assignments(db: Session, assessment_id: UUID) -> bool:
    count = db.execute(
        select(func.count(AssessmentAssignment.id)).where(
            AssessmentAssignment.assessment_id == assessment_id
        )
    ).scalar_one()
    return int(count or 0) > 0


def _ensure_assessment_mutable(db: Session, assessment_id: UUID) -> None:
    if _assessment_has_assignments(db, assessment_id):
        raise ConflictError(
            "Questions cannot be modified or deleted after the assessment has been assigned."
        )


def _is_assignment_past_deadline(assignment: AssessmentAssignment, now=None) -> bool:
    ts = now or utc_now()
    if assignment.deadline is not None and ensure_utc(assignment.deadline) < ts:
        return True
    return False


def _is_assignment_past_duration(assignment: AssessmentAssignment, now=None) -> bool:
    ts = now or utc_now()
    duration = assignment.assessment.duration_minutes
    if assignment.started_at is not None and duration is not None:
        expires_at = ensure_utc(assignment.started_at) + timedelta(minutes=duration)
        if ts > expires_at:
            return True
    return False


def _sync_expired_if_needed(db: Session, assignment: AssessmentAssignment) -> bool:
    if assignment.status in {
        AssessmentAssignmentStatus.ASSIGNED,
        AssessmentAssignmentStatus.IN_PROGRESS,
    }:
        now = utc_now()
        if _is_assignment_past_deadline(assignment, now) or _is_assignment_past_duration(
            assignment, now
        ):
            assignment.status = AssessmentAssignmentStatus.EXPIRED
            db.commit()
            return True
    return False


def _to_candidate_assignment_response(
    assignment: AssessmentAssignment,
) -> AssignmentCandidateResponse:
    assessment = assignment.assessment
    return AssignmentCandidateResponse(
        id=assignment.id,
        assessment_id=assessment.id,
        application_id=assignment.application_id,
        title=assessment.title,
        description=assessment.description,
        instructions=assessment.instructions,
        duration_minutes=assessment.duration_minutes,
        passing_score=assessment.passing_score,
        status=assignment.status,
        deadline=assignment.deadline,
        started_at=assignment.started_at,
        submitted_at=assignment.submitted_at,
        evaluated_at=assignment.evaluated_at,
        total_score=assignment.total_score,
        max_score=assignment.max_score,
        percentage=assignment.percentage,
        passed=assignment.passed,
        questions=[QuestionCandidateResponse.model_validate(q) for q in assessment.questions],
        answers=[AnswerCandidateResponse.model_validate(a) for a in assignment.answers],
    )


def _to_recruiter_assignment_response(
    assignment: AssessmentAssignment,
) -> AssignmentRecruiterResponse:
    return AssignmentRecruiterResponse(
        id=assignment.id,
        assessment_id=assignment.assessment_id,
        assessment_title=assignment.assessment.title,
        application_id=assignment.application_id,
        candidate_user_id=assignment.candidate_user_id,
        candidate_name=assignment.candidate.full_name if assignment.candidate else None,
        candidate_email=assignment.candidate.email if assignment.candidate else None,
        status=assignment.status,
        deadline=assignment.deadline,
        started_at=assignment.started_at,
        submitted_at=assignment.submitted_at,
        evaluated_at=assignment.evaluated_at,
        auto_score=assignment.auto_score,
        manual_score=assignment.manual_score,
        total_score=assignment.total_score,
        max_score=assignment.max_score,
        percentage=assignment.percentage,
        passed=assignment.passed,
        answers=[AnswerRecruiterResponse.model_validate(a) for a in assignment.answers],
        created_at=assignment.created_at,
        updated_at=assignment.updated_at,
    )


def _load_assignment_full(
    db: Session,
    assignment_id: UUID,
    *,
    for_update: bool = False,
) -> AssessmentAssignment:
    stmt = (
        select(AssessmentAssignment)
        .options(
            selectinload(AssessmentAssignment.assessment).selectinload(Assessment.questions),
            selectinload(AssessmentAssignment.assessment).selectinload(Assessment.job),
            selectinload(AssessmentAssignment.candidate),
            selectinload(AssessmentAssignment.answers),
        )
        .where(AssessmentAssignment.id == assignment_id)
        .execution_options(populate_existing=True)
    )
    if for_update:
        stmt = stmt.with_for_update()
    assignment = db.execute(stmt).scalar_one_or_none()
    if assignment is None:
        raise NotFoundError("Assessment assignment not found.")
    return assignment


def create_assessment(
    db: Session, recruiter: User, payload: AssessmentCreate
) -> AssessmentRecruiterResponse:
    job = get_job_owned_by_recruiter(db, payload.job_id, recruiter)
    if payload.deadline is not None and ensure_utc(payload.deadline) <= utc_now():
        raise ValidationError("Assessment deadline must be in the future.")

    assessment = Assessment(
        job_id=job.id,
        created_by_user_id=recruiter.id,
        title=payload.title,
        description=payload.description,
        instructions=payload.instructions,
        duration_minutes=payload.duration_minutes,
        passing_score=payload.passing_score,
        deadline=payload.deadline,
        is_published=payload.is_published,
    )
    db.add(assessment)
    db.commit()
    loaded = _get_owned_assessment(db, assessment.id, recruiter)
    return AssessmentRecruiterResponse.model_validate(loaded)


def update_assessment(
    db: Session, recruiter: User, assessment_id: UUID, payload: AssessmentUpdate
) -> AssessmentRecruiterResponse:
    assessment = _get_owned_assessment(db, assessment_id, recruiter)
    updates = payload.model_dump(exclude_unset=True)
    for field in ("title", "passing_score", "is_published"):
        if field in updates and updates[field] is None:
            raise ValidationError(f"'{field}' cannot be null.")
    if "deadline" in updates and updates["deadline"] is not None:
        if ensure_utc(updates["deadline"]) <= utc_now():
            raise ValidationError("Assessment deadline must be in the future.")

    for key, value in updates.items():
        setattr(assessment, key, value)
    db.commit()
    loaded = _get_owned_assessment(db, assessment.id, recruiter)
    return AssessmentRecruiterResponse.model_validate(loaded)


def delete_assessment(db: Session, recruiter: User, assessment_id: UUID) -> None:
    assessment = _get_owned_assessment(db, assessment_id, recruiter)
    if _assessment_has_assignments(db, assessment.id):
        raise ConflictError(
            "Cannot delete an assessment that has already been assigned to candidates."
        )
    db.delete(assessment)
    db.commit()


def add_question(
    db: Session, recruiter: User, assessment_id: UUID, payload: QuestionCreate
) -> QuestionRecruiterResponse:
    assessment = _get_owned_assessment(db, assessment_id, recruiter)
    _ensure_assessment_mutable(db, assessment.id)
    question = AssessmentQuestion(
        assessment_id=assessment.id,
        question_type=payload.question_type,
        prompt=payload.prompt,
        options=payload.options,
        correct_answers=payload.correct_answers,
        points=payload.points,
        order_index=payload.order_index,
        explanation=payload.explanation,
    )
    db.add(question)
    db.commit()
    db.refresh(question)
    return QuestionRecruiterResponse.model_validate(question)


def update_question(
    db: Session,
    recruiter: User,
    assessment_id: UUID,
    question_id: UUID,
    payload: QuestionUpdate,
) -> QuestionRecruiterResponse:
    _get_owned_assessment(db, assessment_id, recruiter)
    _ensure_assessment_mutable(db, assessment_id)
    question = db.execute(
        select(AssessmentQuestion).where(
            AssessmentQuestion.id == question_id,
            AssessmentQuestion.assessment_id == assessment_id,
        )
    ).scalar_one_or_none()
    if question is None:
        raise NotFoundError("Question not found.")

    updates = payload.model_dump(exclude_unset=True)
    for field in ("question_type", "prompt", "points", "order_index"):
        if field in updates and updates[field] is None:
            raise ValidationError(f"'{field}' cannot be null.")

    new_type = updates.get("question_type", question.question_type)
    new_options = updates["options"] if "options" in updates else question.options
    new_answers = (
        updates["correct_answers"] if "correct_answers" in updates else question.correct_answers
    )
    try:
        validated_opts, validated_ans = _validate_options_and_answers(
            new_type, new_options, new_answers
        )
    except ValueError as exc:
        raise ValidationError(str(exc)) from exc

    question.question_type = new_type
    question.options = validated_opts
    question.correct_answers = validated_ans
    for field in ("prompt", "points", "order_index", "explanation"):
        if field in updates:
            setattr(question, field, updates[field])

    db.commit()
    db.refresh(question)
    return QuestionRecruiterResponse.model_validate(question)


def delete_question(
    db: Session, recruiter: User, assessment_id: UUID, question_id: UUID
) -> None:
    _get_owned_assessment(db, assessment_id, recruiter)
    _ensure_assessment_mutable(db, assessment_id)
    question = db.execute(
        select(AssessmentQuestion).where(
            AssessmentQuestion.id == question_id,
            AssessmentQuestion.assessment_id == assessment_id,
        )
    ).scalar_one_or_none()
    if question is None:
        raise NotFoundError("Question not found.")
    db.delete(question)
    db.commit()


def list_recruiter_assessments(
    db: Session,
    recruiter: User,
    *,
    job_id: UUID | None = None,
    is_published: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[AssessmentRecruiterResponse], int]:
    stmt = (
        select(Assessment)
        .join(Job, Job.id == Assessment.job_id)
        .options(selectinload(Assessment.questions))
        .where(Job.recruiter_user_id == recruiter.id)
    )
    if job_id is not None:
        stmt = stmt.where(Assessment.job_id == job_id)
    if is_published is not None:
        stmt = stmt.where(Assessment.is_published == is_published)
    stmt = stmt.order_by(Assessment.created_at.desc(), Assessment.id.desc())
    rows, total = paginate_query(db, stmt, page=page, page_size=page_size)
    return [AssessmentRecruiterResponse.model_validate(item) for item in rows], total


def get_recruiter_assessment(
    db: Session, recruiter: User, assessment_id: UUID
) -> AssessmentRecruiterResponse:
    return AssessmentRecruiterResponse.model_validate(
        _get_owned_assessment(db, assessment_id, recruiter)
    )


def get_recruiter_assignment_detail(
    db: Session, recruiter: User, assignment_id: UUID
) -> AssignmentRecruiterResponse:
    assignment = _load_assignment_full(db, assignment_id)
    if assignment.assessment.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not own this assessment assignment.")
    _sync_expired_if_needed(db, assignment)
    return _to_recruiter_assignment_response(assignment)


def assign_assessment(
    db: Session,
    recruiter: User,
    assessment_id: UUID,
    payload: AssignAssessmentRequest,
) -> AssignmentRecruiterResponse:
    assessment = _get_owned_assessment(db, assessment_id, recruiter)
    if not assessment.is_published:
        raise ConflictError("Only published assessments can be assigned to candidates.")
    if not assessment.questions:
        raise ValidationError("Cannot assign an assessment that has no questions.")

    application = db.execute(
        select(JobApplication).where(JobApplication.id == payload.application_id)
    ).scalar_one_or_none()
    if application is None:
        raise NotFoundError("Application not found.")
    if application.job_id != assessment.job_id:
        raise ValidationError("Application does not belong to this assessment's job posting.")
    if application.status in INELIGIBLE_APPLICATION_STATUSES:
        raise ConflictError(
            f"Cannot assign an assessment to an application in '{application.status.value}' status."
        )

    effective_deadline = payload.deadline or assessment.deadline
    if effective_deadline is not None and ensure_utc(effective_deadline) <= utc_now():
        raise ValidationError("Assessment deadline must be in the future.")

    assignment = AssessmentAssignment(
        assessment_id=assessment.id,
        application_id=application.id,
        candidate_user_id=application.candidate_user_id,
        assigned_by_user_id=recruiter.id,
        status=AssessmentAssignmentStatus.ASSIGNED,
        deadline=effective_deadline,
    )
    db.add(assignment)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("This assessment is already assigned to this application.") from exc

    create_notification(
        db,
        recipient_user_id=application.candidate_user_id,
        event_type=NotificationEventType.ASSESSMENT_ASSIGNED,
        title="New assessment assigned",
        message=f"You have been assigned the assessment '{assessment.title}'.",
        entity_type="assessment_assignment",
        entity_id=assignment.id,
    )
    db.commit()
    return _to_recruiter_assignment_response(_load_assignment_full(db, assignment.id))


def list_candidate_assignments(
    db: Session,
    candidate: User,
    *,
    status_filter: AssessmentAssignmentStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[AssignmentCandidateResponse], int]:
    stmt = (
        select(AssessmentAssignment)
        .options(
            selectinload(AssessmentAssignment.assessment).selectinload(Assessment.questions),
            selectinload(AssessmentAssignment.answers),
        )
        .where(AssessmentAssignment.candidate_user_id == candidate.id)
    )
    if status_filter is not None:
        stmt = stmt.where(AssessmentAssignment.status == status_filter)
    stmt = stmt.order_by(AssessmentAssignment.created_at.desc(), AssessmentAssignment.id.desc())
    rows, total = paginate_query(db, stmt, page=page, page_size=page_size)
    for row in rows:
        _sync_expired_if_needed(db, row)
    return [_to_candidate_assignment_response(row) for row in rows], total


def get_candidate_assignment(
    db: Session, candidate: User, assignment_id: UUID
) -> AssignmentCandidateResponse:
    assignment = _load_assignment_full(db, assignment_id)
    if assignment.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have access to this assessment assignment.")
    _sync_expired_if_needed(db, assignment)
    return _to_candidate_assignment_response(assignment)


def start_assignment(
    db: Session, candidate: User, assignment_id: UUID
) -> AssignmentCandidateResponse:
    assignment = _load_assignment_full(db, assignment_id, for_update=True)
    if assignment.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have access to this assessment assignment.")
    if assignment.status in {
        AssessmentAssignmentStatus.SUBMITTED,
        AssessmentAssignmentStatus.EVALUATED,
    }:
        raise ConflictError("Assessment has already been submitted.")
    if _sync_expired_if_needed(db, assignment) or assignment.status == AssessmentAssignmentStatus.EXPIRED:
        raise ConflictError("Assessment assignment has expired.")
    if not assignment.assessment.is_published:
        raise ConflictError("This assessment is currently unavailable.")

    if assignment.status == AssessmentAssignmentStatus.ASSIGNED:
        assignment.started_at = utc_now()
        assignment.status = AssessmentAssignmentStatus.IN_PROGRESS
        db.commit()
    return _to_candidate_assignment_response(_load_assignment_full(db, assignment.id))


def _validate_candidate_answer(
    question: AssessmentQuestion,
    item: AnswerSubmissionItem,
) -> tuple[list[str] | None, str | None]:
    qtype = question.question_type
    if qtype == QuestionType.SHORT_ANSWER:
        if item.selected_options:
            raise ValidationError("short_answer questions accept text_answer, not selected_options.")
        return None, item.text_answer

    # Objective question types reject text_answer without selected_options
    if item.selected_options is None or len(item.selected_options) == 0:
        raise ValidationError(f"{qtype.value} questions require selected_options.")
    if item.text_answer is not None:
        raise ValidationError(f"{qtype.value} questions do not accept text_answer.")

    cleaned: list[str] = []
    seen: set[str] = set()
    allowed_opts = {opt.strip().lower() for opt in (question.options or []) if opt and opt.strip()}
    for raw in item.selected_options:
        if not isinstance(raw, str) or not raw.strip():
            raise ValidationError("selected_options cannot contain blank entries.")
        val = raw.strip()
        key = val.lower()
        if key in seen:
            raise ValidationError(f"Duplicate selected option '{val}'.")
        if key not in allowed_opts:
            raise ValidationError(f"Selected option '{val}' is not valid for this question.")
        seen.add(key)
        cleaned.append(val)

    if qtype in {QuestionType.SINGLE_CHOICE, QuestionType.TRUE_FALSE} and len(cleaned) != 1:
        raise ValidationError(f"{qtype.value} questions accept exactly 1 selected option.")

    return cleaned, None


def _evaluate_objective_answer(
    question: AssessmentQuestion, selected_options: list[str] | None
) -> tuple[bool | None, float | None]:
    if question.question_type == QuestionType.SHORT_ANSWER:
        return None, None
    expected = {a.strip().lower() for a in (question.correct_answers or []) if a and a.strip()}
    submitted = {s.strip().lower() for s in (selected_options or []) if s and s.strip()}
    is_correct = expected == submitted and len(expected) > 0
    return is_correct, (float(question.points) if is_correct else 0.0)


def _recalculate_assignment_scores(assignment: AssessmentAssignment) -> None:
    questions = assignment.assessment.questions
    max_score = sum(float(q.points) for q in questions)
    q_map = {q.id: q for q in questions}

    auto_score = 0.0
    manual_score = 0.0
    pending_manual = False

    for ans in assignment.answers:
        q = q_map.get(ans.question_id)
        if q is None:
            continue
        if q.question_type == QuestionType.SHORT_ANSWER:
            if ans.points_awarded is None:
                pending_manual = True
            else:
                manual_score += float(ans.points_awarded)
        else:
            auto_score += float(ans.points_awarded or 0.0)

    # Unanswered objective and short_answer questions score 0.0 and do not block evaluation.
    assignment.auto_score = round(auto_score, 2)
    assignment.manual_score = round(manual_score, 2)
    assignment.max_score = round(max_score, 2)

    if not pending_manual:
        total = round(auto_score + manual_score, 2)
        pct = round((total / max_score) * 100.0, 2) if max_score > 0 else 0.0
        assignment.total_score = total
        assignment.percentage = pct
        assignment.passed = pct >= float(assignment.assessment.passing_score)
        assignment.status = AssessmentAssignmentStatus.EVALUATED
        assignment.evaluated_at = utc_now()
    else:
        assignment.total_score = round(auto_score, 2)
        assignment.percentage = None
        assignment.passed = None
        assignment.status = AssessmentAssignmentStatus.SUBMITTED


def submit_assessment(
    db: Session,
    candidate: User,
    assignment_id: UUID,
    payload: SubmitAssessmentRequest,
) -> AssignmentCandidateResponse:
    assignment = _load_assignment_full(db, assignment_id, for_update=True)
    if assignment.candidate_user_id != candidate.id:
        raise AuthorizationError("You do not have access to this assessment assignment.")
    if assignment.status in {
        AssessmentAssignmentStatus.SUBMITTED,
        AssessmentAssignmentStatus.EVALUATED,
    }:
        raise ConflictError("Assessment answers have already been submitted and cannot be modified.")
    if assignment.status == AssessmentAssignmentStatus.EXPIRED:
        raise ConflictError("This assessment assignment has expired and cannot accept submissions.")

    now = utc_now()
    if _is_assignment_past_deadline(assignment, now):
        assignment.status = AssessmentAssignmentStatus.EXPIRED
        db.commit()
        raise ValidationError("The deadline for this assessment has passed.")
    if _is_assignment_past_duration(assignment, now):
        assignment.status = AssessmentAssignmentStatus.EXPIRED
        db.commit()
        raise ValidationError("The allotted assessment duration has expired.")

    q_map = {q.id: q for q in assignment.assessment.questions}
    seen_q_ids: set[UUID] = set()
    staged_answers: list[AssessmentAnswer] = []

    for item in payload.answers:
        if item.question_id in seen_q_ids:
            raise ValidationError("Duplicate answer submitted for the same question.")
        seen_q_ids.add(item.question_id)
        question = q_map.get(item.question_id)
        if question is None:
            raise ValidationError(
                "Answer references a question that does not belong to this assessment."
            )

        clean_opts, clean_text = _validate_candidate_answer(question, item)
        is_correct, points_awarded = _evaluate_objective_answer(question, clean_opts)
        staged_answers.append(
            AssessmentAnswer(
                assignment_id=assignment.id,
                question_id=question.id,
                selected_options=clean_opts,
                text_answer=clean_text,
                is_correct=is_correct,
                points_awarded=points_awarded,
            )
        )

    for ans in staged_answers:
        db.add(ans)

    assignment.submitted_at = now
    if assignment.started_at is None:
        assignment.started_at = now

    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("Assessment answers have already been submitted.") from exc

    db.refresh(assignment, attribute_names=["answers"])
    _recalculate_assignment_scores(assignment)

    create_notification(
        db,
        recipient_user_id=assignment.assessment.job.recruiter_user_id,
        event_type=NotificationEventType.ASSESSMENT_COMPLETED,
        title="Assessment submitted",
        message=f"{candidate.full_name} submitted '{assignment.assessment.title}'.",
        entity_type="assessment_assignment",
        entity_id=assignment.id,
    )
    create_notification(
        db,
        recipient_user_id=candidate.id,
        event_type=NotificationEventType.ASSESSMENT_COMPLETED,
        title="Assessment completed",
        message=f"Your submission for '{assignment.assessment.title}' has been recorded.",
        entity_type="assessment_assignment",
        entity_id=assignment.id,
    )

    db.commit()
    return _to_candidate_assignment_response(_load_assignment_full(db, assignment.id))


def list_assessment_results(
    db: Session,
    recruiter: User,
    assessment_id: UUID,
    *,
    status_filter: AssessmentAssignmentStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[AssignmentRecruiterResponse], int]:
    _get_owned_assessment(db, assessment_id, recruiter)
    stmt = (
        select(AssessmentAssignment)
        .options(
            selectinload(AssessmentAssignment.assessment).selectinload(Assessment.questions),
            selectinload(AssessmentAssignment.candidate),
            selectinload(AssessmentAssignment.answers),
        )
        .where(AssessmentAssignment.assessment_id == assessment_id)
    )
    if status_filter is not None:
        stmt = stmt.where(AssessmentAssignment.status == status_filter)
    stmt = stmt.order_by(AssessmentAssignment.created_at.desc(), AssessmentAssignment.id.desc())
    rows, total = paginate_query(db, stmt, page=page, page_size=page_size)
    for row in rows:
        _sync_expired_if_needed(db, row)
    return [_to_recruiter_assignment_response(row) for row in rows], total


def grade_assignment_manually(
    db: Session,
    recruiter: User,
    assignment_id: UUID,
    payload: ManualGradeRequest,
) -> AssignmentRecruiterResponse:
    assignment = _load_assignment_full(db, assignment_id, for_update=True)
    if assignment.assessment.job.recruiter_user_id != recruiter.id:
        raise AuthorizationError("You do not own this assessment.")
    if assignment.status not in {
        AssessmentAssignmentStatus.SUBMITTED,
        AssessmentAssignmentStatus.EVALUATED,
    }:
        raise ValidationError("Only submitted assignments can be graded.")

    q_map = {q.id: q for q in assignment.assessment.questions}
    ans_map = {a.question_id: a for a in assignment.answers}

    for grade in payload.grades:
        question = q_map.get(grade.question_id)
        if question is None:
            raise ValidationError("Grade references an invalid question ID.")
        if question.question_type != QuestionType.SHORT_ANSWER:
            raise ConflictError(
                "Manual grading is restricted to short_answer questions; objective auto_score cannot be overwritten."
            )
        if grade.points_awarded > float(question.points):
            raise ValidationError(
                f"Awarded points ({grade.points_awarded}) cannot exceed question max ({question.points})."
            )
        answer = ans_map.get(grade.question_id)
        if answer is None:
            raise ValidationError("Candidate did not submit an answer for the specified question.")
        answer.points_awarded = grade.points_awarded
        answer.is_correct = grade.is_correct
        answer.grader_feedback = grade.grader_feedback

    _recalculate_assignment_scores(assignment)
    db.commit()
    return _to_recruiter_assignment_response(_load_assignment_full(db, assignment.id))


def auto_generate_assessment_for_job(
    db: Session,
    recruiter: User,
    payload: "AssessmentAutoGenerateRequest",
    settings: "Settings",
) -> tuple[AssessmentRecruiterResponse, str, str, int]:
    """Generate an assessment and questions from a job title using AI, optionally assigning to shortlisted applicants."""
    from app.services.ai.generator import generate_assessment_questions_from_job

    job = get_job_owned_by_recruiter(db, payload.job_id, recruiter)
    effective_title = payload.job_title or job.title
    provider, model_name, gen_title, gen_desc, gen_questions = (
        generate_assessment_questions_from_job(
            settings,
            job_title=effective_title,
            job_description=job.description,
            required_skills=list(job.required_skills or []),
            difficulty=payload.difficulty,
            question_count=payload.question_count,
        )
    )

    assessment = create_assessment(
        db,
        recruiter,
        AssessmentCreate(
            job_id=job.id,
            title=gen_title,
            description=gen_desc,
            duration_minutes=payload.duration_minutes,
            passing_score=payload.passing_score,
            is_published=True,
        ),
    )
    for q in gen_questions:
        add_question(db, recruiter, assessment.id, q)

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
                assign_assessment(
                    db,
                    recruiter,
                    assessment.id,
                    AssignAssessmentRequest(application_id=app_id),
                )
                assigned_count += 1
            except ConflictError:
                continue

    return get_recruiter_assessment(db, recruiter, assessment.id), provider, model_name, assigned_count
