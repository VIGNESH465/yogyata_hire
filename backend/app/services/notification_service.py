"""In-app notification service with extensible email notifier interface."""

from __future__ import annotations

import logging
from typing import Protocol
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.models.enums import NotificationEventType
from app.models.notification import Notification
from app.services.exceptions import NotFoundError
from app.utils.datetime_utils import utc_now
from app.utils.pagination import paginate_query

logger = logging.getLogger(__name__)


class EmailNotifier(Protocol):
    """Extension hook for plugging in an SMTP or API email provider (e.g. Resend)."""

    def send_email(
        self,
        *,
        recipient_email: str,
        subject: str,
        body: str,
        html_body: str | None = None,
        idempotency_key: str | None = None,
    ) -> str | None: ...


class NullEmailNotifier:
    """Default no-op email notifier requiring no external credentials."""

    def send_email(
        self,
        *,
        recipient_email: str,
        subject: str,
        body: str,
        html_body: str | None = None,
        idempotency_key: str | None = None,
    ) -> str | None:
        logger.debug("Email notification skipped (email provider disabled).")
        return None


_email_notifier: EmailNotifier = NullEmailNotifier()


def set_email_notifier(notifier: EmailNotifier) -> None:
    """Register a custom email notifier implementation."""
    global _email_notifier
    _email_notifier = notifier


def get_email_notifier() -> EmailNotifier:
    """Return the currently registered email notifier implementation."""
    return _email_notifier


def create_notification(
    db: Session,
    *,
    recipient_user_id: UUID,
    event_type: NotificationEventType,
    title: str,
    message: str,
    entity_type: str | None = None,
    entity_id: UUID | str | None = None,
    commit: bool = False,
) -> Notification:
    """Stage or persist an in-app notification for a user."""
    notification = Notification(
        recipient_user_id=recipient_user_id,
        event_type=event_type,
        title=title[:200],
        message=message,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        is_read=False,
    )
    db.add(notification)
    if commit:
        db.commit()
        db.refresh(notification)
    return notification


def list_notifications(
    db: Session,
    user_id: UUID,
    *,
    is_read: bool | None = None,
    event_type: NotificationEventType | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Notification], int]:
    stmt = select(Notification).where(Notification.recipient_user_id == user_id)
    if is_read is not None:
        stmt = stmt.where(Notification.is_read == is_read)
    if event_type is not None:
        stmt = stmt.where(Notification.event_type == event_type)
    stmt = stmt.order_by(Notification.created_at.desc(), Notification.id.desc())
    return paginate_query(db, stmt, page=page, page_size=page_size)


def get_notification(
    db: Session,
    user_id: UUID,
    notification_id: UUID,
) -> Notification:
    notification = db.execute(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.recipient_user_id == user_id,
        )
    ).scalar_one_or_none()
    if notification is None:
        raise NotFoundError("Notification not found.")
    return notification


def get_unread_count(db: Session, user_id: UUID) -> int:
    stmt = select(func.count(Notification.id)).where(
        Notification.recipient_user_id == user_id,
        Notification.is_read.is_(False),
    )
    return int(db.execute(stmt).scalar_one() or 0)


def mark_notification_read(
    db: Session,
    user_id: UUID,
    notification_id: UUID,
) -> Notification:
    notification = db.execute(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.recipient_user_id == user_id,
        )
    ).scalar_one_or_none()
    if notification is None:
        raise NotFoundError("Notification not found.")
    if not notification.is_read:
        notification.is_read = True
        notification.read_at = utc_now()
        db.commit()
        db.refresh(notification)
    return notification


def mark_all_notifications_read(db: Session, user_id: UUID) -> int:
    result = db.execute(
        update(Notification)
        .where(
            Notification.recipient_user_id == user_id,
            Notification.is_read.is_(False),
        )
        .values(is_read=True, read_at=utc_now())
    )
    db.commit()
    return int(result.rowcount or 0)


def delete_notification(
    db: Session,
    user_id: UUID,
    notification_id: UUID,
) -> None:
    notification = db.execute(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.recipient_user_id == user_id,
        )
    ).scalar_one_or_none()
    if notification is None:
        raise NotFoundError("Notification not found.")
    db.delete(notification)
    db.commit()
