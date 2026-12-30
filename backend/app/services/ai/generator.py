"""AI auto-generation helpers for Assessments and Project Assignments from a job title."""

from __future__ import annotations

import json
from typing import Any

from pydantic import ValidationError as PydanticValidationError

from app.core.config import Settings
from app.models.enums import QuestionType
from app.schemas.assessment import QuestionCreate
from app.schemas.project import EvaluationCriterion
from app.services.ai.providers import call_llm_json, ensure_ai_provider_configured
from app.services.exceptions import ExternalServiceError, ServiceUnavailableError


def _require_llm(settings: Settings) -> tuple[str, str]:
    provider, model = ensure_ai_provider_configured(settings)
    if provider not in {"openai", "gemini"}:
        raise ServiceUnavailableError(
            "Automatic question generation requires an external LLM provider "
            "(AI_PROVIDER='openai' or 'gemini' with a valid AI_API_KEY)."
        )
    return provider, model


def generate_assessment_questions_from_job(
    settings: Settings,
    *,
    job_title: str,
    job_description: str | None = None,
    required_skills: list[str] | None = None,
    difficulty: str = "intermediate",
    question_count: int = 5,
) -> tuple[str, str, str, str, list[QuestionCreate]]:
    """Generate an assessment title, instructions, and validated questions from a job title."""
    _require_llm(settings)
    system_prompt = (
        "You are an expert technical recruiter creating a fair, practical screening quiz. "
        f"Generate EXACTLY {question_count} questions tailored to the job title, difficulty, and skills. "
        "Mix question types using ONLY: 'single_choice' (4 options, 1 correct_answer matching an option EXACTLY), "
        "'true_false' (options=['true','false'], correct_answers=['true'] or ['false']), "
        "and at most 1 'short_answer' (options=null, correct_answers=null). "
        "Prefer mostly 'single_choice' so answers can be auto-graded immediately. "
        "Return ONLY valid JSON matching: "
        '{"title": str, "description": str, "instructions": str, "questions": ['
        '{"question_type": "single_choice"|"true_false"|"short_answer", '
        '"prompt": str, "options": [str]|null, "correct_answers": [str]|null, '
        '"points": number, "explanation": str}]}.'
    )
    context: dict[str, Any] = {
        "job_title": job_title.strip(),
        "difficulty": difficulty,
        "question_count": question_count,
    }
    if job_description:
        context["job_description"] = job_description[:3000]
    if required_skills:
        context["required_skills"] = list(required_skills)[:20]

    provider, model_name, raw = call_llm_json(
        settings,
        system_prompt=system_prompt,
        user_prompt=f"Create an assessment for:\n{json.dumps(context, ensure_ascii=False)}",
    )

    raw_questions = raw.get("questions")
    if not isinstance(raw_questions, list) or not raw_questions:
        raise ExternalServiceError("AI provider did not return any assessment questions.")

    validated: list[QuestionCreate] = []
    for idx, item in enumerate(raw_questions[:question_count]):
        if not isinstance(item, dict):
            continue
        q_type_raw = str(item.get("question_type", "single_choice")).strip().lower()
        if q_type_raw not in {
            QuestionType.SINGLE_CHOICE.value,
            QuestionType.TRUE_FALSE.value,
            QuestionType.SHORT_ANSWER.value,
        }:
            q_type_raw = QuestionType.SINGLE_CHOICE.value
        q_type = QuestionType(q_type_raw)
        points = item.get("points", 2)
        try:
            points_val = float(points)
            if not (0 < points_val <= 100):
                points_val = 2.0
        except (TypeError, ValueError):
            points_val = 2.0

        options = item.get("options") if isinstance(item.get("options"), list) else None
        correct = item.get("correct_answers") if isinstance(item.get("correct_answers"), list) else None
        if q_type == QuestionType.TRUE_FALSE:
            options = ["true", "false"]
            if correct:
                ans = str(correct[0]).strip().lower()
                correct = [ans if ans in {"true", "false"} else "true"]
            else:
                correct = ["true"]
        elif q_type == QuestionType.SHORT_ANSWER:
            options = None
            correct = None

        try:
            validated.append(
                QuestionCreate(
                    question_type=q_type,
                    prompt=str(item.get("prompt", "")).strip(),
                    options=[str(o).strip() for o in options] if options else None,
                    correct_answers=[str(c).strip() for c in correct] if correct else None,
                    points=points_val,
                    order_index=idx,
                    explanation=str(item.get("explanation") or "").strip() or None,
                )
            )
        except (PydanticValidationError, ValueError):
            # Skip any malformed single item so a minor LLM typo doesn't break the whole quiz
            continue

    if not validated:
        raise ExternalServiceError("AI provider returned assessment questions that failed validation.")

    title = str(raw.get("title") or f"{job_title.strip()} Assessment").strip()[:200]
    description = str(
        raw.get("description") or f"Auto-generated screening assessment for {job_title.strip()}."
    ).strip()[:5000]
    instructions = str(
        raw.get("instructions")
        or "Read each question carefully and submit your answers before the timer ends."
    ).strip()[:5000]
    return provider, model_name, title, f"{description}\n\n{instructions}".strip(), validated


