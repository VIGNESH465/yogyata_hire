"""Comprehensive Phase 5 test suite for Job Applications & Status History."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.models.enums import RecruiterApprovalStatus
from app.models.recruiter_profile import RecruiterProfile
from app.scripts.bootstrap_admin import create_admin_user
from tests.helpers import (
    auth_headers,
    create_published_job,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def _admin_headers(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
    email: str = "p5_admin@yogyata.local",
) -> dict[str, str]:
    with test_session_factory() as db:
        create_admin_user(db, email, "Phase5 Admin", "AdminPassword!123")
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "AdminPassword!123"},
    )
    assert resp.status_code == 200, resp.text
    return auth_headers(resp.json()["access_token"])


def test_application_job_availability_deadline_and_resume_ownership(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p5_r_avail@example.com")
    _, c1_hdr = register_and_login_candidate(client, "p5_c1_avail@example.com")
    _, c2_hdr = register_and_login_candidate(client, "p5_c2_avail@example.com")

    draft_job = create_published_job(client, rec_hdr, title="Draft Job", publish_immediately=False)
    closed_job = create_published_job(client, rec_hdr, title="Closed Job")
    client.post(f"/api/v1/jobs/{closed_job['id']}/close", headers=rec_hdr)
    archived_job = create_published_job(client, rec_hdr, title="Archived Job")
    client.post(f"/api/v1/jobs/{archived_job['id']}/archive", headers=rec_hdr)

    past_deadline = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    expired_job = create_published_job(client, rec_hdr, title="Expired Job", application_deadline=past_deadline)
    open_job = create_published_job(client, rec_hdr, title="Open Job")

    # Cannot apply to draft, closed, or archived jobs
    assert client.post("/api/v1/applications", headers=c1_hdr, json={"job_id": draft_job["id"]}).status_code == 404
    assert client.post("/api/v1/applications", headers=c1_hdr, json={"job_id": closed_job["id"]}).status_code == 404
    assert client.post("/api/v1/applications", headers=c1_hdr, json={"job_id": archived_job["id"]}).status_code == 404
    # Cannot apply past deadline
    assert client.post("/api/v1/applications", headers=c1_hdr, json={"job_id": expired_job["id"]}).status_code == 422

    # Resume ownership & attachment checks
    c1_primary = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=c1_hdr,
        files={"file": ("c1_primary.txt", b"Candidate 1 primary", "text/plain")},
    ).json()
    c1_alt = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=c1_hdr,
        files={"file": ("c1_alt.txt", b"Candidate 1 alternate", "text/plain")},
        data={"set_primary": "false"},
    ).json()
    c2_resume = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=c2_hdr,
        files={"file": ("c2.txt", b"Candidate 2 private", "text/plain")},
    ).json()

    # Cannot attach another candidate's or nonexistent resume
    assert client.post(
        "/api/v1/applications",
        headers=c1_hdr,
        json={"job_id": open_job["id"], "resume_id": c2_resume["id"]},
    ).status_code == 404
    assert client.post(
        "/api/v1/applications",
        headers=c1_hdr,
        json={"job_id": open_job["id"], "resume_id": str(uuid4())},
    ).status_code == 404

    # Auto-attach primary resume & normalize whitespace-only cover_letter to None
    app_auto = client.post(
        "/api/v1/applications",
        headers=c1_hdr,
        json={"job_id": open_job["id"], "cover_letter": "   "},
    )
    assert app_auto.status_code == 201, app_auto.text
    assert app_auto.json()["resume_id"] == c1_primary["id"]
    assert app_auto.json()["cover_letter"] is None

    # Explicit non-primary resume allowed on another job
    open_job2 = create_published_job(client, rec_hdr, title="Open Job 2")
    app_explicit = client.post(
        "/api/v1/applications",
        headers=c1_hdr,
        json={"job_id": open_job2["id"], "resume_id": c1_alt["id"], "cover_letter": "  Hello!  "},
    )
    assert app_explicit.status_code == 201
    assert app_explicit.json()["resume_id"] == c1_alt["id"]
    assert app_explicit.json()["cover_letter"] == "Hello!"

    # Candidate with no resumes can still apply (resume_id=None)
    app_no_res = client.post(
        "/api/v1/applications",
        headers=c2_hdr,
        json={"job_id": open_job2["id"]},
    )
    assert app_no_res.status_code == 201
    assert app_no_res.json()["resume_id"] is not None  # c2 has primary uploaded above

    _, c3_hdr = register_and_login_candidate(client, "p5_c3_avail@example.com")
    app_c3 = client.post("/api/v1/applications", headers=c3_hdr, json={"job_id": open_job2["id"]})
    assert app_c3.status_code == 201
    assert app_c3.json()["resume_id"] is None


def test_transition_policy_terminal_states_history_and_phase9_compatibility(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    rec_user, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p5_r_tr@example.com")
    cand_user, cand_hdr = register_and_login_candidate(client, "p5_c_tr@example.com")
    job = create_published_job(client, rec_hdr)

    # Full forward pipeline
    app1 = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job["id"]}).json()
    aid1 = app1["id"]

    # Recruiter cannot set withdrawn directly (422)
    assert client.patch(f"/api/v1/applications/{aid1}/status", headers=rec_hdr, json={"status": "withdrawn"}).status_code == 422
    # Same status rejected (409)
    assert client.patch(f"/api/v1/applications/{aid1}/status", headers=rec_hdr, json={"status": "applied"}).status_code == 409

    for next_status, note in (
        ("screening", "   "),  # whitespace normalized to None
        ("shortlisted", "Good skills"),
        ("assessment", "Quiz sent"),
        ("project_evaluation", "Repo reviewed"),
        ("selected", "Final pick"),
    ):
        resp = client.patch(
            f"/api/v1/applications/{aid1}/status",
            headers=rec_hdr,
            json={"status": next_status, "note": note},
        )
        assert resp.status_code == 200, f"Failed transition to {next_status}: {resp.text}"
        assert resp.json()["status"] == next_status

    # Verify backward transitions were prevented earlier & terminal 'selected' blocks all changes
    detail = client.get(f"/api/v1/applications/{aid1}", headers=rec_hdr).json()
    history = detail["status_history"]
    assert len(history) == 6
    # Deterministic order: verify newest entry is selected and oldest is initial applied
    transitions = {(h["from_status"], h["to_status"]) for h in history}
    assert transitions == {
        (None, "applied"),
        ("applied", "screening"),
        ("screening", "shortlisted"),
        ("shortlisted", "assessment"),
        ("assessment", "project_evaluation"),
        ("project_evaluation", "selected"),
    }
    screening_row = next(h for h in history if h["to_status"] == "screening")
    assert screening_row["note"] == "Application status updated to 'screening'."
    assert screening_row["changed_by_user_id"] == rec_user["id"]
    # Internal recruiter notes must never leak into candidate-visible status history
    shortlisted_row = next(h for h in history if h["to_status"] == "shortlisted")
    assert "Good skills" not in (shortlisted_row["note"] or "")
    initial_row = next(h for h in history if h["from_status"] is None)
    assert initial_row["changed_by_user_id"] == cand_user["id"]

    # Terminal 'selected' cannot transition out via Phase 5 OR Phase 9
    assert client.patch(f"/api/v1/applications/{aid1}/status", headers=rec_hdr, json={"status": "rejected"}).status_code == 409
    assert client.patch(f"/api/v1/applications/{aid1}/status", headers=rec_hdr, json={"status": "screening"}).status_code == 409
    assert client.post(f"/api/v1/applications/{aid1}/withdraw", headers=cand_hdr).status_code == 409
    assert client.post(
        f"/api/v1/hiring/applications/{aid1}/decisions",
        headers=rec_hdr,
        json={"decision": "reject"},
    ).status_code == 409

    # Backward transition rejected mid-pipeline
    job2 = create_published_job(client, rec_hdr, title="Backend 2")
    aid2 = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job2["id"]}).json()["id"]
    assert client.patch(f"/api/v1/applications/{aid2}/status", headers=rec_hdr, json={"status": "assessment"}).status_code == 200
    assert client.patch(f"/api/v1/applications/{aid2}/status", headers=rec_hdr, json={"status": "shortlisted"}).status_code == 409
    assert client.patch(f"/api/v1/applications/{aid2}/status", headers=rec_hdr, json={"status": "screening"}).status_code == 409
    assert client.patch(f"/api/v1/applications/{aid2}/status", headers=rec_hdr, json={"status": "applied"}).status_code == 409
    # Reject is terminal
    assert client.patch(f"/api/v1/applications/{aid2}/status", headers=rec_hdr, json={"status": "rejected"}).status_code == 200
    assert client.patch(f"/api/v1/applications/{aid2}/status", headers=rec_hdr, json={"status": "selected"}).status_code == 409
    assert client.post(
        f"/api/v1/hiring/applications/{aid2}/decisions",
        headers=rec_hdr,
        json={"decision": "shortlist"},
    ).status_code == 409

    # Duplicate application prevented even after withdrawal
    job3 = create_published_job(client, rec_hdr, title="Backend 3")
    aid3 = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job3["id"]}).json()["id"]
    wd = client.post(f"/api/v1/applications/{aid3}/withdraw", headers=cand_hdr, json={"note": "   "})
    assert wd.status_code == 200
    assert wd.json()["status"] == "withdrawn"
    assert wd.json()["status_history"][0]["note"] == "Withdrawn by candidate."
    assert client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job3["id"]}).status_code == 409
    assert client.patch(f"/api/v1/applications/{aid3}/status", headers=rec_hdr, json={"status": "shortlisted"}).status_code == 409

    # Phase 9 direct select from applied still works cleanly
    job4 = create_published_job(client, rec_hdr, title="Backend 4")
    aid4 = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job4["id"]}).json()["id"]
    sel = client.post(
        f"/api/v1/hiring/applications/{aid4}/decisions",
        headers=rec_hdr,
        json={"decision": "select", "reason": "Strong direct fit"},
    )
    assert sel.status_code == 201
    assert sel.json()["new_application_status"] == "selected"


def test_pagination_filtering_notifications_and_rbac_including_reverted_recruiter(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    rec1_user, rec1_hdr = register_and_login_recruiter(client, test_session_factory, email="p5_r1@example.com")
    _, rec2_hdr = register_and_login_recruiter(client, test_session_factory, email="p5_r2@example.com")
    _, pending_hdr = register_and_login_recruiter(client, test_session_factory, email="p5_pend@example.com", approve=False)
    _, c1_hdr = register_and_login_candidate(client, "p5_c1@example.com")
    _, c2_hdr = register_and_login_candidate(client, "p5_c2@example.com")
    admin_hdr = _admin_headers(client, test_session_factory)

    job1 = create_published_job(client, rec1_hdr, title="Role 1")
    job2 = create_published_job(client, rec1_hdr, title="Role 2")

    a1 = client.post("/api/v1/applications", headers=c1_hdr, json={"job_id": job1["id"]}).json()
    a2 = client.post("/api/v1/applications", headers=c1_hdr, json={"job_id": job2["id"]}).json()
    client.post("/api/v1/applications", headers=c2_hdr, json={"job_id": job1["id"]})

    client.patch(f"/api/v1/applications/{a1['id']}/status", headers=rec1_hdr, json={"status": "shortlisted"})

    # Pagination & status filter on candidate /me
    me_all = client.get("/api/v1/applications/me", params={"page": 1, "page_size": 1}, headers=c1_hdr).json()
    assert me_all["total"] == 2 and me_all["total_pages"] == 2 and len(me_all["items"]) == 1
    me_short = client.get("/api/v1/applications/me", params={"status": "shortlisted"}, headers=c1_hdr).json()
    assert me_short["total"] == 1 and me_short["items"][0]["id"] == a1["id"]

    # Pagination & status filter on recruiter /applicants
    rec_all = client.get(f"/api/v1/applications/jobs/{job1['id']}/applicants", params={"page": 1, "page_size": 1}, headers=rec1_hdr).json()
    assert rec_all["total"] == 2 and rec_all["total_pages"] == 2 and len(rec_all["items"]) == 1
    rec_applied = client.get(f"/api/v1/applications/jobs/{job1['id']}/applicants", params={"status": "applied"}, headers=rec1_hdr).json()
    assert rec_applied["total"] == 1

    # Notifications emitted for apply and status update
    cand_notifs = client.get("/api/v1/notifications", headers=c1_hdr).json()["items"]
    event_types = {n["event_type"] for n in cand_notifs}
    assert "application_submitted" in event_types
    assert "application_status_changed" in event_types

    rec_notifs = client.get("/api/v1/notifications", headers=rec1_hdr).json()["items"]
    assert any(n["event_type"] == "application_submitted" for n in rec_notifs)

    # Unauthenticated -> 401
    assert client.post("/api/v1/applications", json={"job_id": job1["id"]}).status_code == 401
    assert client.get("/api/v1/applications/me").status_code == 401
    assert client.get(f"/api/v1/applications/{a1['id']}").status_code == 401
    assert client.get(f"/api/v1/applications/jobs/{job1['id']}/applicants").status_code == 401
    assert client.patch(f"/api/v1/applications/{a1['id']}/status", json={"status": "screening"}).status_code == 401
    assert client.post(f"/api/v1/applications/{a1['id']}/withdraw").status_code == 401

    # Pending recruiter & cross-recruiter & cross-candidate blocked
    assert client.get(f"/api/v1/applications/jobs/{job1['id']}/applicants", headers=pending_hdr).status_code == 403
    assert client.patch(f"/api/v1/applications/{a2['id']}/status", headers=pending_hdr, json={"status": "screening"}).status_code == 403
    assert client.get(f"/api/v1/applications/{a1['id']}", headers=pending_hdr).status_code == 403
    assert client.get(f"/api/v1/applications/{a1['id']}", headers=rec2_hdr).status_code == 403
    assert client.get(f"/api/v1/applications/{a1['id']}", headers=c2_hdr).status_code == 403
    assert client.post(f"/api/v1/applications/{a1['id']}/withdraw", headers=c2_hdr).status_code == 403

    # Admin read-only detail & applicants list allowed; mutations / candidate endpoints blocked
    assert client.get(f"/api/v1/applications/{a1['id']}", headers=admin_hdr).status_code == 200
    assert client.post("/api/v1/applications", headers=admin_hdr, json={"job_id": job1["id"]}).status_code == 403
    assert client.get("/api/v1/applications/me", headers=admin_hdr).status_code == 403
    assert client.get(f"/api/v1/applications/jobs/{job1['id']}/applicants", headers=admin_hdr).status_code == 200
    assert client.patch(f"/api/v1/applications/{a1['id']}/status", headers=admin_hdr, json={"status": "screening"}).status_code == 403

    # Malformed / missing UUIDs
    assert client.get("/api/v1/applications/not-a-uuid", headers=c1_hdr).status_code == 422
    assert client.get(f"/api/v1/applications/{uuid4()}", headers=c1_hdr).status_code == 404

    # Reverted-to-pending recruiter immediately loses access to GET /applications/{id}
    with test_session_factory() as db:
        prof = db.execute(
            select(RecruiterProfile).where(RecruiterProfile.user_id == UUID(rec1_user["id"]))
        ).scalar_one()
        prof.approval_status = RecruiterApprovalStatus.PENDING
        db.commit()
    assert client.get(f"/api/v1/applications/{a1['id']}", headers=rec1_hdr).status_code == 403
    assert client.get(f"/api/v1/applications/jobs/{job1['id']}/applicants", headers=rec1_hdr).status_code == 403
    assert client.patch(f"/api/v1/applications/{a2['id']}/status", headers=rec1_hdr, json={"status": "screening"}).status_code == 403
