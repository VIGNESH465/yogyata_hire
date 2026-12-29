"""Comprehensive Phase 10 tests: eligibility, lifecycle, duplicates, expiry, privacy, auth, pagination."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from unittest.mock import patch
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.models.enums import NotificationEventType, OfferStatus, RecruiterApprovalStatus
from app.models.offer import Offer
from app.models.onboarding import OnboardingRecord
from app.models.user import User
from app.scripts.bootstrap_admin import create_admin_user
from tests.helpers import (
    auth_headers,
    create_published_job,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def _admin_headers(client: TestClient, sf: sessionmaker[Session], email: str = "admin_p10@yogyata.local") -> dict[str, str]:
    with sf() as db:
        create_admin_user(db, email, "Phase 10 Admin", "AdminPassword!123")
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "AdminPassword!123"},
    ).json()["access_token"]
    return auth_headers(token)


def _setup(client: TestClient, sf: sessionmaker[Session], suffix: str, *, select_app: bool = True):
    rec_u, rec_hdr = register_and_login_recruiter(client, sf, email=f"rec_p10_{suffix}@example.com")
    cand_u, cand_hdr = register_and_login_candidate(client, f"cand_p10_{suffix}@example.com")
    job = create_published_job(client, rec_hdr)
    app_data = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job["id"]}).json()
    if select_app:
        sel = client.patch(
            f"/api/v1/applications/{app_data['id']}/status",
            headers=rec_hdr,
            json={"status": "selected"},
        )
        assert sel.status_code == 200, sel.text
    return rec_u, rec_hdr, cand_u, cand_hdr, job, app_data


def _offer_payload(app_id: str, **overrides) -> dict:
    base = {
        "application_id": app_id,
        "job_title": "Backend Engineer",
        "compensation_amount": 2000000,
        "compensation_currency": "INR",
        "compensation_period": "annual",
        "employment_type": "full_time",
        "work_location": "Bengaluru",
        "start_date": (date.today() + timedelta(days=20)).isoformat(),
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "terms": "Standard offer terms.",
        "send_immediately": False,
    }
    base.update(overrides)
    return base


@pytest.mark.parametrize(
    "bad_status",
    ["applied", "screening", "shortlisted", "assessment", "project_evaluation", "rejected", "withdrawn"],
)
def test_only_selected_applications_can_receive_offers(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
    bad_status: str,
) -> None:
    _, rec_hdr, _, cand_hdr, _, application = _setup(client, test_session_factory, f"elig_{bad_status}", select_app=False)
    app_id = application["id"]

    if bad_status == "withdrawn":
        assert client.post(f"/api/v1/applications/{app_id}/withdraw", headers=cand_hdr, json={}).status_code == 200
    elif bad_status != "applied":
        assert client.patch(f"/api/v1/applications/{app_id}/status", headers=rec_hdr, json={"status": bad_status}).status_code == 200

    resp = client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id))
    assert resp.status_code == 409, f"Expected 409 for {bad_status}, got {resp.status_code}: {resp.text}"


def test_duplicate_active_offers_reoffer_after_terminal_and_expiry_sync(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr, _, cand_hdr, job, application = _setup(client, test_session_factory, "dup")
    app_id = application["id"]

    # Draft offer created; second active offer rejected (409)
    o1 = client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, send_immediately=False))
    assert o1.status_code == 201, o1.text
    o1_id = o1.json()["id"]
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id)).status_code == 409

    # Withdraw draft -> no candidate notification; allows creating a new offer
    w1 = client.post(f"/api/v1/offers/{o1_id}/withdraw", headers=rec_hdr, json={"note": "Internal draft mistake"})
    assert w1.status_code == 200 and w1.json()["status"] == "withdrawn"
    assert not any(
        n["event_type"] == NotificationEventType.OFFER_WITHDRAWN.value
        for n in client.get("/api/v1/notifications", headers=cand_hdr).json()["items"]
    )

    # Re-offer (sent) -> withdraw sent offer notifies candidate WITHOUT leaking note!
    o2 = client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, send_immediately=True)).json()
    o2_id = o2["id"]
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id)).status_code == 409

    secret_note = "INTERNAL_HEADCOUNT_FREEZE_DO_NOT_SHARE"
    w2 = client.post(f"/api/v1/offers/{o2_id}/withdraw", headers=rec_hdr, json={"note": secret_note})
    assert w2.status_code == 200 and w2.json()["status"] == "withdrawn"

    # Recruiter sees internal withdrawal note; candidate NEVER sees it in response or notification
    assert any(h["note"] == secret_note for h in w2.json()["history"])
    c_view = client.get(f"/api/v1/offers/{o2_id}", headers=cand_hdr).json()
    for h in c_view["history"]:
        assert secret_note not in (h["note"] or "")
        assert h["changed_by_user_id"] is None

    c_notifs = client.get("/api/v1/notifications", headers=cand_hdr).json()["items"]
    withdrawn_notifs = [n for n in c_notifs if n["event_type"] == NotificationEventType.OFFER_WITHDRAWN.value]
    assert len(withdrawn_notifs) == 1
    assert secret_note not in withdrawn_notifs[0]["message"]

    # Terminal offer cannot be sent, modified, accepted, declined, or withdrawn again
    assert client.patch(f"/api/v1/offers/{o2_id}", headers=rec_hdr, json={"job_title": "Changed"}).status_code == 409
    assert client.post(f"/api/v1/offers/{o2_id}/send", headers=rec_hdr).status_code == 409
    assert client.post(f"/api/v1/offers/{o2_id}/withdraw", headers=rec_hdr).status_code == 409
    assert client.post(f"/api/v1/offers/{o2_id}/accept", headers=cand_hdr).status_code == 409
    assert client.post(f"/api/v1/offers/{o2_id}/decline", headers=cand_hdr).status_code == 409

    # Re-offer after withdrawn -> decline -> re-offer after declined -> expire silently
    o3 = client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, send_immediately=True)).json()
    assert client.post(f"/api/v1/offers/{o3['id']}/decline", headers=cand_hdr, json={"note": "   "}).status_code == 200

    o4 = client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, send_immediately=True)).json()
    o4_id = o4["id"]
    with test_session_factory() as db:
        row = db.get(Offer, UUID(o4_id))
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()

    notif_count_before_expiry = client.get("/api/v1/notifications", headers=cand_hdr).json()["total"]
    # Attempting to withdraw an already-expired offer must fail (409) and sync to EXPIRED silently
    assert client.post(f"/api/v1/offers/{o4_id}/withdraw", headers=rec_hdr).status_code == 409
    exp_detail = client.get(f"/api/v1/offers/{o4_id}", headers=rec_hdr).json()
    assert exp_detail["status"] == "expired"
    assert any(h["to_status"] == "expired" for h in exp_detail["history"])
    assert exp_detail["history"] == sorted(
        exp_detail["history"],
        key=lambda h: (h["created_at"], h["id"]),
        reverse=True,
    )
    # Silent expiry: NO new notification emitted!
    assert client.get("/api/v1/notifications", headers=cand_hdr).json()["total"] == notif_count_before_expiry

    # Re-offer allowed after expired; accepting creates exactly 1 OnboardingRecord
    o5 = client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, send_immediately=True)).json()
    acc = client.post(f"/api/v1/offers/{o5['id']}/accept", headers=cand_hdr, json={"note": "  Excited!  "})
    assert acc.status_code == 200 and acc.json()["status"] == "accepted"
    assert acc.json()["candidate_note"] == "Excited!"
    with test_session_factory() as db:
        obs = db.execute(select(OnboardingRecord).where(OnboardingRecord.offer_id == UUID(o5["id"]))).scalars().all()
        assert len(obs) == 1
    # Cannot create another offer after accepted
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id)).status_code == 409

    # Pagination & filtering (recruiter & candidate)
    rec_page = client.get(f"/api/v1/offers/manage?page=1&page_size=2&job_id={job['id']}", headers=rec_hdr).json()
    assert rec_page["total"] == 5 and len(rec_page["items"]) == 2 and rec_page["total_pages"] == 3
    cand_drafts = client.get("/api/v1/offers/me?status=draft", headers=cand_hdr).json()
    assert cand_drafts["total"] == 0 and cand_drafts["items"] == []
    cand_expired = client.get("/api/v1/offers/me?status=expired", headers=cand_hdr).json()
    assert cand_expired["total"] == 1 and cand_expired["items"][0]["id"] == o4_id


def test_offer_validation_numeric_boundaries_and_db_constraints(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    rec_u, rec_hdr, cand_u, _, job, application = _setup(client, test_session_factory, "val")
    app_id = application["id"]

    # Whitespace-only title, invalid currency, invalid period, past start_date, past expires_at
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, job_title="   ")).status_code == 422
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, compensation_currency="IN")).status_code == 422
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, compensation_currency="123")).status_code == 422
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, compensation_period="biweekly")).status_code == 422
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, compensation_amount=0)).status_code == 422
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, compensation_amount=-100)).status_code == 422
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, compensation_amount=1_000_000_000_000)).status_code == 422
    # NaN and Infinity explicitly rejected by allow_inf_nan=False
    from pydantic import ValidationError as PydanticValidationError
    from app.schemas.offer import OfferCreate
    for bad_float in (float("nan"), float("inf"), float("-inf")):
        with pytest.raises(PydanticValidationError):
            OfferCreate.model_validate(_offer_payload(app_id, compensation_amount=bad_float))
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, start_date=(date.today() - timedelta(days=1)).isoformat())).status_code == 422
    assert client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, expires_at=(datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat())).status_code == 422

    # Valid case: start_date is today (NOT after expires_at) — explicitly allowed!
    today_offer = client.post(
        "/api/v1/offers",
        headers=rec_hdr,
        json=_offer_payload(
            app_id,
            compensation_currency="usd",
            compensation_period="MONTHLY",
            compensation_amount=999_999_999_999.99,
            start_date=date.today().isoformat(),
            expires_at=(datetime.now(timezone.utc) + timedelta(days=10)).isoformat(),
        ),
    )
    assert today_offer.status_code == 201, today_offer.text
    assert today_offer.json()["compensation_currency"] == "USD"
    assert today_offer.json()["compensation_period"] == "monthly"
    offer_id = today_offer.json()["id"]

    # Explicit null on non-nullable PATCH fields returns 422
    for field in ("job_title", "compensation_amount", "compensation_currency", "compensation_period", "employment_type", "start_date", "expires_at"):
        assert client.patch(f"/api/v1/offers/{offer_id}", headers=rec_hdr, json={field: None}).status_code == 422

    # Raw DB partial unique index & positive compensation check constraint
    with test_session_factory() as db:
        bad_neg = Offer(
            application_id=UUID(app_id),
            job_id=UUID(job["id"]),
            candidate_user_id=UUID(cand_u["id"]),
            created_by_user_id=UUID(rec_u["id"]),
            job_title="Neg",
            compensation_amount=-5,
            employment_type="full_time",
            start_date=date.today(),
            expires_at=datetime.now(timezone.utc) + timedelta(days=1),
            status=OfferStatus.DECLINED,
        )
        db.add(bad_neg)
        with pytest.raises(IntegrityError):
            db.flush()
        db.rollback()

        dup_active = Offer(
            application_id=UUID(app_id),
            job_id=UUID(job["id"]),
            candidate_user_id=UUID(cand_u["id"]),
            created_by_user_id=UUID(rec_u["id"]),
            job_title="Dup",
            compensation_amount=100,
            employment_type="full_time",
            start_date=date.today(),
            expires_at=datetime.now(timezone.utc) + timedelta(days=1),
            status=OfferStatus.SENT,
        )
        db.add(dup_active)
        with pytest.raises(IntegrityError):
            db.flush()
        db.rollback()


def test_offer_auth_matrix_admin_ro_reverted_recruiter_and_rollback(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    rec_u, rec_hdr, _, cand_hdr, _, application = _setup(client, test_session_factory, "auth")
    _, other_rec_hdr = register_and_login_recruiter(client, test_session_factory, email="other_rec_p10@example.com")
    _, other_cand_hdr = register_and_login_candidate(client, "other_cand_p10@example.com")
    admin_hdr = _admin_headers(client, test_session_factory)
    app_id = application["id"]

    # Draft offer hidden from candidate (404), visible to owner & admin RO
    offer = client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(app_id, send_immediately=False)).json()
    offer_id = offer["id"]
    assert client.get(f"/api/v1/offers/{offer_id}", headers=cand_hdr).status_code == 404
    assert client.get(f"/api/v1/offers/{offer_id}", headers=other_cand_hdr).status_code == 403
    assert client.get(f"/api/v1/offers/{offer_id}", headers=other_rec_hdr).status_code == 403
    assert client.get(f"/api/v1/offers/{offer_id}", headers=admin_hdr).status_code == 200
    assert client.get("/api/v1/offers/manage", headers=admin_hdr).json()["total"] == 1

    # Admin cannot mutate offers (403)
    assert client.post("/api/v1/offers", headers=admin_hdr, json=_offer_payload(app_id)).status_code == 403
    assert client.patch(f"/api/v1/offers/{offer_id}", headers=admin_hdr, json={"job_title": "X"}).status_code == 403
    assert client.post(f"/api/v1/offers/{offer_id}/send", headers=admin_hdr).status_code == 403
    assert client.post(f"/api/v1/offers/{offer_id}/withdraw", headers=admin_hdr).status_code == 403

    # Send offer, then verify rollback on notification failure during accept
    assert client.post(f"/api/v1/offers/{offer_id}/send", headers=rec_hdr).status_code == 200
    with patch("app.services.offer_service.create_notification", side_effect=RuntimeError("notify_boom")):
        with pytest.raises(RuntimeError, match="notify_boom"):
            client.post(f"/api/v1/offers/{offer_id}/accept", headers=cand_hdr)
    with test_session_factory() as db:
        assert db.get(Offer, UUID(offer_id)).status == OfferStatus.SENT
        assert db.execute(select(OnboardingRecord).where(OnboardingRecord.offer_id == UUID(offer_id))).scalars().all() == []

    # Reverted-to-pending recruiter blocked (403) on GET /offers/{id}, /manage, and mutations
    with test_session_factory() as db:
        u = db.get(User, UUID(rec_u["id"]))
        u.recruiter_profile.approval_status = RecruiterApprovalStatus.PENDING
        db.commit()
    assert client.get(f"/api/v1/offers/{offer_id}", headers=rec_hdr).status_code == 403
    assert client.get("/api/v1/offers/manage", headers=rec_hdr).status_code == 403
    assert client.post(f"/api/v1/offers/{offer_id}/withdraw", headers=rec_hdr).status_code == 403

    # No DELETE /offers/{offer_id} endpoint exists
    assert client.delete(f"/api/v1/offers/{offer_id}", headers=rec_hdr).status_code in {404, 405}


def test_offer_batch_expiry_reloads_history_in_list(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr, _, cand_hdr, _, application = _setup(client, test_session_factory, "listexp")
    offer = client.post("/api/v1/offers", headers=rec_hdr, json=_offer_payload(application["id"], send_immediately=True)).json()
    offer_id = offer["id"]

    with test_session_factory() as db:
        row = db.get(Offer, UUID(offer_id))
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=2)
        db.commit()

    cand_list = client.get("/api/v1/offers/me", headers=cand_hdr).json()
    assert cand_list["total"] == 1
    item = cand_list["items"][0]
    assert item["status"] == "expired"
    assert any(h["to_status"] == "expired" for h in item["history"])
