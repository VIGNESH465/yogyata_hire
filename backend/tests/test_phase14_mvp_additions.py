"""Tests for MVP additions: change-password, admin endpoints, candidate screening, and AI interviews."""

from __future__ import annotations

from unittest.mock import patch
from uuid import UUID

from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.models.enums import AIProcessingStatus, AccountStatus
from app.models.screening import ResumeScreening
from app.scripts.bootstrap_admin import create_admin_user
from tests.helpers import auth_headers, create_published_job


def _reg_cand(client: TestClient, email: str, password: str = "Password123!") -> dict:
    r = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Test Candidate", "email": email, "password": password, "role": "candidate"},
    )
    assert r.status_code == 201, r.text
    return r.json()


def _reg_rec(client: TestClient, email: str, company: str = "Acme Co", password: str = "Password123!") -> dict:
    r = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test Recruiter",
            "email": email,
            "password": password,
            "role": "recruiter",
            "company_name": company,
        },
    )
    assert r.status_code == 201, r.text
    return r.json()


def _login(client: TestClient, email: str, password: str = "Password123!") -> dict:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def test_change_password_and_token_revocation(client: TestClient) -> None:
    _reg_cand(client, "pw.user@example.com", "OldPassword123!")
    tokens = _login(client, "pw.user@example.com", "OldPassword123!")
    headers = auth_headers(tokens["access_token"])

    assert (
        client.post(
            "/api/v1/auth/change-password",
            json={"current_password": "WrongPassword1!", "new_password": "NewPassword456!"},
            headers=headers,
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/change-password",
            json={"current_password": "OldPassword123!", "new_password": "OldPassword123!"},
            headers=headers,
        ).status_code
        == 422
    )

    ok = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "OldPassword123!", "new_password": "NewPassword456!"},
        headers=headers,
    )
    assert ok.status_code == 200

    assert client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]}).status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": "pw.user@example.com", "password": "OldPassword123!"}).status_code == 401
    assert _login(client, "pw.user@example.com", "NewPassword456!")["access_token"]