def generate_project_spec_from_job(
    settings: Settings,
    *,
    job_title: str,
    job_description: str | None = None,
    required_skills: list[str] | None = None,
    difficulty: str = "intermediate",
) -> tuple[str, str, str, str, str, list[EvaluationCriterion]]:
    """Generate a practical take-home project assignment & rubric strictly from a job title."""
    _require_llm(settings)
    system_prompt = (
        "You are a senior engineer designing a practical, achievable take-home project assignment "
        "for a candidate applying to the given role. Scope it for 4 to 8 hours of work. "
        "Provide 3 to 4 evaluation criteria whose max_points sum to EXACTLY 100. "
        "Return ONLY valid JSON matching: "
        '{"title": str, "description": str, "requirements": str, "evaluation_criteria": ['
        '{"criterion": str, "description": str, "max_points": number}]}.'
    )
    context: dict[str, Any] = {
        "job_title": job_title.strip(),
        "difficulty": difficulty,
    }
    if job_description:
        context["job_description"] = job_description[:3000]
    if required_skills:
        context["required_skills"] = list(required_skills)[:20]

    provider, model_name, raw = call_llm_json(
        settings,
        system_prompt=system_prompt,
        user_prompt=f"Create a take-home project assignment for:\n{json.dumps(context, ensure_ascii=False)}",
    )

    title = str(raw.get("title") or f"{job_title.strip()} Mini Project").strip()[:200]
    description = str(raw.get("description") or "").strip()[:10000]
    if len(description) < 10:
        raise ExternalServiceError("AI provider returned an incomplete project description.")
    requirements = str(raw.get("requirements") or "").strip()[:10000] or "Include a clear README.md with setup instructions."

    raw_criteria = raw.get("evaluation_criteria")
    criteria: list[EvaluationCriterion] = []
    seen_names: set[str] = set()
    if isinstance(raw_criteria, list):
        for item in raw_criteria[:6]:
            if not isinstance(item, dict):
                continue
            name = str(item.get("criterion") or "").strip()[:150]
            if len(name) < 2 or name.lower() in seen_names:
                continue
            try:
                pts = float(item.get("max_points", 25))
                if not (0 < pts <= 100):
                    pts = 25.0
                criteria.append(
                    EvaluationCriterion(
                        criterion=name,
                        description=str(item.get("description") or "").strip()[:1000] or None,
                        max_points=pts,
                    )
                )
                seen_names.add(name.lower())
            except (PydanticValidationError, ValueError, TypeError):
                continue

    if not criteria:
        criteria = [
            EvaluationCriterion(criterion="Code Quality & Structure", max_points=40.0),
            EvaluationCriterion(criterion="Requirements Coverage", max_points=40.0),
            EvaluationCriterion(criterion="Documentation & Clarity", max_points=20.0),
        ]

    return provider, model_name, title, description, requirements, criteria
