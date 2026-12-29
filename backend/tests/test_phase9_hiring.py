"""Comprehensive Phase 9 tests for hiring decisions, review packets, privacy, auth, and atomicity."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from unittest.mock import patch
from uuid import UUID

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings
from app.models.application import ApplicationStatusHistory, JobApplication
from app.models.enums import ApplicationStatus, NotificationEventType, RecruiterApprovalStatus
from app.models.hiring_decision import HiringDecision
from app.models.user import User
from app.scripts.bootstrap_admin import create_admin_user
from tests.helpers import (
    auth_headers,
    create_published_job,
    make_zip_bytes,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def _admin_headers(client: TestClient, sf: sessionmaker[Session], email: str = "admin_p9@yogyata.local") -> dict[str, str]:
    with sf() as db:
        create_admin_user(db, email, "Phase 9 Admin", "AdminPassword!123")
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "AdminPassword!123"},
    ).json()["access_token"]
    return auth_headers(token)


def _setup_app(client: TestClient, sf: sessionmaker[Session], suffix: str):
    rec_u, rec_hdr = register_and_login_recruiter(client, sf, email=f"rec_p9_{suffix}@example.com")
    cand_u, cand_hdr = register_and_login_candidate(client, f"cand_p9_{suffix}@example.com")
    job = create_published_job(client, rec_hdr)
    app_data = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job["id"]}).json()
    return rec_u, rec_hdr, cand_u, cand_hdr, job, app_data


def test_all_decision_types_transitions_hold_and_privacy(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr, _, cand_hdr, job, application = _setup_app(client, test_session_factory, "flow")
    app_id = application["id"]

    # Validation: explicit null decision or missing decision -> 422
    assert client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": None}).status_code == 422
    assert client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={}).status_code == 422

    # HOLD: keeps status 'applied', no status_history entry, no candidate notification, whitespace -> None
    hold_resp = client.post(
        f"/api/v1/hiring/applications/{app_id}/decisions",
        headers=rec_hdr,
        json={"decision": "hold", "reason": "   ", "feedback": "  ", "internal_notes": "  Wait for panel  "},
    )
    assert hold_resp.status_code == 201, hold_resp.text
    hold = hold_resp.json()
    assert hold["previous_application_status"] == "applied"
    assert hold["new_application_status"] == "applied"
    assert hold["reason"] is None
    assert hold["feedback"] is None
    assert hold["internal_notes"] == "Wait for panel"

    app_after_hold = client.get(f"/api/v1/applications/{app_id}", headers=cand_hdr).json()
    assert app_after_hold["status"] == "applied"
    assert len(app_after_hold["status_history"]) == 1  # Only initial applied entry

    cand_notifs = client.get("/api/v1/notifications", headers=cand_hdr).json()
    assert not any(n["event_type"] == NotificationEventType.HIRING_DECISION_UPDATED.value for n in cand_notifs["items"])

    # Candidate-safe endpoint hides HOLD decisions completely
    cand_decs = client.get(f"/api/v1/hiring/my-applications/{app_id}/decisions", headers=cand_hdr).json()
    assert cand_decs["total"] == 0
    assert (
        client.get(
            f"/api/v1/hiring/my-applications/{app_id}/decisions?decision=hold",
            headers=cand_hdr,
        ).json()["total"]
        == 0
    )

    # Forward sequence: applied -> shortlisted -> assessment -> project_evaluation -> selected
    secret_reason = "Internal calibration score below L5 bar"
    secret_note = "Do not mention budget band"
    pub_feedback = "Strong API design; moving forward!"

    s1 = client.post(
        f"/api/v1/hiring/applications/{app_id}/decisions",
        headers=rec_hdr,
        json={"decision": "shortlist", "reason": secret_reason, "feedback": pub_feedback, "internal_notes": secret_note},
    )
    assert s1.status_code == 201, s1.text
    assert s1.json()["new_application_status"] == "shortlisted"

    # Duplicate/no-op shortlist -> 409
    assert (
        client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": "shortlist"}).status_code
        == 409
    )

    s2 = client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": "move_to_assessment"})
    assert s2.status_code == 201 and s2.json()["new_application_status"] == "assessment"

    # Invalid backward transition (assessment -> shortlisted) -> 409
    assert (
        client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": "shortlist"}).status_code
        == 409
    )

    s3 = client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": "move_to_project"})
    assert s3.status_code == 201 and s3.json()["new_application_status"] == "project_evaluation"

    # Invalid backward transition (project_evaluation -> assessment) -> 409
    assert (
        client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": "move_to_assessment"}).status_code
        == 409
    )

    s4 = client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": "select", "feedback": "Welcome aboard!"})
    assert s4.status_code == 201 and s4.json()["new_application_status"] == "selected"

    # Candidate privacy: status_history.note and notifications must NEVER leak internal reason/notes
    app_detail = client.get(f"/api/v1/applications/{app_id}", headers=cand_hdr).json()
    for hist in app_detail["status_history"]:
        note = hist["note"] or ""
        assert secret_reason not in note
        assert secret_note not in note

    notifs_after = client.get("/api/v1/notifications", headers=cand_hdr).json()
    hiring_notifs = [n for n in notifs_after["items"] if n["event_type"] == NotificationEventType.HIRING_DECISION_UPDATED.value]
    assert len(hiring_notifs) == 4  # shortlist, assessment, project, select (NOT hold)
    for n in hiring_notifs:
        assert secret_reason not in n["message"]
        assert secret_note not in n["message"]

    # Candidate-safe decision response must omit internal_notes, reason, and decided_by_user_id
    cand_list = client.get(f"/api/v1/hiring/my-applications/{app_id}/decisions?page=1&page_size=2", headers=cand_hdr).json()
    assert cand_list["total"] == 4
    assert len(cand_list["items"]) == 2
    assert cand_list["total_pages"] == 2
    for item in cand_list["items"]:
        assert "internal_notes" not in item
        assert "reason" not in item
        assert "decided_by_user_id" not in item

    shortlist_filtered = client.get(
        f"/api/v1/hiring/my-applications/{app_id}/decisions?decision=shortlist", headers=cand_hdr
    ).json()
    assert shortlist_filtered["total"] == 1
    assert shortlist_filtered["items"][0]["feedback"] == pub_feedback


@pytest.mark.parametrize("terminal_status", ["withdrawn", "rejected", "selected"])
@pytest.mark.parametrize("decision_type", ["hold", "shortlist", "select", "reject"])
def test_terminal_states_block_all_decisions_including_hold(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
    terminal_status: str,
    decision_type: str,
) -> None:
    _, rec_hdr, _, cand_hdr, _, application = _setup_app(client, test_session_factory, f"term_{terminal_status}_{decision_type}")
    app_id = application["id"]

    if terminal_status == "withdrawn":
        assert client.post(f"/api/v1/applications/{app_id}/withdraw", headers=cand_hdr, json={}).status_code == 200
    else:
        assert client.patch(f"/api/v1/applications/{app_id}/status", headers=rec_hdr, json={"status": terminal_status}).status_code == 200

    resp = client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": decision_type})
    assert resp.status_code == 409, resp.text


def test_review_packet_completeness_pipeline_summary_and_pagination(
    app: FastAPI,
    client: TestClient,
    test_settings: Settings,
    test_session_factory: sessionmaker[Session],
) -> None:
    rb_settings = test_settings.model_copy(update={"ai_provider": "rule_based"})
    app.dependency_overrides[get_settings] = lambda: rb_settings

    _, rec_hdr, _, cand_hdr, job, app1 = _setup_app(client, test_session_factory, "pkt")
    _, cand2_hdr = register_and_login_candidate(client, "cand2_p9_pkt@example.com")
    app2 = client.post("/api/v1/applications", headers=cand2_hdr, json={"job_id": job["id"]}).json()
    app1_id = app1["id"]

    # Enrich candidate profile (skills + project)
    client.patch("/api/v1/profiles/candidate/me", headers=cand_hdr, json={"headline": "Backend Dev", "location": "Bengaluru"})
    client.post("/api/v1/profiles/candidate/me/skills", headers=cand_hdr, json={"name": "Python"})
    client.post("/api/v1/profiles/candidate/me/projects", headers=cand_hdr, json={"title": "Smart API", "tech_stack": ["FastAPI"]})

    # Stage 6: AI Screening
    assert client.post(f"/api/v1/screening/applications/{app1_id}/run", headers=rec_hdr).status_code == 201

    # Stage 7: Assessment
    assessment = client.post("/api/v1/assessments", headers=rec_hdr, json={"job_id": job["id"], "title": "Core Quiz", "passing_score": 50.0}).json()
    q = client.post(
        f"/api/v1/assessments/manage/{assessment['id']}/questions",
        headers=rec_hdr,
        json={"question_type": "true_false", "prompt": "PostgreSQL is relational.", "correct_answers": ["true"], "points": 10},
    ).json()
    assert client.patch(f"/api/v1/assessments/manage/{assessment['id']}", headers=rec_hdr, json={"is_published": True}).status_code == 200
    a_assign = client.post(f"/api/v1/assessments/manage/{assessment['id']}/assign", headers=rec_hdr, json={"application_id": app1_id}).json()
    assert client.post(
        f"/api/v1/assessments/my-assignments/{a_assign['id']}/submit",
        headers=cand_hdr,
        json={"answers": [{"question_id": q["id"], "selected_options": ["true"]}]},
    ).status_code == 200

    # Stage 8: Project (both manual + AI evaluation!)
    proj = client.post(
        "/api/v1/projects",
        headers=rec_hdr,
        json={
            "job_id": job["id"],
            "title": "Service Build",
            "description": "Build a clean FastAPI service with tests.",
            "evaluation_criteria": [{"criterion": "Design", "max_points": 50}, {"criterion": "Tests", "max_points": 50}],
            "is_published": True,
        },
    ).json()
    p_assign = client.post(f"/api/v1/projects/manage/{proj['id']}/assign", headers=rec_hdr, json={"application_id": app1_id}).json()
    p_sub = client.post(
        f"/api/v1/projects/my-assignments/{p_assign['id']}/submit",
        headers=cand_hdr,
        files={"file": ("svc.zip", make_zip_bytes({"README.md": "# Service", "app.py": "x=1", "tests/t.py": "pass"}), "application/zip")},
    ).json()
    assert (
        client.post(
            f"/api/v1/projects/submissions/{p_sub['id']}/evaluations/manual",
            headers=rec_hdr,
            json={
                "overall_score": 84.0,
                "criteria_scores": [
                    {"criterion": "Design", "score": 42, "max_points": 50, "reasoning": "Clean."},
                    {"criterion": "Tests", "score": 42, "max_points": 50, "reasoning": "Good."},
                ],
                "summary": "Manual OK",
            },
        ).status_code
        == 201
    )
    assert client.post(f"/api/v1/projects/submissions/{p_sub['id']}/evaluate", headers=rec_hdr).status_code == 201

    # Stage 9: Decisions + Stage 10: Draft offer
    d1 = client.post(f"/api/v1/hiring/applications/{app1_id}/decisions", headers=rec_hdr, json={"decision": "shortlist"}).json()
    d2 = client.post(f"/api/v1/hiring/applications/{app1_id}/decisions", headers=rec_hdr, json={"decision": "select"}).json()
    client.post(f"/api/v1/hiring/applications/{app2['id']}/decisions", headers=rec_hdr, json={"decision": "reject"})
    client.post(
        "/api/v1/offers",
        headers=rec_hdr,
        json={
            "application_id": app1_id,
            "job_title": "Backend Engineer",
            "compensation_amount": 1800000,
            "employment_type": "full_time",
            "start_date": (date.today() + timedelta(days=20)).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "send_immediately": False,
        },
    )

    # Review packet check
    packet = client.get(f"/api/v1/hiring/applications/{app1_id}/review", headers=rec_hdr)
    assert packet.status_code == 200, packet.text
    body = packet.json()
    assert body["candidate_profile"]["headline"] == "Backend Dev"
    assert len(body["candidate_profile"]["skills"]) == 1
    assert body["candidate_profile"]["projects"][0]["title"] == "Smart API"
    assert len(body["status_history"]) == 3  # applied -> shortlisted -> selected
    assert len(body["screenings"]) == 1
    assert len(body["assessments"]) == 1
    assert len(body["assessment_summaries"]) == 1
    assert body["assessment_summaries"][0]["passed"] is True
    assert {e["evaluation_source"] for e in body["project_evaluations"]} == {"manual", "ai"}
    assert body["latest_offer"]["status"] == "draft"
    expected_decision_order = [
        d["id"]
        for d in sorted([d1, d2], key=lambda item: (item["created_at"], item["id"]), reverse=True)
    ]
    assert [d["id"] for d in body["decisions"]] == expected_decision_order

    # Job decisions pagination & filtering
    all_job_decs = client.get(f"/api/v1/hiring/jobs/{job['id']}/decisions?page=1&page_size=2", headers=rec_hdr).json()
    assert all_job_decs["total"] == 3
    assert len(all_job_decs["items"]) == 2
    assert all_job_decs["total_pages"] == 2
    rej_only = client.get(f"/api/v1/hiring/jobs/{job['id']}/decisions?decision=reject", headers=rec_hdr).json()
    assert rej_only["total"] == 1

    # Single decision detail
    single = client.get(f"/api/v1/hiring/decisions/{d2['id']}", headers=rec_hdr)
    assert single.status_code == 200 and single.json()["decision"] == "select"

    # Pipeline summary
    summary = client.get(f"/api/v1/hiring/jobs/{job['id']}/pipeline-summary", headers=rec_hdr).json()
    assert summary["total_applications"] == 2
    assert summary["applications_by_status"]["selected"] == 1
    assert summary["applications_by_status"]["rejected"] == 1
    assert summary["total_decisions"] == 3
    assert summary["decisions_by_type"]["shortlist"] == 1
    assert summary["decisions_by_type"]["select"] == 1
    assert summary["decisions_by_type"]["reject"] == 1


def test_authorization_matrix_and_transaction_atomicity(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    rec_u, rec_hdr, _, cand_hdr, job, application = _setup_app(client, test_session_factory, "auth")
    _, other_rec_hdr = register_and_login_recruiter(client, test_session_factory, email="other_rec_p9@example.com")
    _, other_cand_hdr = register_and_login_candidate(client, "other_cand_p9@example.com")
    admin_hdr = _admin_headers(client, test_session_factory)
    app_id = application["id"]

    # Unauthenticated -> 401
    assert client.get(f"/api/v1/hiring/applications/{app_id}/review").status_code == 401

    # Atomicity: if notification fails, HiringDecision, status, and history roll back cleanly
    with patch("app.services.hiring_decision_service.create_notification", side_effect=RuntimeError("boom")):
        with pytest.raises(RuntimeError, match="boom"):
            client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": "select"})
    with test_session_factory() as db:
        app_row = db.get(JobApplication, UUID(app_id))
        assert app_row.status == ApplicationStatus.APPLIED
        assert db.execute(select(HiringDecision).where(HiringDecision.application_id == UUID(app_id))).scalars().all() == []
        hist_rows = db.execute(select(ApplicationStatusHistory).where(ApplicationStatusHistory.application_id == UUID(app_id))).scalars().all()
        assert len(hist_rows) == 1

    # Create valid decision for read checks
    dec = client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": "shortlist"}).json()

    # Non-owner recruiter & candidate -> 403 on all recruiter routes
    for path in (
        f"/api/v1/hiring/applications/{app_id}/review",
        f"/api/v1/hiring/applications/{app_id}/decisions",
        f"/api/v1/hiring/jobs/{job['id']}/decisions",
        f"/api/v1/hiring/jobs/{job['id']}/pipeline-summary",
        f"/api/v1/hiring/decisions/{dec['id']}",
    ):
        assert client.get(path, headers=other_rec_hdr).status_code == 403
        assert client.get(path, headers=cand_hdr).status_code == 403
        assert client.get(path, headers=admin_hdr).status_code == 200  # Admin read-only!

    assert client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=other_rec_hdr, json={"decision": "reject"}).status_code == 403
    assert client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=cand_hdr, json={"decision": "reject"}).status_code == 403
    assert client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=admin_hdr, json={"decision": "reject"}).status_code == 403
    assert client.get(f"/api/v1/hiring/my-applications/{app_id}/decisions", headers=other_cand_hdr).status_code == 403

    # Reverted-to-pending recruiter blocked (403) across all recruiter routes
    with test_session_factory() as db:
        u = db.get(User, UUID(rec_u["id"]))
        u.recruiter_profile.approval_status = RecruiterApprovalStatus.PENDING
        db.commit()
    for path in (
        f"/api/v1/hiring/applications/{app_id}/review",
        f"/api/v1/hiring/applications/{app_id}/decisions",
        f"/api/v1/hiring/jobs/{job['id']}/decisions",
        f"/api/v1/hiring/jobs/{job['id']}/pipeline-summary",
        f"/api/v1/hiring/decisions/{dec['id']}",
    ):
        assert client.get(path, headers=rec_hdr).status_code == 403
    assert client.post(f"/api/v1/hiring/applications/{app_id}/decisions", headers=rec_hdr, json={"decision": "select"}).status_code == 403
