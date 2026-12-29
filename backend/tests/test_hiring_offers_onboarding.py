"""Phases 9, 10, and 11 tests for hiring decisions, offers, onboarding, and notifications."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from tests.helpers import (
    create_published_job,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def test_hiring_decisions_offers_onboarding_and_notifications(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="rec_ho@example.com")
    _, cand_hdr = register_and_login_candidate(client, "cand_ho@example.com")

    job = create_published_job(client, rec_hdr)
    application = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job["id"]}).json()
    app_id = application["id"]

    # Phase 9: Review packet & hiring decision
    packet = client.get(f"/api/v1/hiring/applications/{app_id}/review", headers=rec_hdr)
    assert packet.status_code == 200
    assert packet.json()["application_id"] == app_id

    decision = client.post(
        f"/api/v1/hiring/applications/{app_id}/decisions",
        headers=rec_hdr,
        json={
            "decision": "select",
            "reason": "Strong backend architecture and communication.",
            "feedback": "Great job!",
            "internal_notes": "Band L4 approved.",
        },
    )
    assert decision.status_code == 201
    assert decision.json()["new_application_status"] == "selected"

    # Phase 10: Offer creation (draft hidden from candidate)
    start_dt = (date.today() + timedelta(days=30)).isoformat()
    exp_dt = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    offer = client.post(
        "/api/v1/offers",
        headers=rec_hdr,
        json={
            "application_id": app_id,
            "job_title": "Senior Backend Engineer",
            "compensation_amount": 2400000,
            "compensation_currency": "INR",
            "employment_type": "full_time",
            "work_location": "Bengaluru (Hybrid)",
            "start_date": start_dt,
            "expires_at": exp_dt,
            "terms": "Standard employment agreement.",
            "send_immediately": False,
        },
    )
    assert offer.status_code == 201
    offer_id = offer.json()["id"]
    assert offer.json()["status"] == "draft"

    # Candidate cannot see draft offer
    assert client.get("/api/v1/offers/me", headers=cand_hdr).json()["items"] == []
    assert client.get(f"/api/v1/offers/{offer_id}", headers=cand_hdr).status_code == 404

    # Recruiter updates draft and sends it
    upd_offer = client.patch(f"/api/v1/offers/{offer_id}", headers=rec_hdr, json={"compensation_amount": 2600000})
    assert upd_offer.status_code == 200
    assert upd_offer.json()["compensation_amount"] == 2600000.0

    sent = client.post(f"/api/v1/offers/{offer_id}/send", headers=rec_hdr)
    assert sent.status_code == 200
    assert sent.json()["status"] == "sent"

    # Once sent, recruiter cannot modify offer terms directly
    assert client.patch(f"/api/v1/offers/{offer_id}", headers=rec_hdr, json={"compensation_amount": 100}).status_code == 409

    # Candidate views and accepts offer -> creates onboarding record automatically
    assert client.get("/api/v1/offers/me", headers=cand_hdr).json()["total"] == 1
    accepted = client.post(
        f"/api/v1/offers/{offer_id}/accept",
        headers=cand_hdr,
        json={"note": "Thrilled to accept!"},
    )
    assert accepted.status_code == 200
    assert accepted.json()["status"] == "accepted"
    assert len(accepted.json()["history"]) == 3  # draft -> sent -> accepted

    # Cannot withdraw or decline an accepted offer
    assert client.post(f"/api/v1/offers/{offer_id}/withdraw", headers=rec_hdr).status_code == 409
    assert client.post(f"/api/v1/offers/{offer_id}/decline", headers=cand_hdr).status_code == 409

    # Phase 11: Onboarding
    onboardings = client.get("/api/v1/onboarding/manage", headers=rec_hdr).json()["items"]
    assert len(onboardings) == 1
    ob_id = onboardings[0]["id"]
    assert onboardings[0]["status"] == "pending"

    t1 = client.post(
        f"/api/v1/onboarding/{ob_id}/tasks",
        headers=rec_hdr,
        json={"title": "Upload ID documents", "category": "Compliance", "is_required": True},
    ).json()
    t2 = client.post(
        f"/api/v1/onboarding/{ob_id}/tasks",
        headers=rec_hdr,
        json={"title": "Sign NDA", "category": "Legal", "is_required": True},
    ).json()

    # Candidate completes first task -> in_progress (50%)
    client.patch(
        f"/api/v1/onboarding/{ob_id}/tasks/{t1['id']}/status",
        headers=cand_hdr,
        json={"status": "completed", "candidate_notes": "Uploaded passport."},
    )
    mid = client.get(f"/api/v1/onboarding/{ob_id}", headers=rec_hdr).json()
    assert mid["status"] == "in_progress"
    assert mid["progress_percentage"] == 50.0

    # Complete second task -> completed (100%)
    client.patch(
        f"/api/v1/onboarding/{ob_id}/tasks/{t2['id']}/status",
        headers=cand_hdr,
        json={"status": "completed"},
    )
    done = client.get(f"/api/v1/onboarding/{ob_id}", headers=rec_hdr).json()
    assert done["status"] == "completed"
    assert done["progress_percentage"] == 100.0
    assert done["completed_at"] is not None

    # Notifications check (unread count, list, mark read, mark all read, delete)
    cand_notifs = client.get("/api/v1/notifications", headers=cand_hdr).json()
    assert cand_notifs["total"] >= 4
    cand_unread = client.get("/api/v1/notifications/unread-count", headers=cand_hdr).json()["unread_count"]
    assert cand_unread == cand_notifs["total"]

    first_id = cand_notifs["items"][0]["id"]
    # Recruiter cannot read/delete candidate's notification
    assert client.patch(f"/api/v1/notifications/{first_id}/read", headers=rec_hdr).status_code == 404
    assert client.patch(f"/api/v1/notifications/{first_id}/read", headers=cand_hdr).json()["is_read"] is True
    assert client.post("/api/v1/notifications/read-all", headers=cand_hdr).status_code == 200
    assert client.get("/api/v1/notifications/unread-count", headers=cand_hdr).json()["unread_count"] == 0
    assert client.delete(f"/api/v1/notifications/{first_id}", headers=cand_hdr).status_code == 200