def test_admin_summary_users_recruiters_and_notifications(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    with test_session_factory() as db:
        create_admin_user(db, email="admin.mvp@example.com", full_name="Admin User", password="AdminPassword123!")
    admin_h = auth_headers(_login(client, "admin.mvp@example.com", "AdminPassword123!")["access_token"])

    cand = _reg_cand(client, "cand.adm@example.com")
    cand_h = auth_headers(_login(client, "cand.adm@example.com")["access_token"])
    rec1 = _reg_rec(client, "rec1.adm@example.com", "Acme Co")
    rec2 = _reg_rec(client, "rec2.adm@example.com", "Beta Co")

    assert client.get("/api/v1/admin/summary", headers=cand_h).status_code == 403
    assert client.get("/api/v1/admin/users", headers=cand_h).status_code == 403
    assert client.get("/api/v1/admin/recruiters", headers=cand_h).status_code == 403

    assert client.patch(f"/api/v1/admin/recruiters/{rec1['id']}/approve", json={"review_note": "Verified"}, headers=admin_h).status_code == 200
    assert client.patch(f"/api/v1/admin/recruiters/{rec2['id']}/reject", json={"review_note": "Rejected"}, headers=admin_h).status_code == 200

    rec1_h = auth_headers(_login(client, "rec1.adm@example.com")["access_token"])
    notifs = client.get("/api/v1/notifications", headers=rec1_h)
    assert notifs.status_code == 200
    assert any(n["event_type"] == "recruiter_approved" for n in notifs.json()["items"])

    summary = client.get("/api/v1/admin/summary", headers=admin_h).json()
    assert summary["total_users"] == 4
    assert summary["candidates_count"] == 1
    assert summary["recruiters_count"] == 2
    assert summary["admins_count"] == 1
    assert summary["approved_recruiters_count"] == 1
    assert summary["rejected_recruiters_count"] == 1
    assert summary["pending_recruiters_count"] == 0

    approved_list = client.get("/api/v1/admin/recruiters", params={"approval_status": "approved"}, headers=admin_h).json()
    assert approved_list["total"] == 1
    assert approved_list["items"][0]["email"] == "rec1.adm@example.com"

    susp = client.patch(
        f"/api/v1/admin/users/{cand['id']}/status",
        json={"account_status": AccountStatus.SUSPENDED.value},
        headers=admin_h,
    )
    assert susp.status_code == 200
    assert susp.json()["account_status"] == "suspended"
    assert client.get("/api/v1/auth/me", headers=cand_h).status_code == 403

    me_admin = client.get("/api/v1/auth/me", headers=admin_h).json()
    assert client.patch(f"/api/v1/admin/users/{me_admin['id']}/status", json={"account_status": "suspended"}, headers=admin_h).status_code == 403


def test_candidate_safe_screening_endpoint(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    with test_session_factory() as db:
        create_admin_user(db, email="admin.scr@example.com", full_name="Admin User", password="AdminPassword123!")
    admin_h = auth_headers(_login(client, "admin.scr@example.com", "AdminPassword123!")["access_token"])

    rec = _reg_rec(client, "rec.scr@example.com")
    client.patch(f"/api/v1/admin/recruiters/{rec['id']}/approve", headers=admin_h)
    rec_h = auth_headers(_login(client, "rec.scr@example.com")["access_token"])

    job = create_published_job(client, rec_h)
    cand1 = _reg_cand(client, "cand1.scr@example.com")
    cand1_h = auth_headers(_login(client, "cand1.scr@example.com")["access_token"])
    _reg_cand(client, "cand2.scr@example.com")
    cand2_h = auth_headers(_login(client, "cand2.scr@example.com")["access_token"])

    app_data = client.post("/api/v1/applications", json={"job_id": job["id"]}, headers=cand1_h).json()
    with test_session_factory() as db:
        db.add(
            ResumeScreening(
                application_id=UUID(app_data["id"]),
                job_id=UUID(job["id"]),
                candidate_user_id=UUID(cand1["id"]),
                provider="openai",
                model_name="gpt-4o-mini",
                status=AIProcessingStatus.COMPLETED,
                overall_score=87.5,
                skills_score=90.0,
                experience_score=80.0,
                education_score=90.0,
                matching_skills=["Python", "FastAPI"],
                missing_skills=["PostgreSQL"],
                extracted_data={"skills": ["Python", "FastAPI"]},
                score_breakdown={"data_completeness": "partial", "missing_information_notes": ["No resume attached."]},
                recommendation_summary="Strong backend fundamentals; highlight database experience.",
            )
        )
        db.commit()

    res = client.get(f"/api/v1/screening/my-applications/{app_data['id']}", headers=cand1_h)
    assert res.status_code == 200
    items = res.json()["items"]
    assert len(items) == 1
    assert items[0]["matching_skills"] == ["Python", "FastAPI"]
    assert "overall_score" not in items[0]
    assert "skills_score" not in items[0]
    assert client.get(f"/api/v1/screening/my-applications/{app_data['id']}", headers=cand2_h).status_code == 403


def test_ai_interview_lifecycle_and_privacy(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
    test_settings: Settings,
) -> None:
    with test_session_factory() as db:
        create_admin_user(db, email="admin.int@example.com", full_name="Admin User", password="AdminPassword123!")
    admin_h = auth_headers(_login(client, "admin.int@example.com", "AdminPassword123!")["access_token"])

    rec = _reg_rec(client, "rec.int@example.com")
    client.patch(f"/api/v1/admin/recruiters/{rec['id']}/approve", headers=admin_h)
    rec_h = auth_headers(_login(client, "rec.int@example.com")["access_token"])

    _reg_cand(client, "cand.int@example.com")
    cand_h = auth_headers(_login(client, "cand.int@example.com")["access_token"])
    _reg_cand(client, "other.int@example.com")
    other_h = auth_headers(_login(client, "other.int@example.com")["access_token"])

    job = create_published_job(client, rec_h, title="Frontend Developer", required_skills=["React", "TypeScript"])
    application = client.post("/api/v1/applications", json={"job_id": job["id"]}, headers=cand_h).json()

    # Unconfigured AI provider -> 503
    assert client.post("/api/v1/interviews", json={"application_id": application["id"], "question_count": 2}, headers=rec_h).status_code == 503

    # rule_based is NOT accepted for AI interviews -> 503
    test_settings.ai_provider = "rule_based"
    assert client.post("/api/v1/interviews", json={"application_id": application["id"], "question_count": 2}, headers=rec_h).status_code == 503

    test_settings.ai_provider = "openai"
    test_settings.ai_api_key = SecretStr("sk-test-placeholder-not-real")

    fake_questions = {
        "questions": [
            {"category": "React", "question_text": "How do you structure reusable state logic in React?", "expected_concepts": ["custom hooks"]},
            {"category": "TypeScript", "question_text": "How do you type asynchronous API errors safely?", "expected_concepts": ["discriminated unions"]},
        ]
    }
    with patch("app.services.ai.interviewer.call_llm_json", return_value=("openai", "gpt-4o-mini", fake_questions)):
        created = client.post(
            "/api/v1/interviews",
            json={"application_id": application["id"], "difficulty": "intermediate", "focus_areas": ["React", "TypeScript"], "question_count": 2, "duration_minutes": 25},
            headers=rec_h,
        )
    assert created.status_code == 201, created.text
    session_id = created.json()["id"]
    assert created.json()["questions"][0]["expected_concepts"] == ["custom hooks"]

    cand_session = client.get("/api/v1/interviews/my-sessions", headers=cand_h).json()["items"][0]
    assert "overall_score" not in cand_session
    assert "expected_concepts" not in cand_session["questions"][0]
    assert client.get(f"/api/v1/interviews/my-sessions/{session_id}", headers=other_h).status_code == 403

    started = client.post(f"/api/v1/interviews/my-sessions/{session_id}/start", headers=cand_h)
    assert started.status_code == 200 and started.json()["status"] == "in_progress"
    q_ids = [q["id"] for q in started.json()["questions"]]

    assert client.post(f"/api/v1/interviews/my-sessions/{session_id}/complete", headers=cand_h).status_code == 422
    for q_id, answer in zip(q_ids, ["I extract custom hooks.", "I use discriminated unions."]):
        assert client.post(f"/api/v1/interviews/my-sessions/{session_id}/answers", json={"question_id": q_id, "answer": answer}, headers=cand_h).status_code == 200

    fake_eval = {
        "overall_score": 88.0,
        "relevance_score": 90.0,
        "technical_score": 86.0,
        "explanation_score": 88.0,
        "problem_solving_score": 87.0,
        "communication_score": 89.0,
        "summary": "Clear, accurate responses.",
        "candidate_feedback": "Good grounding in React and TypeScript patterns.",
        "question_evaluations": [
            {"question_id": q_ids[0], "score": 88.0, "criteria_scores": {"relevance": 90, "technical_understanding": 86, "explanation_quality": 88, "problem_solving": 87, "communication_clarity": 89}, "feedback": "Good hooks answer."},
            {"question_id": q_ids[1], "score": 88.0, "criteria_scores": {"relevance": 90, "technical_understanding": 86, "explanation_quality": 88, "problem_solving": 87, "communication_clarity": 89}, "feedback": "Good TS answer."},
        ],
    }
    with patch("app.services.ai.interviewer.call_llm_json", return_value=("openai", "gpt-4o-mini", fake_eval)):
        completed = client.post(f"/api/v1/interviews/my-sessions/{session_id}/complete", headers=cand_h)
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"
    assert "overall_score" not in completed.json()
    assert client.post(f"/api/v1/interviews/my-sessions/{session_id}/complete", headers=cand_h).status_code == 409

    rec_detail = client.get(f"/api/v1/interviews/manage/{session_id}", headers=rec_h).json()
    assert rec_detail["overall_score"] == 88.0
    notes = client.patch(f"/api/v1/interviews/manage/{session_id}/notes", json={"recruiter_notes": "Advance candidate."}, headers=rec_h).json()
    assert notes["recruiter_notes"] == "Advance candidate."
    assert "recruiter_notes" not in client.get(f"/api/v1/interviews/my-sessions/{session_id}", headers=cand_h).json()
