"""PostgreSQL transactional email outbox service (Resend temporarily disabled).

Active external email delivery is postponed for the MVP. The outbox schema,
templates, and queue helpers are preserved so a provider can be re-attached
later without recreating migrations or historical records.
"""

from __future__ import annotations

import logging
import random
import re
from collections.abc import Sequence
from datetime import timedelta
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.models.email_outbox import EmailOutbox
from app.models.enums import EmailEventType, EmailOutboxStatus
from app.services.email_templates import render_email
from app.services.notification_service import EmailNotifier, NullEmailNotifier, set_email_notifier
from app.utils.datetime_utils import utc_now

logger = logging.getLogger(__name__)

_SIMPLE_EMAIL_RE = re.compile(r"^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$")


class EmailDeliveryError(Exception):
    """Sanitized provider error carrying retryability metadata (no secrets/PII)."""

    def __init__(self, code: str, message: str, *, retryable: bool) -> None:
        super().__init__(message)
        self.code = code[:64]
        self.safe_message = message[:255]
        self.retryable = retryable


class ResendEmailNotifier:
    """Disabled placeholder retained for future email-provider re-integration."""

    def __init__(self, *, api_key: str = "", from_address: str = "") -> None:
        self._configured = bool(api_key.strip() and from_address.strip())

    def send_email(
        self,
        *,
        recipient_email: str,
        subject: str,
        body: str,
        html_body: str | None = None,
        idempotency_key: str | None = None,
    ) -> str | None:
        raise EmailDeliveryError(
            "EmailDeliveryDisabled",
            "External email delivery (Resend) is temporarily disabled for the MVP.",
            retryable=False,
        )


def build_email_notifier(settings: Settings) -> EmailNotifier:
    """Always return NullEmailNotifier while external email delivery is disabled."""
    _ = settings
    return NullEmailNotifier()


def configure_email_notifier(settings: Settings) -> EmailNotifier:
    """Instantiate and register the process-wide email notifier."""
    notifier = build_email_notifier(settings)
    set_email_notifier(notifier)
    return notifier


def _normalize_recipient_email(raw_email: str) -> str:
    cleaned = (raw_email or "").strip().lower()
    if not cleaned or len(cleaned) > 255 or not _SIMPLE_EMAIL_RE.match(cleaned):
        raise ValueError("Invalid email recipient address.")
    return cleaned


def enqueue_email_event(
    db: Session,
    *,
    event_type: EmailEventType,
    recipient_email: str,
    template_data: dict[str, Any],
    idempotency_key: str,
    max_attempts: int = 5,
) -> EmailOutbox | None:
    """Stage an outbox row inside the caller's active database transaction.

    Does NOT commit and NEVER sends email synchronously. Returns ``None`` if an
    outbox record with the same ``idempotency_key`` already exists.
    """
    cleaned_recipient = _normalize_recipient_email(recipient_email)
    cleaned_key = (idempotency_key or "").strip()
    if not cleaned_key or len(cleaned_key) > 180:
        raise ValueError("idempotency_key must be between 1 and 180 characters.")
    if max_attempts < 1:
        raise ValueError("max_attempts must be at least 1.")

    existing = db.execute(
        select(EmailOutbox.id).where(EmailOutbox.idempotency_key == cleaned_key)
    ).scalar_one_or_none()
    if existing is not None:
        return None

    rendered = render_email(event_type, template_data)
    now = utc_now()
    row = EmailOutbox(
        event_type=event_type,
        recipient_email=cleaned_recipient,
        subject=rendered.subject,
        template_data=dict(template_data),
        idempotency_key=cleaned_key,
        status=EmailOutboxStatus.PENDING,
        attempts=0,
        max_attempts=max_attempts,
        next_retry_at=now,
    )
    db.add(row)
    return row


def compute_retry_delay_seconds(
    attempt: int,
    *,
    base_seconds: float = 30.0,
    max_seconds: float = 3600.0,
    jitter_ratio: float = 0.25,
) -> float:
    """Compute bounded exponential backoff with symmetric jitter."""
    exponent = max(0, attempt - 1)
    raw = min(max_seconds, base_seconds * (2**exponent))
    low = max(1.0, raw * (1.0 - jitter_ratio))
    high = min(max_seconds, raw * (1.0 + jitter_ratio))
    if high < low:
        return min(max_seconds, max(1.0, raw))
    return random.uniform(low, high)


def recover_abandoned_outbox_rows(
    db: Session,
    *,
    lease_seconds: int = 300,
) -> int:
    """Release ``processing`` rows whose worker lease has expired."""
    now = utc_now()
    cutoff = now - timedelta(seconds=lease_seconds)
    stmt = (
        select(EmailOutbox)
        .where(
            EmailOutbox.status == EmailOutboxStatus.PROCESSING,
            EmailOutbox.locked_at.is_not(None),
            EmailOutbox.locked_at <= cutoff,
        )
        .with_for_update(skip_locked=True)
    )
    stale_rows = db.execute(stmt).scalars().all()
    recovered = 0
    for row in stale_rows:
        if row.attempts >= row.max_attempts:
            row.status = EmailOutboxStatus.FAILED
            row.last_error_code = row.last_error_code or "AbandonedProcessing"
            row.last_error_message = (
                row.last_error_message or "Worker lease expired after max attempts."
            )
        else:
            row.status = EmailOutboxStatus.PENDING
            row.next_retry_at = now
        row.locked_at = None
        recovered += 1
    if recovered:
        db.commit()
        logger.warning("Recovered %s abandoned email outbox record(s).", recovered)
    return recovered


