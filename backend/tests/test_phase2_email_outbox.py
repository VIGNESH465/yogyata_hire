"""Tests verifying external Resend email delivery is temporarily disabled for the MVP.

Preserves outbox model, template rendering, and queue helper tests so an email
provider can be cleanly re-integrated later without recreating migrations or
losing historical records.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.models.email_outbox import EmailOutbox
from app.models.enums import EmailEventType, EmailOutboxStatus
from app.models.notification import Notification
from app.scripts import email_worker
from app.services.email_service import (
    EmailDeliveryError,
    ResendEmailNotifier,
    build_email_notifier,
    compute_retry_delay_seconds,
    enqueue_email_event,
    process_pending_emails,
)
from app.services.email_templates import render_email
from app.services.notification_service import NullEmailNotifier
from tests.helpers import register_and_login_candidate, register_and_login_recruiter


def _all_outbox(factory: sessionmaker[Session]) -> list[EmailOutbox]:
    with factory() as db:
        return list(
            db.execute(
                select(EmailOutbox).order_by(EmailOutbox.created_at.asc(), EmailOutbox.id.asc())
            )
            .scalars()
            .all()
        )


def test_email_config_does_not_block_startup_without_resend() -> None:
    disabled = Settings(_env_file=None, environment="test", jwt_secret_key="x" * 48)
    assert disabled.email_notifications_enabled is False
    assert isinstance(build_email_notifier(disabled), NullEmailNotifier)

    # Even if an old .env still sets EMAIL_NOTIFICATIONS_ENABLED=true without keys,
    # startup validation must succeed cleanly while Resend is temporarily disabled.
    stale_env = Settings(
        _env_file=None,
        environment="test",
        jwt_secret_key="x" * 48,
        email_notifications_enabled=True,
        resend_api_key=SecretStr(""),
        email_from_address="",
    )
    stale_env.validate_startup_configuration()
    assert isinstance(build_email_notifier(stale_env), NullEmailNotifier)


def test_resend_notifier_stub_is_disabled() -> None:
    notifier = ResendEmailNotifier(api_key="", from_address="")
    with pytest.raises(EmailDeliveryError) as exc:
        notifier.send_email(
            recipient_email="user@example.com",
            subject="Test",
            body="Body",
        )
    assert exc.value.code == "EmailDeliveryDisabled"
    assert exc.value.retryable is False


def test_worker_cli_exits_cleanly_while_disabled() -> None:
    assert email_worker.main(["--once"]) == 0


def test_workflows_succeed_without_enqueueing_emails_and_preserve_in_app_notifications(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    # 1. Candidate registration & login/logout work without email
    _, cand_hdr = register_and_login_candidate(
        client,
        email="mvp.cand@example.com",
        full_name="MVP Candidate",
    )

    # 2. Recruiter registration, admin approval & rejection work without email
    rec_user, rec_hdr = register_and_login_recruiter(
        client,
        test_session_factory,
        email="mvp.rec@example.com",
        company_name="MVP Labs",
        approve=True,
        admin_email="mvp.admin@example.com",
    )
    assert rec_user["approval_status"] == "pending"

    rej_resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "MVP Rejected Rec",
            "company_name": "Reject Co",
            "email": "mvp.rec.rej@example.com",
            "password": "StrongPassword!123",
            "role": "recruiter",
        },
    )
    assert rej_resp.status_code == 201
    admin_tok = client.post(
        "/api/v1/auth/login",
        json={"email": "mvp.admin@example.com", "password": "AdminPassword!123"},
    ).json()["access_token"]
    admin_hdr = {"Authorization": f"Bearer {admin_tok}"}
    assert (
        client.patch(
            f"/api/v1/admin/recruiters/{rej_resp.json()['id']}/reject",
            json={"review_note": "Unable to verify"},
            headers=admin_hdr,
        ).status_code
        == 200
    )

    # 3. Job -> application -> SELECT decision -> offer -> accept still work + create in-app notifications
    job_id = client.post(
        "/api/v1/jobs",
        json={
            "title": "MVP Engineer",
            "description": "End-to-end role with no external email dependency.",
            "location": "Remote",
            "is_remote": True,
            "employment_type": "full_time",
            "required_skills": ["Python"],
            "application_deadline": (date.today() + timedelta(days=30)).isoformat(),
            "publish_immediately": True,
        },
        headers=rec_hdr,
    ).json()["id"]
    app_id = client.post(
        "/api/v1/applications",
        json={"job_id": job_id},
        headers=cand_hdr,
    ).json()["id"]
    assert (
        client.post(
            f"/api/v1/hiring/applications/{app_id}/decisions",
            json={"decision": "select", "reason": "Strong fit"},
            headers=rec_hdr,
        ).status_code
        == 201
    )
    offer_id = client.post(
        "/api/v1/offers",
        json={
            "application_id": app_id,
            "job_title": "MVP Engineer",
            "compensation_amount": 900000,
            "compensation_currency": "INR",
            "compensation_period": "annual",
            "employment_type": "full_time",
            "work_location": "Remote",
            "start_date": (date.today() + timedelta(days=20)).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
            "send_immediately": True,
        },
        headers=rec_hdr,
    ).json()["id"]
    assert client.post(f"/api/v1/offers/{offer_id}/accept", headers=cand_hdr).status_code == 200

    # Zero email outbox rows enqueued
    assert _all_outbox(test_session_factory) == []

    # In-app notifications remain fully intact
    with test_session_factory() as db:
        notif_count = len(db.execute(select(Notification)).scalars().all())
    assert notif_count >= 3


def test_outbox_table_templates_and_helpers_preserved_for_future_integration(
    test_session_factory: sessionmaker[Session],
) -> None:
    rendered = render_email(
        EmailEventType.CANDIDATE_WELCOME,
        {"recipient_name": "<script>x</script>", "frontend_base_url": "https://app.example.com"},
    )
    assert rendered.subject == "Welcome to Yogyata!"
    assert "<script>" not in rendered.html_body

    settings = Settings(_env_file=None, environment="test", jwt_secret_key="x" * 48)
    with test_session_factory() as db:
        enqueue_email_event(
            db,
            event_type=EmailEventType.CANDIDATE_WELCOME,
            recipient_email="keep@example.com",
            template_data={"recipient_name": "Keep"},
            idempotency_key="keep-key",
        )
        enqueue_email_event(
            db,
            event_type=EmailEventType.CANDIDATE_WELCOME,
            recipient_email="send@example.com",
            template_data={"recipient_name": "Send"},
            idempotency_key="only-send-key",
        )
        db.commit()

    class _FakeNotifier:
        def send_email(self, **kwargs: Any) -> str | None:
            return "fake-id"

    stats = process_pending_emails(
        test_session_factory,
        notifier=_FakeNotifier(),
        settings=settings,
        idempotency_keys=["only-send-key"],
    )
    assert stats["sent"] == 1
    rows = {r.idempotency_key: r.status for r in _all_outbox(test_session_factory)}
    assert rows == {
        "keep-key": EmailOutboxStatus.PENDING,
        "only-send-key": EmailOutboxStatus.SENT,
    }
    assert 0.75 <= compute_retry_delay_seconds(1, base_seconds=1.0, max_seconds=10.0) <= 1.25
