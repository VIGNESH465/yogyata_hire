"""Full-stack API E2E verification for Admin, Candidate, and Recruiter MVP journeys."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.scripts.bootstrap_admin import create_admin_user
from tests.helpers import auth_headers, make_zip_bytes


def test_complete_mvp_journeys_a_b_c(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
    test_settings: Settings,
) -> None:
    test_settings.ai_provider = "openai"
    test_settings.ai_api_key = SecretStr("sk-test-placeholder-not-real")

    # ============================================================
    # JOURNEY A — Admin Setup & Login
    # ============================================================
    with test_session_factory() as db:
        created, _ = create_admin_user(
            db,
            email="admin.e2e@yogyata.local",
            full_name="Platform Admin",
            password="AdminPassword!123",
        )
        assert created is True

    admin_login = client.post(
        "/api/v1/auth/login",
        json={"email": "admin.e2e@yogyata.local", "password": "AdminPassword!123"},
    )
    assert admin_login.status_code == 200
    admin_h = auth_headers(admin_login.json()["access_token"])

    # Recruiter 1 & Recruiter 2 register (remain pending)
    r1 = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Recruiter One",
            "email": "rec1.e2e@acme.test",
            "password": "Password!123",
            "role": "recruiter",
            "company_name": "Acme Hiring",
        },
    )
    r2 = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Recruiter Two",
            "email": "rec2.e2e@other.test",
            "password": "Password!123",
            "role": "recruiter",
            "company_name": "Other Corp",
        },
    )
    assert r1.status_code == 201 and r2.status_code == 201
    r1_id, r2_id = r1.json()["id"], r2.json()["id"]

    # Pending recruiter cannot post jobs
    r1_pending_h = auth_headers(
        client.post("/api/v1/auth/login", json={"email": "rec1.e2e@acme.test", "password": "Password!123"}).json()["access_token"]
    )
    assert (
        client.post(
            "/api/v1/jobs",
            json={"title": "Blocked", "description": "Should fail while pending.", "location": "Remote", "employment_type": "full_time"},
            headers=r1_pending_h,
        ).status_code
        == 403
    )

    # Admin sees 2 pending, approves r1, rejects r2
    assert len(client.get("/api/v1/admin/recruiters/pending", headers=admin_h).json()) == 2
    assert client.patch(f"/api/v1/admin/recruiters/{r1_id}/approve", json={"review_note": "Approved"}, headers=admin_h).status_code == 200
    assert client.patch(f"/api/v1/admin/recruiters/{r2_id}/reject", json={"review_note": "Denied"}, headers=admin_h).status_code == 200
    assert len(client.get("/api/v1/admin/recruiters/pending", headers=admin_h).json()) == 0
    assert client.post("/api/v1/auth/login", json={"email": "rec2.e2e@other.test", "password": "Password!123"}).status_code == 403

    # ============================================================
    # JOURNEY C (part 1) — Approved Recruiter Profile & Job Posting
    # ============================================================
    rec_h = auth_headers(
        client.post("/api/v1/auth/login", json={"email": "rec1.e2e@acme.test", "password": "Password!123"}).json()["access_token"]
    )
    assert client.patch("/api/v1/profiles/recruiter/me", json={"industry": "SaaS"}, headers=rec_h).status_code == 200

    job_res = client.post(
        "/api/v1/jobs",
        json={
            "title": "Full Stack Engineer",
            "description": "Build FastAPI and React applications with PostgreSQL.",
            "location": "Bengaluru",
            "is_remote": True,
            "employment_type": "full_time",
            "required_skills": ["Python", "FastAPI", "React"],
            "publish_immediately": True,
        },
        headers=rec_h,
    )
    assert job_res.status_code == 201
    job_id = job_res.json()["id"]

    # ============================================================
    # JOURNEY B (part 1) — Candidate Register, Profile, Resume, Apply
    # ============================================================
    cand_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Aarav E2E",
            "email": "aarav.e2e@example.com",
            "password": "Password!123",
            "role": "candidate",
        },
    )
    assert cand_reg.status_code == 201
    cand_login = client.post("/api/v1/auth/login", json={"email": "aarav.e2e@example.com", "password": "Password!123"})
    cand_h = auth_headers(cand_login.json()["access_token"])
    cand_refresh = cand_login.json()["refresh_token"]

    # Update profile & add skill
    assert client.patch("/api/v1/profiles/candidate/me", json={"headline": "Full Stack Developer"}, headers=cand_h).status_code == 200
    assert client.post("/api/v1/profiles/candidate/me/skills", json={"name": "Python", "proficiency": "advanced"}, headers=cand_h).status_code == 201

    # Upload TXT resume (parsed cleanly)
    resume_res = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        files={"file": ("resume.txt", b"Experienced Python, FastAPI, and React engineer.", "text/plain")},
        data={"set_primary": "true"},
        headers=cand_h,
    )
    assert resume_res.status_code == 201
    resume_id = resume_res.json()["id"]

    # Candidate browses & applies
    jobs_pub = client.get("/api/v1/jobs", params={"search": "Full Stack"})
    assert jobs_pub.status_code == 200 and jobs_pub.json()["total"] == 1
    app_res = client.post(
        "/api/v1/applications",
        json={"job_id": job_id, "resume_id": resume_id, "cover_letter": "Excited to contribute."},
        headers=cand_h,
    )
    assert app_res.status_code == 201
    app_id = app_res.json()["id"]

    # Candidate blocked from admin & recruiter endpoints
    assert client.get("/api/v1/admin/summary", headers=cand_h).status_code == 403
    assert client.get("/api/v1/jobs/mine", headers=cand_h).status_code == 403

    # ============================================================
    # JOURNEY C (part 2) — Screening, Assessment, Project, Interview
    # ============================================================
    fake_screening = {
        "overall_score": 89,
        "skills_score": 92,
        "experience_score": 85,
        "education_score": 85,
        "matching_skills": ["Python", "FastAPI", "React"],
        "missing_skills": [],
        "unverified_skills": [],
        "data_completeness": "sufficient",
        "missing_information_notes": [],
        "extracted_data": {"skills": ["Python", "FastAPI", "React"], "summary": "Matches core stack."},
        "score_breakdown": {"notes": "Strong match."},
        "recommendation_summary": "Strong match across required skills; recommend human review.",
    }
    with patch("app.services.screening_service.call_llm_json", return_value=("openai", "gpt-4o-mini", fake_screening)):
        scr_res = client.post(f"/api/v1/screening/applications/{app_id}/run", headers=rec_h)
    assert scr_res.status_code == 201

    # Candidate sees safe screening (no numeric scores)
    cand_scr = client.get(f"/api/v1/screening/my-applications/{app_id}", headers=cand_h)
    assert cand_scr.status_code == 200 and len(cand_scr.json()["items"]) == 1
    assert "overall_score" not in cand_scr.json()["items"][0]

    # Assessment CRUD + assign + candidate start/submit
    asm = client.post(
        "/api/v1/assessments",
        json={"job_id": job_id, "title": "Core Quiz", "duration_minutes": 20, "passing_score": 50, "is_published": True},
        headers=rec_h,
    ).json()
    q = client.post(
        f"/api/v1/assessments/manage/{asm['id']}/questions",
        json={
            "question_type": "single_choice",
            "prompt": "Which HTTP status means Created?",
            "options": ["200", "201", "204"],
            "correct_answers": ["201"],
            "points": 10,
            "order_index": 0,
        },
        headers=rec_h,
    ).json()
    asm_assign = client.post(
        f"/api/v1/assessments/manage/{asm['id']}/assign",
        json={"application_id": app_id},
        headers=rec_h,
    ).json()
    client.post(f"/api/v1/assessments/my-assignments/{asm_assign['id']}/start", headers=cand_h)
    asm_sub = client.post(
        f"/api/v1/assessments/my-assignments/{asm_assign['id']}/submit",
        json={"answers": [{"question_id": q["id"], "selected_options": ["201"]}]},
        headers=cand_h,
    )
    assert asm_sub.status_code == 200 and asm_sub.json()["passed"] is True

    # Project CRUD + assign + ZIP upload + AI evaluation
    proj = client.post(
        "/api/v1/projects",
        json={
            "job_id": job_id,
            "title": "API Mini Project",
            "description": "Build a clean REST API with tests and README.",
            "evaluation_criteria": [{"criterion": "Quality", "max_points": 100}],
            "is_published": True,
        },
        headers=rec_h,
    ).json()
    proj_assign = client.post(
        f"/api/v1/projects/manage/{proj['id']}/assign",
        json={"application_id": app_id},
        headers=rec_h,
    ).json()
    zip_bytes = make_zip_bytes({"README.md": "# Mini API", "app/main.py": "print('ok')"})
    proj_sub = client.post(
        f"/api/v1/projects/my-assignments/{proj_assign['id']}/submit",
        files={"file": ("submission.zip", zip_bytes, "application/zip")},
        data={"notes": "Clean repo"},
        headers=cand_h,
    )
    assert proj_sub.status_code == 201
    fake_proj_eval = {
        "overall_score": 85.0,
        "criteria_scores": [{"criterion": "Quality", "score": 85.0, "max_points": 100.0, "reasoning": "Clean structure."}],
        "strengths": ["Clear README"],
        "weaknesses": [],
        "recommendations": ["Add tests"],
        "summary": "Good starter implementation.",
    }
    with patch("app.services.ai.project_evaluator.call_llm_json", return_value=("openai", "gpt-4o-mini", fake_proj_eval)):
        ev_res = client.post(f"/api/v1/projects/submissions/{proj_sub.json()['id']}/evaluate", headers=rec_h)
    assert ev_res.status_code == 201 and ev_res.json()["overall_score"] == 85.0

    # AI Interview assign + answer + complete
    fake_q = {
        "questions": [
            {"category": "FastAPI", "question_text": "How do FastAPI dependencies manage DB sessions?", "expected_concepts": ["yield", "cleanup"]},
            {"category": "React", "question_text": "How do you prevent stale state updates in React?", "expected_concepts": ["functional updater"]},
        ]
    }
    with patch("app.services.ai.interviewer.call_llm_json", return_value=("openai", "gpt-4o-mini", fake_q)):
        iv = client.post(
            "/api/v1/interviews",
            json={"application_id": app_id, "difficulty": "intermediate", "focus_areas": ["FastAPI", "React"], "question_count": 2},
            headers=rec_h,
        ).json()
    client.post(f"/api/v1/interviews/my-sessions/{iv['id']}/start", headers=cand_h)
    for item in iv["questions"]:
        client.post(
            f"/api/v1/interviews/my-sessions/{iv['id']}/answers",
            json={"question_id": item["id"], "answer": "Detailed clear answer."},
            headers=cand_h,
        )
    fake_iv_eval = {
        "overall_score": 86.0,
        "relevance_score": 86.0,
        "technical_score": 86.0,
        "explanation_score": 86.0,
        "problem_solving_score": 86.0,
        "communication_score": 86.0,
        "summary": "Solid answers.",
        "candidate_feedback": "Clear and structured.",
        "question_evaluations": [
            {"question_id": item["id"], "score": 86.0, "criteria_scores": {"relevance": 86, "technical_understanding": 86, "explanation_quality": 86, "problem_solving": 86, "communication_clarity": 86}, "feedback": "Well explained."}
            for item in iv["questions"]
        ],
    }
    with patch("app.services.ai.interviewer.call_llm_json", return_value=("openai", "gpt-4o-mini", fake_iv_eval)):
        iv_done = client.post(f"/api/v1/interviews/my-sessions/{iv['id']}/complete", headers=cand_h)
    assert iv_done.status_code == 200 and iv_done.json()["status"] == "completed"

    # Hiring decision -> Offer draft/send/accept -> Onboarding -> Task complete
    dec = client.post(
        f"/api/v1/hiring/applications/{app_id}/decisions",
        json={"decision": "select", "reason": "Strong across all stages", "feedback": "Congratulations!"},
        headers=rec_h,
    )
    assert dec.status_code == 201

    offer = client.post(
        "/api/v1/offers",
        json={
            "application_id": app_id,
            "job_title": "Full Stack Engineer",
            "compensation_amount": 1200000,
            "compensation_currency": "INR",
            "compensation_period": "annual",
            "employment_type": "full_time",
            "start_date": (date.today() + timedelta(days=30)).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=14)).isoformat(),
            "send_immediately": False,
        },
        headers=rec_h,
    ).json()
    assert offer["status"] == "draft"
    sent = client.post(f"/api/v1/offers/{offer['id']}/send", headers=rec_h).json()
    assert sent["status"] == "sent"
    accepted = client.post(f"/api/v1/offers/{offer['id']}/accept", headers=cand_h).json()
    assert accepted["status"] == "accepted"

    onb_list = client.get("/api/v1/onboarding/manage", headers=rec_h).json()["items"]
    assert len(onb_list) == 1
    onb_id = onb_list[0]["id"]
    task = client.post(
        f"/api/v1/onboarding/{onb_id}/tasks",
        json={"title": "Confirm joining date", "is_required": True, "order_index": 0},
        headers=rec_h,
    ).json()
    task_done = client.patch(
        f"/api/v1/onboarding/{onb_id}/tasks/{task['id']}/status",
        json={"status": "completed", "candidate_notes": "Confirmed."},
        headers=cand_h,
    )
    assert task_done.status_code == 200 and task_done.json()["status"] == "completed"

    # Notifications exist for candidate and recruiter
    assert client.get("/api/v1/notifications", headers=cand_h).json()["total"] >= 4
    assert client.get("/api/v1/notifications", headers=rec_h).json()["total"] >= 3

    # Admin summary reflects all created records
    summary = client.get("/api/v1/admin/summary", headers=admin_h).json()
    assert summary["total_jobs_count"] == 1
    assert summary["total_applications_count"] == 1

    # Logout revokes refresh token
    assert client.post("/api/v1/auth/logout", json={"refresh_token": cand_refresh}, headers=cand_h).status_code == 200
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": cand_refresh}).status_code == 401
