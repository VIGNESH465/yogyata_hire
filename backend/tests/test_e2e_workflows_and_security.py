"""End-to-end integration tests covering all 7 Yogyata workflows, headers, and rate limits."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings
from app.main import create_app
from app.scripts.bootstrap_admin import create_admin_user
from tests.helpers import auth_headers, make_zip_bytes


def test_all_seven_end_to_end_workflows(
    app: FastAPI,
    client: TestClient,
    test_settings: Settings,
    test_session_factory: sessionmaker[Session],
) -> None:
    # Enable explicit deterministic rule_based provider for full E2E screening + project evaluation
    rb_settings = test_settings.model_copy(update={"ai_provider": "rule_based"})
    app.dependency_overrides[get_settings] = lambda: rb_settings

    # Workflow 2: Recruiter registration -> admin approval -> job posting
    with test_session_factory() as db:
        create_admin_user(db, "e2e_admin@yogyata.local", "Admin E2E", "AdminPassword!123")
    admin_hdr = auth_headers(
        client.post(
            "/api/v1/auth/login",
            json={"email": "e2e_admin@yogyata.local", "password": "AdminPassword!123"},
        ).json()["access_token"]
    )

    rec_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "E2E Recruiter",
            "email": "e2e_rec@example.com",
            "password": "StrongPassword!123",
            "role": "recruiter",
            "company_name": "Yogyata Labs",
        },
    ).json()
    rec_hdr = auth_headers(
        client.post(
            "/api/v1/auth/login",
            json={"email": "e2e_rec@example.com", "password": "StrongPassword!123"},
        ).json()["access_token"]
    )
    assert client.patch(f"/api/v1/admin/recruiters/{rec_reg['id']}/approve", headers=admin_hdr).status_code == 200

    job = client.post(
        "/api/v1/jobs",
        headers=rec_hdr,
        json={
            "title": "Fullstack Engineer",
            "description": "FastAPI, PostgreSQL, React role.",
            "location": "Remote",
            "is_remote": True,
            "employment_type": "full_time",
            "required_skills": ["Python", "FastAPI", "PostgreSQL"],
            "publish_immediately": True,
        },
    ).json()

    # Workflow 1: Candidate registration -> profile creation -> job application
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "E2E Candidate",
            "email": "e2e_cand@example.com",
            "password": "StrongPassword!123",
            "role": "candidate",
        },
    )
    cand_hdr = auth_headers(
        client.post(
            "/api/v1/auth/login",
            json={"email": "e2e_cand@example.com", "password": "StrongPassword!123"},
        ).json()["access_token"]
    )
    client.patch("/api/v1/profiles/candidate/me", headers=cand_hdr, json={"headline": "Python Engineer"})
    client.post("/api/v1/profiles/candidate/me/skills", headers=cand_hdr, json={"name": "Python"})
    client.post("/api/v1/profiles/candidate/me/skills", headers=cand_hdr, json={"name": "FastAPI"})
    resume = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("cv.txt", b"Python FastAPI PostgreSQL 3 years", "text/plain")},
    ).json()
    application = client.post(
        "/api/v1/applications",
        headers=cand_hdr,
        json={"job_id": job["id"], "resume_id": resume["id"]},
    ).json()
    app_id = application["id"]

    # Workflow 3: Candidate application -> AI screening
    screening = client.post(f"/api/v1/screening/applications/{app_id}/run", headers=rec_hdr)
    assert screening.status_code == 201
    assert screening.json()["skills_score"] == 100.0

    # Workflow 4: Assessment assignment -> candidate submission -> evaluation
    assessment = client.post(
        "/api/v1/assessments",
        headers=rec_hdr,
        json={"job_id": job["id"], "title": "Python Quiz", "passing_score": 50.0},
    ).json()
    q = client.post(
        f"/api/v1/assessments/manage/{assessment['id']}/questions",
        headers=rec_hdr,
        json={
            "question_type": "true_false",
            "prompt": "FastAPI supports Pydantic v2.",
            "correct_answers": ["true"],
            "points": 10.0,
        },
    ).json()
    assign_a = client.post(
        f"/api/v1/assessments/manage/{assessment['id']}/assign",
        headers=rec_hdr,
        json={"application_id": app_id},
    ).json()
    sub_a = client.post(
        f"/api/v1/assessments/my-assignments/{assign_a['id']}/submit",
        headers=cand_hdr,
        json={"answers": [{"question_id": q["id"], "selected_options": ["true"]}]},
    ).json()
    assert sub_a["status"] == "evaluated"
    assert sub_a["passed"] is True

    # Workflow 5: Project assignment -> ZIP submission -> AI evaluation
    proj = client.post(
        "/api/v1/projects",
        headers=rec_hdr,
        json={
            "job_id": job["id"],
            "title": "Mini API",
            "description": "Build a clean API with README and tests.",
            "is_published": True,
        },
    ).json()
    assign_p = client.post(
        f"/api/v1/projects/manage/{proj['id']}/assign",
        headers=rec_hdr,
        json={"application_id": app_id},
    ).json()
    sub_p = client.post(
        f"/api/v1/projects/my-assignments/{assign_p['id']}/submit",
        headers=cand_hdr,
        files={"file": ("proj.zip", make_zip_bytes({"README.md": "# Mini API", "app.py": "x=1", "tests/t.py": "pass"}), "application/zip")},
    ).json()
    eval_p = client.post(f"/api/v1/projects/submissions/{sub_p['id']}/evaluate", headers=rec_hdr).json()
    assert eval_p["status"] == "completed"

    # Workflow 6: Recruiter hiring decision -> offer creation
    packet = client.get(f"/api/v1/hiring/applications/{app_id}/review", headers=rec_hdr).json()
    assert len(packet["screenings"]) == 1
    assert len(packet["assessments"]) == 1
    assert len(packet["project_evaluations"]) == 1

    client.post(
        f"/api/v1/hiring/applications/{app_id}/decisions",
        headers=rec_hdr,
        json={"decision": "select", "reason": "Passed all stages."},
    )
    offer = client.post(
        "/api/v1/offers",
        headers=rec_hdr,
        json={
            "application_id": app_id,
            "job_title": "Fullstack Engineer",
            "compensation_amount": 2200000,
            "employment_type": "full_time",
            "start_date": (date.today() + timedelta(days=14)).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "send_immediately": True,
        },
    ).json()

    # Workflow 7: Candidate offer acceptance -> onboarding
    accepted = client.post(f"/api/v1/offers/{offer['id']}/accept", headers=cand_hdr).json()
    assert accepted["status"] == "accepted"
    ob_list = client.get("/api/v1/onboarding/me", headers=cand_hdr).json()["items"]
    assert len(ob_list) == 1
    task = client.post(
        f"/api/v1/onboarding/{ob_list[0]['id']}/tasks",
        headers=rec_hdr,
        json={"title": "Laptop setup"},
    ).json()
    client.patch(
        f"/api/v1/onboarding/{ob_list[0]['id']}/tasks/{task['id']}/status",
        headers=cand_hdr,
        json={"status": "completed"},
    )
    assert client.get(f"/api/v1/onboarding/{ob_list[0]['id']}", headers=rec_hdr).json()["status"] == "completed"


def test_security_headers_and_rate_limiting(
    test_settings: Settings,
    test_session_factory: sessionmaker[Session],
) -> None:
    from app.database.connection import get_db

    limited_settings = test_settings.model_copy(
        update={"rate_limit_enabled": True, "rate_limit_auth_per_minute": 2}
    )
    limited_app = create_app(settings=limited_settings)

    def _override_db():
        db = test_session_factory()
        try:
            yield db
        finally:
            db.close()

    limited_app.dependency_overrides[get_settings] = lambda: limited_settings
    limited_app.dependency_overrides[get_db] = _override_db

    with TestClient(limited_app) as c:
        health = c.get("/api/v1/health")
        assert health.status_code == 200
        assert health.headers.get("x-content-type-options") == "nosniff"
        assert health.headers.get("x-frame-options") == "DENY"
        assert health.headers.get("x-request-id")

        # 3rd auth POST hits rate limit (429)
        assert c.post("/api/v1/auth/logout", json={"refresh_token": "bad1"}).status_code == 401
        assert c.post("/api/v1/auth/logout", json={"refresh_token": "bad2"}).status_code == 401
        third = c.post("/api/v1/auth/logout", json={"refresh_token": "bad3"})
        assert third.status_code == 429