def claim_pending_outbox_ids(
    db: Session,
    *,
    batch_size: int = 20,
    idempotency_keys: Sequence[str] | None = None,
) -> list[UUID]:
    """Claim due pending rows using ``FOR UPDATE SKIP LOCKED``.

    When ``idempotency_keys`` is supplied, only matching queued rows are claimed
    so controlled live tests never touch unrelated pending records.
    """
    now = utc_now()
    conditions = [
        EmailOutbox.status == EmailOutboxStatus.PENDING,
        EmailOutbox.next_retry_at <= now,
    ]
    if idempotency_keys:
        cleaned_keys = [k.strip() for k in idempotency_keys if k and k.strip()]
        if not cleaned_keys:
            return []
        conditions.append(EmailOutbox.idempotency_key.in_(cleaned_keys))

    stmt = (
        select(EmailOutbox)
        .where(*conditions)
        .order_by(
            EmailOutbox.next_retry_at.asc(),
            EmailOutbox.created_at.asc(),
            EmailOutbox.id.asc(),
        )
        .limit(max(1, batch_size))
        .with_for_update(skip_locked=True)
    )
    rows = db.execute(stmt).scalars().all()
    claimed_ids: list[UUID] = []
    for row in rows:
        if row.attempts >= row.max_attempts:
            row.status = EmailOutboxStatus.FAILED
            row.locked_at = None
            row.last_error_code = row.last_error_code or "MaxAttemptsExceeded"
            row.last_error_message = (
                row.last_error_message or "Delivery halted after reaching max attempts."
            )
            continue
        row.status = EmailOutboxStatus.PROCESSING
        row.locked_at = now
        row.attempts += 1
        claimed_ids.append(row.id)
    if rows:
        db.commit()
    return claimed_ids


def process_pending_emails(
    session_factory: sessionmaker[Session],
    *,
    notifier: EmailNotifier,
    settings: Settings,
    batch_size: int = 20,
    idempotency_keys: Sequence[str] | None = None,
) -> dict[str, int]:
    """Recover stale locks, claim due outbox rows, and deliver outside DB locks."""
    stats = {
        "recovered": 0,
        "claimed": 0,
        "sent": 0,
        "retried": 0,
        "failed": 0,
    }

    if not idempotency_keys:
        with session_factory() as db:
            stats["recovered"] = recover_abandoned_outbox_rows(
                db,
                lease_seconds=settings.email_processing_lease_seconds,
            )

    with session_factory() as db:
        claimed_ids = claim_pending_outbox_ids(
            db,
            batch_size=batch_size,
            idempotency_keys=idempotency_keys,
        )
    stats["claimed"] = len(claimed_ids)

    for outbox_id in claimed_ids:
        with session_factory() as db:
            row = db.execute(
                select(EmailOutbox).where(EmailOutbox.id == outbox_id)
            ).scalar_one_or_none()
            if row is None or row.status != EmailOutboxStatus.PROCESSING:
                continue
            event_type = row.event_type
            recipient = row.recipient_email
            template_data = dict(row.template_data)
            idempotency_key = row.idempotency_key
            attempt = row.attempts
            max_attempts = row.max_attempts

        # Render and deliver strictly outside any open DB transaction/lock.
        error: EmailDeliveryError | None = None
        provider_message_id: str | None = None
        try:
            rendered = render_email(event_type, template_data)
            provider_message_id = notifier.send_email(
                recipient_email=recipient,
                subject=rendered.subject,
                body=rendered.text_body,
                html_body=rendered.html_body,
                idempotency_key=idempotency_key,
            )
        except EmailDeliveryError as exc:
            error = exc
        except Exception as exc:
            error = EmailDeliveryError(
                type(exc).__name__,
                "Unexpected error delivering email.",
                retryable=True,
            )

        now = utc_now()
        with session_factory() as db:
            row = db.execute(
                select(EmailOutbox).where(EmailOutbox.id == outbox_id)
            ).scalar_one_or_none()
            if row is None:
                continue
            row.locked_at = None
            if error is None:
                row.status = EmailOutboxStatus.SENT
                row.sent_at = now
                row.provider_message_id = provider_message_id
                row.last_error_code = None
                row.last_error_message = None
                stats["sent"] += 1
                logger.info(
                    "Email outbox delivered (event=%s, attempts=%s).",
                    event_type.value,
                    attempt,
                )
            else:
                row.last_error_code = error.code
                row.last_error_message = error.safe_message
                if error.retryable and attempt < max_attempts:
                    delay = compute_retry_delay_seconds(
                        attempt,
                        base_seconds=settings.email_retry_base_seconds,
                        max_seconds=settings.email_retry_max_seconds,
                    )
                    row.status = EmailOutboxStatus.PENDING
                    row.next_retry_at = now + timedelta(seconds=delay)
                    stats["retried"] += 1
                    logger.warning(
                        "Email outbox delivery deferred (event=%s, error=%s, attempt=%s/%s).",
                        event_type.value,
                        error.code,
                        attempt,
                        max_attempts,
                    )
                else:
                    row.status = EmailOutboxStatus.FAILED
                    stats["failed"] += 1
                    logger.error(
                        "Email outbox delivery failed permanently (event=%s, error=%s, attempt=%s/%s).",
                        event_type.value,
                        error.code,
                        attempt,
                        max_attempts,
                    )
            db.commit()

    return stats
