"""Phase 7 tests for assessments, answer-key protection, auto-grading, and manual grading."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from tests.helpers import (
    create_published_job,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def test_assessment_workflow_answer_key_protection_and_grading(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="rec_as@example.com")
    _, cand_hdr = register_and_login_candidate(client, "cand_as@example.com")
    _, other_cand_hdr = register_and_login_candidate(client, "other_as@example.com")

    job = create_published_job(client, rec_hdr)
    application = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job["id"]}).json()

    future_deadline = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    assessment = client.post(
        "/api/v1/assessments",
        headers=rec_hdr,
        json={
            "job_id": job["id"],
            "title": "Backend Screening Test",
            "passing_score": 60.0,
            "deadline": future_deadline,
        },
    )
    assert assessment.status_code == 201
    aid = assessment.json()["id"]

    q1 = client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={
            "question_type": "single_choice",
            "prompt": "Which HTTP status means Created?",
            "options": ["200", "201", "204", "400"],
            "correct_answers": ["201"],
            "points": 2.0,
            "explanation": "201 Created is standard for resource creation.",
        },
    ).json()
    q2 = client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={
            "question_type": "multiple_choice",
            "prompt": "Select Python web frameworks.",
            "options": ["FastAPI", "Django", "Rails"],
            "correct_answers": ["FastAPI", "Django"],
            "points": 2.0,
        },
    ).json()
    q3 = client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={
            "question_type": "short_answer",
            "prompt": "Explain dependency injection briefly.",
            "points": 6.0,
        },
    ).json()

    # Invalid question (correct answer not in options) rejected
    bad_q = client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={
            "question_type": "single_choice",
            "prompt": "Bad Q",
            "options": ["A", "B"],
            "correct_answers": ["C"],
        },
    )
    assert bad_q.status_code == 422

    # Assign assessment to candidate
    assign = client.post(
        f"/api/v1/assessments/manage/{aid}/assign",
        headers=rec_hdr,
        json={"application_id": application["id"]},
    )
    assert assign.status_code == 201
    assignment_id = assign.json()["id"]

    # Duplicate assign rejected
    assert (
        client.post(
            f"/api/v1/assessments/manage/{aid}/assign",
            headers=rec_hdr,
            json={"application_id": application["id"]},
        ).status_code
        == 409
    )

    # Candidate CANNOT access recruiter manage endpoint or answer keys
    assert client.get(f"/api/v1/assessments/manage/{aid}", headers=cand_hdr).status_code == 403
    assert client.get(f"/api/v1/assessments/my-assignments/{assignment_id}", headers=other_cand_hdr).status_code == 403

    cand_view = client.get(f"/api/v1/assessments/my-assignments/{assignment_id}", headers=cand_hdr).json()
    for q in cand_view["questions"]:
        assert "correct_answers" not in q
        assert "explanation" not in q

    # Candidate submits answers (1 right, 1 right, 1 short_answer awaiting manual grade)
    submit = client.post(
        f"/api/v1/assessments/my-assignments/{assignment_id}/submit",
        headers=cand_hdr,
        json={
            "answers": [
                {"question_id": q1["id"], "selected_options": ["201"]},
                {"question_id": q2["id"], "selected_options": ["Django", "FastAPI"]},
                {"question_id": q3["id"], "text_answer": "Passing dependencies explicitly instead of hardcoding."},
            ]
        },
    )
    assert submit.status_code == 200, submit.text
    assert submit.json()["status"] == "submitted"  # short_answer still pending manual review

    # Modifying submitted answers is prevented
    resubmit = client.post(
        f"/api/v1/assessments/my-assignments/{assignment_id}/submit",
        headers=cand_hdr,
        json={"answers": [{"question_id": q1["id"], "selected_options": ["200"]}]},
    )
    assert resubmit.status_code == 409

    # Recruiter manually grades short_answer
    graded = client.patch(
        f"/api/v1/assessments/assignments/{assignment_id}/grade",
        headers=rec_hdr,
        json={
            "grades": [
                {
                    "question_id": q3["id"],
                    "points_awarded": 5.0,
                    "is_correct": True,
                    "grader_feedback": "Clear and concise explanation.",
                }
            ]
        },
    )
    assert graded.status_code == 200
    result = graded.json()
    assert result["status"] == "evaluated"
    assert result["auto_score"] == 4.0
    assert result["manual_score"] == 5.0
    assert result["total_score"] == 9.0
    assert result["max_score"] == 10.0
    assert result["percentage"] == 90.0
    assert result["passed"] is True
