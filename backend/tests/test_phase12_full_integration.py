"""Phase 12 full cross-module integration, privacy, admin RO, and reverted-recruiter tests."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings
from app.models.enums import NotificationEventType, RecruiterApprovalStatus
from app.models.user import User
from app.scripts.bootstrap_admin import create_admin_user
from tests.helpers import auth_headers, make_zip_bytes


def test_complete_candidate_and_recruiter_lifecycle_with_privacy_and_notifications(
    app: FastAPI,
    client: TestClient,
    test_settings: Settings,
    test_session_factory: sessionmaker[Session],
) -> None:
    """Traces all 13 candidate & 13 recruiter steps end to end across Phases 1–12."""
    rb_settings = test_settings.model_copy(update={"ai_provider": "rule_based"})
    app.dependency_overrides[get_settings] = lambda: rb_settings

    # --- Admin bootstrap & login ---
    with test_session_factory() as db:
        create_admin_user(db, "p12_admin@yogyata.local", "P12 Admin", "AdminPassword!123")
    admin_hdr = auth_headers(
        client.post(
            "/api/v1/auth/login",
            json={"email": "p12_admin@yogyata.local", "password": "AdminPassword!123"},
        ).json()["access_token"]
    )

    # --- Recruiter Step 1–3: Register -> Admin approve -> Company profile ---
    rec_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "P12 Recruiter",
            "email": "p12_rec@example.com",
            "password": "StrongPassword!123",
            "role": "recruiter",
            "company_name": "P12 Corp",
        },
    )
    assert rec_reg.status_code == 201, rec_reg.text
    rec_id = rec_reg.json()["id"]
    rec_hdr = auth_headers(
        client.post(
            "/api/v1/auth/login",
            json={"email": "p12_rec@example.com", "password": "StrongPassword!123"},
        ).json()["access_token"]
    )
    assert client.patch(f"/api/v1/admin/recruiters/{rec_id}/approve", headers=admin_hdr, json={"review_note": "  Verified  "}).status_code == 200
    assert client.patch(f"/api/v1/admin/recruiters/{rec_id}/approve", headers=admin_hdr).status_code == 409
    assert client.patch(
        "/api/v1/profiles/recruiter/me",
        headers=rec_hdr,
        json={"company_description": "Building hiring AI", "contact_email": "hr@p12corp.example"},
    ).status_code == 200

    # --- Recruiter Step 4: Create & publish job ---
    job = client.post(
        "/api/v1/jobs",
        headers=rec_hdr,
        json={
            "title": "Platform Backend Engineer",
            "description": "FastAPI, PostgreSQL, SQLAlchemy 2.0.",
            "location": "Remote",
            "is_remote": True,
            "employment_type": "full_time",
            "required_skills": ["Python", "FastAPI", "PostgreSQL"],
            "publish_immediately": True,
        },
    )
    assert job.status_code == 201, job.text
    job_id = job.json()["id"]

    # --- Candidate Step 1–5: Register -> Profile -> Resume -> Discover -> Apply ---
    cand_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "P12 Candidate",
            "email": "p12_cand@example.com",
            "password": "StrongPassword!123",
            "role": "candidate",
        },
    )
    assert cand_reg.status_code == 201, cand_reg.text
    cand_hdr = auth_headers(
        client.post(
            "/api/v1/auth/login",
            json={"email": "p12_cand@example.com", "password": "StrongPassword!123"},
        ).json()["access_token"]
    )
    assert client.patch("/api/v1/profiles/candidate/me", headers=cand_hdr, json={"headline": "Senior Python Dev"}).status_code == 200
    assert client.post("/api/v1/profiles/candidate/me/skills", headers=cand_hdr, json={"name": "Python"}).status_code == 201
    assert client.post("/api/v1/profiles/candidate/me/skills", headers=cand_hdr, json={"name": "FastAPI"}).status_code == 201
    assert client.post("/api/v1/profiles/candidate/me/projects", headers=cand_hdr, json={"title": "API Engine", "tech_stack": ["PostgreSQL"]}).status_code == 201
    resume = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("resume.txt", b"Python FastAPI PostgreSQL backend engineer 5 years", "text/plain")},
    ).json()

    public_jobs = client.get("/api/v1/jobs?search=Platform").json()
    assert public_jobs["total"] == 1 and public_jobs["items"][0]["id"] == job_id
    assert client.get(f"/api/v1/jobs/{job_id}").status_code == 200

    app_resp = client.post(
        "/api/v1/applications",
        headers=cand_hdr,
        json={"job_id": job_id, "resume_id": resume["id"]},
    )
    assert app_resp.status_code == 201, app_resp.text
    app_id = app_resp.json()["id"]

    # Recruiter Step 5 + Admin RO applicant listing
    assert client.get(f"/api/v1/applications/jobs/{job_id}/applicants", headers=rec_hdr).json()["total"] == 1
    assert client.get(f"/api/v1/applications/jobs/{job_id}/applicants", headers=admin_hdr).json()["total"] == 1
    assert client.get(f"/api/v1/applications/jobs/{job_id}/applicants", headers=cand_hdr).status_code == 403

    # Phase 5 status update note must NOT leak to candidate-facing history
    secret_p5_note = "SECRET_PHASE5_RECRUITER_NOTE"
    upd_s = client.patch(
        f"/api/v1/applications/{app_id}/status",
        headers=rec_hdr,
        json={"status": "screening", "note": secret_p5_note},
    )
    assert upd_s.status_code == 200
    cand_app_detail = client.get(f"/api/v1/applications/{app_id}", headers=cand_hdr).json()
    assert all(secret_p5_note not in (h["note"] or "") for h in cand_app_detail["status_history"])

    # --- Step 6: AI Screening (rule_based) ---
    scr = client.post(f"/api/v1/screening/applications/{app_id}/run", headers=rec_hdr)
    assert scr.status_code == 201 and scr.json()["skills_score"] == 100.0
    assert client.get(f"/api/v1/screening/applications/{app_id}", headers=cand_hdr).status_code == 403

    # --- Step 7: Assessment (create -> publish -> assign -> start -> submit) ---
    assess = client.post("/api/v1/assessments", headers=rec_hdr, json={"job_id": job_id, "title": "Core Test", "passing_score": 50.0, "duration_minutes": 30}).json()
    q = client.post(
        f"/api/v1/assessments/manage/{assess['id']}/questions",
        headers=rec_hdr,
        json={"question_type": "true_false", "prompt": "FastAPI validates via Pydantic.", "correct_answers": ["true"], "points": 10},
    ).json()
    assert client.patch(f"/api/v1/assessments/manage/{assess['id']}", headers=rec_hdr, json={"is_published": True}).status_code == 200
    a_assign = client.post(f"/api/v1/assessments/manage/{assess['id']}/assign", headers=rec_hdr, json={"application_id": app_id}).json()
    assert client.post(f"/api/v1/assessments/my-assignments/{a_assign['id']}/start", headers=cand_hdr).status_code == 200
    a_sub = client.post(
        f"/api/v1/assessments/my-assignments/{a_assign['id']}/submit",
        headers=cand_hdr,
        json={"answers": [{"question_id": q["id"], "selected_options": ["true"]}]},
    )
    assert a_sub.status_code == 200 and a_sub.json()["passed"] is True

    # --- Step 8: Project (create -> publish -> assign -> ZIP submit -> manual + AI eval) ---
    proj = client.post(
        "/api/v1/projects",
        headers=rec_hdr,
        json={
            "job_id": job_id,
            "title": "Service Build",
            "description": "Implement a FastAPI service with README and tests.",
            "requirements": "Must include pytest tests and FastAPI routes.",
            "evaluation_criteria": [{"criterion": "Design", "max_points": 50}, {"criterion": "Tests", "max_points": 50}],
            "is_published": True,
        },
    ).json()
    p_assign = client.post(f"/api/v1/projects/manage/{proj['id']}/assign", headers=rec_hdr, json={"application_id": app_id}).json()
    p_sub = client.post(
        f"/api/v1/projects/my-assignments/{p_assign['id']}/submit",
        headers=cand_hdr,
        files={"file": ("svc.zip", make_zip_bytes({"README.md": "# FastAPI service", "app.py": "x=1", "tests/test_x.py": "def test_ok(): pass"}), "application/zip")},
    )
    assert p_sub.status_code == 201, p_sub.text
    p_sub_id = p_sub.json()["id"]
    assert client.post(
        f"/api/v1/projects/submissions/{p_sub_id}/evaluations/manual",
        headers=rec_hdr,
        json={
            "overall_score": 86.0,
            "criteria_scores": [
                {"criterion": "Design", "score": 43, "max_points": 50, "reasoning": "Clean"},
                {"criterion": "Tests", "score": 43, "max_points": 50, "reasoning": "Solid"},
            ],
            "summary": "Manual review passed.",
        },
    ).status_code == 201
    assert client.post(f"/api/v1/projects/submissions/{p_sub_id}/evaluate", headers=rec_hdr).status_code == 201

    # --- Step 9–10: Consolidated Review Packet -> HOLD -> Select -> Candidate Privacy ---
    pkt = client.get(f"/api/v1/hiring/applications/{app_id}/review", headers=rec_hdr).json()
    assert pkt["candidate_profile"]["headline"] == "Senior Python Dev"
    assert len(pkt["screenings"]) == 1
    assert len(pkt["assessments"]) == 1
    assert {e["evaluation_source"] for e in pkt["project_evaluations"]} == {"manual", "ai"}

    secret_hold = "INTERNAL_HOLD_REASON_P12"
    assert client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": "hold", "internal_notes": secret_hold}).status_code == 201
    assert client.post(
        f"/api/v1/hiring/applications/{app_id}/decisions",
        headers=rec_hdr,
        json={"decision": "select", "reason": "SECRET_P9_REASON", "feedback": "Welcome!", "internal_notes": "SECRET_P9_NOTE"},
    ).status_code == 201

    cand_decs = client.get(f"/api/v1/hiring/my-applications/{app_id}/decisions", headers=cand_hdr).json()
    assert cand_decs["total"] == 1  # HOLD hidden
    assert cand_decs["items"][0]["feedback"] == "Welcome!"
    assert "reason" not in cand_decs["items"][0] and "internal_notes" not in cand_decs["items"][0]

    # --- Step 11: Offer (create -> send -> accept -> auto onboarding) ---
    offer = client.post(
        "/api/v1/offers",
        headers=rec_hdr,
        json={
            "application_id": app_id,
            "job_title": "Platform Backend Engineer",
            "compensation_amount": 2600000,
            "employment_type": "full_time",
            "start_date": (date.today() + timedelta(days=14)).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
            "send_immediately": True,
        },
    )
    assert offer.status_code == 201, offer.text
    assert client.post(f"/api/v1/offers/{offer.json()['id']}/accept", headers=cand_hdr).status_code == 200

    # --- Step 12: Onboarding tasks -> complete -> ONBOARDING_COMPLETED ---
    ob = client.get("/api/v1/onboarding/me", headers=cand_hdr).json()["items"][0]
    t_req = client.post(f"/api/v1/onboarding/{ob['id']}/tasks", headers=rec_hdr, json={"title": "Sign agreement", "is_required": True}).json()
    client.post(f"/api/v1/onboarding/{ob['id']}/tasks", headers=rec_hdr, json={"title": "Optional coffee chat", "is_required": False})
    assert client.patch(f"/api/v1/onboarding/{ob['id']}/tasks/{t_req['id']}/status", headers=cand_hdr, json={"status": "completed"}).status_code == 200
    ob_final = client.get(f"/api/v1/onboarding/{ob['id']}", headers=admin_hdr).json()
    assert ob_final["status"] == "completed"
    assert ob_final["progress_percentage"] == 50.0
    assert ob_final["required_progress_percentage"] == 100.0

    # --- Step 13: Verify complete notification coverage & zero leaks ---
    cand_events = {n["event_type"] for n in client.get("/api/v1/notifications?page_size=100", headers=cand_hdr).json()["items"]}
    rec_events = {n["event_type"] for n in client.get("/api/v1/notifications?page_size=100", headers=rec_hdr).json()["items"]}
    assert {
        NotificationEventType.APPLICATION_SUBMITTED.value,
        NotificationEventType.APPLICATION_STATUS_CHANGED.value,
        NotificationEventType.ASSESSMENT_ASSIGNED.value,
        NotificationEventType.ASSESSMENT_COMPLETED.value,
        NotificationEventType.PROJECT_ASSIGNED.value,
        NotificationEventType.PROJECT_EVALUATED.value,
        NotificationEventType.HIRING_DECISION_UPDATED.value,
        NotificationEventType.OFFER_RECEIVED.value,
        NotificationEventType.ONBOARDING_TASK_ASSIGNED.value,
        NotificationEventType.ONBOARDING_COMPLETED.value,
    }.issubset(cand_events)
    assert {
        NotificationEventType.APPLICATION_SUBMITTED.value,
        NotificationEventType.ASSESSMENT_COMPLETED.value,
        NotificationEventType.PROJECT_SUBMITTED.value,
        NotificationEventType.PROJECT_EVALUATED.value,
        NotificationEventType.OFFER_ACCEPTED.value,
        NotificationEventType.ONBOARDING_TASK_COMPLETED.value,
        NotificationEventType.ONBOARDING_COMPLETED.value,
    }.issubset(rec_events)

    # --- Reverted recruiter loses access across ALL modules immediately ---
    with test_session_factory() as db:
        u = db.get(User, UUID(rec_id))
        u.recruiter_profile.approval_status = RecruiterApprovalStatus.PENDING
        db.commit()
    for path in (
        f"/api/v1/applications/jobs/{job_id}/applicants",
        f"/api/v1/screening/applications/{app_id}",
        f"/api/v1/assessments/manage/{assess['id']}",
        f"/api/v1/projects/manage/{proj['id']}",
        f"/api/v1/hiring/applications/{app_id}/review",
        f"/api/v1/offers/{offer.json()['id']}",
        f"/api/v1/onboarding/{ob['id']}",
    ):
        assert client.get(path, headers=rec_hdr).status_code == 403, f"Expected 403 for {path}"
