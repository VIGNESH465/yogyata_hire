"""Comprehensive Phase 11 tests: onboarding lifecycle, progress, overdue, validation, auth, notifications."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from unittest.mock import patch
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.models.enums import (
    NotificationEventType,
    OnboardingStatus,
    OnboardingTaskStatus,
    RecruiterApprovalStatus,
)
from app.models.notification import Notification
from app.models.onboarding import OnboardingRecord, OnboardingTask
from app.models.user import User
from app.scripts.bootstrap_admin import create_admin_user
from tests.helpers import (
    auth_headers,
    create_published_job,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def _admin_headers(client: TestClient, sf: sessionmaker[Session], email: str = "admin_p11@yogyata.local") -> dict[str, str]:
    with sf() as db:
        create_admin_user(db, email, "Phase 11 Admin", "AdminPassword!123")
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "AdminPassword!123"},
    ).json()["access_token"]
    return auth_headers(token)


def _setup_accepted_offer(client: TestClient, sf: sessionmaker[Session], suffix: str):
    rec_u, rec_hdr = register_and_login_recruiter(client, sf, email=f"rec_p11_{suffix}@example.com")
    cand_u, cand_hdr = register_and_login_candidate(client, f"cand_p11_{suffix}@example.com")
    job = create_published_job(client, rec_hdr)
    app_data = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job["id"]}).json()
    assert client.patch(f"/api/v1/applications/{app_data['id']}/status", headers=rec_hdr, json={"status": "selected"}).status_code == 200
    offer = client.post(
        "/api/v1/offers",
        headers=rec_hdr,
        json={
            "application_id": app_data["id"],
            "job_title": "Backend Engineer",
            "compensation_amount": 2200000,
            "employment_type": "full_time",
            "start_date": (date.today() + timedelta(days=14)).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
            "send_immediately": True,
        },
    ).json()
    acc = client.post(f"/api/v1/offers/{offer['id']}/accept", headers=cand_hdr)
    assert acc.status_code == 200, acc.text
    ob_list = client.get("/api/v1/onboarding/me", headers=cand_hdr).json()
    assert ob_list["total"] == 1
    return rec_u, rec_hdr, cand_u, cand_hdr, job, app_data, offer, ob_list["items"][0]


def test_onboarding_lifecycle_progress_optional_reopen_overdue_and_notifications(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    rec_u, rec_hdr, cand_u, cand_hdr, _, _, offer, ob = _setup_accepted_offer(client, test_session_factory, "life")
    ob_id = ob["id"]

    # Manual duplicate creation rejected (409)
    assert client.post(f"/api/v1/onboarding/offers/{offer['id']}", headers=rec_hdr).status_code == 409

    # Zero tasks -> pending, 0.0% progress, no division by zero
    assert ob["status"] == "pending"
    assert ob["total_tasks"] == 0 and ob["required_tasks"] == 0
    assert ob["progress_percentage"] == 0.0 and ob["required_progress_percentage"] == 0.0

    # Validation: whitespace-only title, huge order_index, negative order_index rejected (422)
    assert client.post(f"/api/v1/onboarding/{ob_id}/tasks", headers=rec_hdr, json={"title": "   "}).status_code == 422
    assert client.post(f"/api/v1/onboarding/{ob_id}/tasks", headers=rec_hdr, json={"title": "Task", "order_index": -1}).status_code == 422
    assert client.post(f"/api/v1/onboarding/{ob_id}/tasks", headers=rec_hdr, json={"title": "Task", "order_index": 10001}).status_code == 422

    # Past due_date explicitly allowed -> is_overdue=True while not completed
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    t_req1 = client.post(
        f"/api/v1/onboarding/{ob_id}/tasks",
        headers=rec_hdr,
        json={"title": "  Sign NDA  ", "description": "   ", "is_required": True, "due_date": yesterday, "order_index": 1},
    ).json()
    assert t_req1["title"] == "Sign NDA" and t_req1["description"] is None
    assert t_req1["is_overdue"] is True

    t_opt = client.post(
        f"/api/v1/onboarding/{ob_id}/tasks",
        headers=rec_hdr,
        json={"title": "Join Slack", "is_required": False, "due_date": tomorrow, "order_index": 2},
    ).json()
    assert t_opt["is_overdue"] is False

    # Explicit null on non-nullable PATCH fields returns 422
    for field in ("title", "is_required", "order_index", "status"):
        assert client.patch(f"/api/v1/onboarding/{ob_id}/tasks/{t_req1['id']}", headers=rec_hdr, json={field: None}).status_code == 422

    # Candidate completes required task with notes -> onboarding becomes COMPLETED
    # even while optional task remains pending!
    # progress_percentage = 50.0 (1/2 all tasks); required_progress_percentage = 100.0 (1/1 required)
    done_t1 = client.patch(
        f"/api/v1/onboarding/{ob_id}/tasks/{t_req1['id']}/status",
        headers=cand_hdr,
        json={"status": "completed", "candidate_notes": "  Signed PDF  "},
    )
    assert done_t1.status_code == 200
    assert done_t1.json()["is_overdue"] is False
    assert done_t1.json()["candidate_notes"] == "Signed PDF"

    ob_done = client.get(f"/api/v1/onboarding/{ob_id}", headers=rec_hdr).json()
    assert ob_done["status"] == "completed"
    assert ob_done["completed_at"] is not None
    assert ob_done["total_tasks"] == 2 and ob_done["completed_tasks"] == 1
    assert ob_done["progress_percentage"] == 50.0
    assert ob_done["required_tasks"] == 1 and ob_done["completed_required_tasks"] == 1
    assert ob_done["required_progress_percentage"] == 100.0

    # ONBOARDING_COMPLETED emitted ONCE each for candidate & recruiter
    def _count_event(hdr, event):
        items = client.get(f"/api/v1/notifications?event_type={event}", headers=hdr).json()["items"]
        return len(items)

    assert _count_event(cand_hdr, NotificationEventType.ONBOARDING_COMPLETED.value) == 1
    assert _count_event(rec_hdr, NotificationEventType.ONBOARDING_COMPLETED.value) == 1
    assert _count_event(rec_hdr, NotificationEventType.ONBOARDING_TASK_COMPLETED.value) == 1

    # Repeating completed status & clearing candidate_notes via explicit null -> no duplicate notifications
    cleared = client.patch(
        f"/api/v1/onboarding/{ob_id}/tasks/{t_req1['id']}/status",
        headers=cand_hdr,
        json={"status": "completed", "candidate_notes": None},
    )
    assert cleared.status_code == 200 and cleared.json()["candidate_notes"] is None
    assert _count_event(cand_hdr, NotificationEventType.ONBOARDING_COMPLETED.value) == 1
    assert _count_event(rec_hdr, NotificationEventType.ONBOARDING_TASK_COMPLETED.value) == 1

    # Reopening required task reverts status to PENDING / IN_PROGRESS
    reopen = client.patch(
        f"/api/v1/onboarding/{ob_id}/tasks/{t_req1['id']}/status",
        headers=cand_hdr,
        json={"status": "in_progress"},
    )
    assert reopen.status_code == 200 and reopen.json()["completed_at"] is None
    ob_reopen = client.get(f"/api/v1/onboarding/{ob_id}", headers=rec_hdr).json()
    assert ob_reopen["status"] == "in_progress" and ob_reopen["completed_at"] is None

    # Re-completing does NOT generate duplicate ONBOARDING_COMPLETED or ONBOARDING_TASK_COMPLETED
    client.patch(f"/api/v1/onboarding/{ob_id}/tasks/{t_req1['id']}/status", headers=cand_hdr, json={"status": "completed"})
    assert _count_event(cand_hdr, NotificationEventType.ONBOARDING_COMPLETED.value) == 1
    assert _count_event(rec_hdr, NotificationEventType.ONBOARDING_COMPLETED.value) == 1
    assert _count_event(rec_hdr, NotificationEventType.ONBOARDING_TASK_COMPLETED.value) == 1

    # Adding a new required task after completion reverts status to IN_PROGRESS
    t_req2 = client.post(
        f"/api/v1/onboarding/{ob_id}/tasks",
        headers=rec_hdr,
        json={"title": "Laptop Setup", "is_required": True, "order_index": 3},
    ).json()
    ob_after_add = client.get(f"/api/v1/onboarding/{ob_id}", headers=rec_hdr).json()
    assert ob_after_add["status"] == "in_progress" and ob_after_add["completed_at"] is None

    # Deleting the new required task restores COMPLETED (still no duplicate notification!)
    assert client.delete(f"/api/v1/onboarding/{ob_id}/tasks/{t_req2['id']}", headers=rec_hdr).status_code == 200
    assert client.get(f"/api/v1/onboarding/{ob_id}", headers=rec_hdr).json()["status"] == "completed"
    assert _count_event(cand_hdr, NotificationEventType.ONBOARDING_COMPLETED.value) == 1


def test_zero_required_tasks_only_optional(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr, _, cand_hdr, _, _, _, ob = _setup_accepted_offer(client, test_session_factory, "opt")
    ob_id = ob["id"]
    opt1 = client.post(f"/api/v1/onboarding/{ob_id}/tasks", headers=rec_hdr, json={"title": "Optional Reading", "is_required": False}).json()
    ob_mid = client.get(f"/api/v1/onboarding/{ob_id}", headers=rec_hdr).json()
    assert ob_mid["required_tasks"] == 0 and ob_mid["required_progress_percentage"] == 0.0
    assert ob_mid["status"] == "pending"

    client.patch(f"/api/v1/onboarding/{ob_id}/tasks/{opt1['id']}/status", headers=cand_hdr, json={"status": "completed"})
    ob_done = client.get(f"/api/v1/onboarding/{ob_id}", headers=rec_hdr).json()
    assert ob_done["status"] == "completed"
    assert ob_done["progress_percentage"] == 100.0
    assert ob_done["required_progress_percentage"] == 0.0  # No division by zero


def test_auth_matrix_admin_ro_reverted_recruiter_and_db_unique_application_id(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    rec_u, rec_hdr, cand_u, cand_hdr, _, app_data, offer, ob = _setup_accepted_offer(client, test_session_factory, "auth")
    _, other_rec_hdr = register_and_login_recruiter(client, test_session_factory, email="other_rec_p11@example.com")
    _, other_cand_hdr = register_and_login_candidate(client, "other_cand_p11@example.com")
    admin_hdr = _admin_headers(client, test_session_factory)
    ob_id = ob["id"]

    # Confirm DB UniqueConstraint uq_onboarding_records_application_id exists
    uq_names = {c.name for c in OnboardingRecord.__table__.constraints}
    assert "uq_onboarding_records_application_id" in uq_names
    with test_session_factory() as db:
        dup_ob = OnboardingRecord(
            offer_id=UUID(offer["id"]),
            application_id=UUID(app_data["id"]),
            candidate_user_id=UUID(cand_u["id"]),
            recruiter_user_id=UUID(rec_u["id"]),
            status=OnboardingStatus.PENDING,
        )
        db.add(dup_ob)
        with pytest.raises(IntegrityError):
            db.flush()
        db.rollback()

    # Cross-account denied; admin read-only allowed; admin write denied
    assert client.get(f"/api/v1/onboarding/{ob_id}", headers=other_rec_hdr).status_code == 403
    assert client.get(f"/api/v1/onboarding/{ob_id}", headers=other_cand_hdr).status_code == 403
    assert client.get(f"/api/v1/onboarding/{ob_id}", headers=admin_hdr).status_code == 200
    assert client.get("/api/v1/onboarding/manage?page=1&page_size=5", headers=admin_hdr).json()["total"] == 1
    assert client.post(f"/api/v1/onboarding/{ob_id}/tasks", headers=admin_hdr, json={"title": "Admin Task"}).status_code == 403

    # Manual onboarding creation on non-accepted offer rejected (422)
    _, cand2_hdr = register_and_login_candidate(client, "cand2_p11_auth@example.com")
    job2 = create_published_job(client, rec_hdr)
    app2 = client.post("/api/v1/applications", headers=cand2_hdr, json={"job_id": job2["id"]}).json()
    client.patch(f"/api/v1/applications/{app2['id']}/status", headers=rec_hdr, json={"status": "selected"})
    o2 = client.post(
        "/api/v1/offers",
        headers=rec_hdr,
        json={
            "application_id": app2["id"],
            "job_title": "Engineer",
            "compensation_amount": 1000000,
            "employment_type": "full_time",
            "start_date": (date.today() + timedelta(days=10)).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "send_immediately": False,
        },
    ).json()
    assert client.post(f"/api/v1/onboarding/offers/{o2['id']}", headers=rec_hdr).status_code == 422

    # Notification detail endpoint & cross-user 404
    cand_notifs = client.get("/api/v1/notifications?page=1&page_size=10", headers=cand_hdr).json()
    assert cand_notifs["total"] >= 1
    nid = cand_notifs["items"][0]["id"]
    assert client.get(f"/api/v1/notifications/{nid}", headers=cand_hdr).status_code == 200
    assert client.get(f"/api/v1/notifications/{nid}", headers=rec_hdr).status_code == 404
    assert client.get(f"/api/v1/notifications/{nid}", headers=other_cand_hdr).status_code == 404

    # Pagination & status filter on onboarding listings
    assert client.get("/api/v1/onboarding/me?status=completed", headers=cand_hdr).json()["total"] == 0
    assert client.get("/api/v1/onboarding/me?status=pending", headers=cand_hdr).json()["total"] == 1
    assert client.get("/api/v1/onboarding/manage?status=pending", headers=rec_hdr).json()["total"] == 1

    # Rollback atomicity when notification fails during add_task
    with patch("app.services.onboarding_service.create_notification", side_effect=RuntimeError("boom_task")):
        with pytest.raises(RuntimeError, match="boom_task"):
            client.post(f"/api/v1/onboarding/{ob_id}/tasks", headers=rec_hdr, json={"title": "Rolled Back Task"})
    with test_session_factory() as db:
        tasks = db.execute(select(OnboardingTask).where(OnboardingTask.onboarding_id == UUID(ob_id))).scalars().all()
        assert tasks == []

    # Reverted-to-pending recruiter blocked (403)
    with test_session_factory() as db:
        u = db.get(User, UUID(rec_u["id"]))
        u.recruiter_profile.approval_status = RecruiterApprovalStatus.PENDING
        db.commit()
    assert client.get(f"/api/v1/onboarding/{ob_id}", headers=rec_hdr).status_code == 403
    assert client.get("/api/v1/onboarding/manage", headers=rec_hdr).status_code == 403
    assert client.post(f"/api/v1/onboarding/{ob_id}/tasks", headers=rec_hdr, json={"title": "Blocked"}).status_code == 403
