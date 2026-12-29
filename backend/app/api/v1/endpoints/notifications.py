"""Phase 11 in-app notification endpoints."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.dependencies.auth import get_current_user
from app.database.connection import get_db
from app.models.enums import NotificationEventType
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.notification import NotificationResponse, UnreadCountResponse
from app.services import notification_service

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("", response_model=PaginatedResponse[NotificationResponse])
def list_my_notifications(
    is_read: bool | None = Query(default=None),
    event_type: NotificationEventType | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[NotificationResponse]:
    items, total = notification_service.list_notifications(
        db,
        current_user.id,
        is_read=is_read,
        event_type=event_type,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse.build(
        items=[NotificationResponse.model_validate(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/unread-count", response_model=UnreadCountResponse)
def get_my_unread_count(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UnreadCountResponse:
    return UnreadCountResponse(
        unread_count=notification_service.get_unread_count(db, current_user.id)
    )


@router.get("/{notification_id}", response_model=NotificationResponse)
def get_my_notification(
    notification_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationResponse:
    item = notification_service.get_notification(db, current_user.id, notification_id)
    return NotificationResponse.model_validate(item)


@router.patch("/{notification_id}/read", response_model=NotificationResponse)
def mark_read(
    notification_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationResponse:
    item = notification_service.mark_notification_read(db, current_user.id, notification_id)
    return NotificationResponse.model_validate(item)


@router.post("/read-all", response_model=MessageResponse)
def mark_all_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    count = notification_service.mark_all_notifications_read(db, current_user.id)
    return MessageResponse(message=f"Marked {count} notification(s) as read.")


@router.delete("/{notification_id}", response_model=MessageResponse)
def delete_my_notification(
    notification_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    notification_service.delete_notification(db, current_user.id, notification_id)
    return MessageResponse(message="Notification deleted.")
