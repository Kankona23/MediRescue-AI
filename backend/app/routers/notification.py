import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.notification import Notification


router = APIRouter(
    prefix="/notifications",
    tags=["Notifications"],
)


# ============================================================
# GET NOTIFICATIONS FOR ONE EMERGENCY
# ============================================================

@router.get("/emergency/{emergency_id}")
def get_emergency_notifications(
    emergency_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    notifications = (
        db.query(Notification)
        .filter(
            Notification.emergency_request_id == emergency_id
        )
        .order_by(Notification.created_at.asc())
        .all()
    )

    return {
        "success": True,
        "demo_mode": True,
        "emergency_id": str(emergency_id),
        "total": len(notifications),
        "notifications": [
            {
                "id": str(notification.id),
                "user_id": (
                    str(notification.user_id)
                    if notification.user_id
                    else None
                ),
                "emergency_request_id": (
                    str(notification.emergency_request_id)
                    if notification.emergency_request_id
                    else None
                ),
                "notification_type": notification.notification_type,
                "title": notification.title,
                "message": notification.message,
                "channel": notification.channel,
                "is_read": notification.is_read,
                "created_at": (
                    notification.created_at.isoformat()
                    if notification.created_at
                    else None
                ),
            }
            for notification in notifications
        ],
    }


# ============================================================
# GET ALL NOTIFICATIONS
# ============================================================

@router.get("")
def get_all_notifications(
    db: Session = Depends(get_db),
):
    notifications = (
        db.query(Notification)
        .order_by(Notification.created_at.desc())
        .limit(100)
        .all()
    )

    return {
        "success": True,
        "demo_mode": True,
        "total": len(notifications),
        "notifications": [
            {
                "id": str(notification.id),
                "user_id": (
                    str(notification.user_id)
                    if notification.user_id
                    else None
                ),
                "emergency_request_id": (
                    str(notification.emergency_request_id)
                    if notification.emergency_request_id
                    else None
                ),
                "notification_type": notification.notification_type,
                "title": notification.title,
                "message": notification.message,
                "channel": notification.channel,
                "is_read": notification.is_read,
                "created_at": (
                    notification.created_at.isoformat()
                    if notification.created_at
                    else None
                ),
            }
            for notification in notifications
        ],
    }


# ============================================================
# MARK NOTIFICATION AS READ
# ============================================================

@router.patch("/{notification_id}/read")
def mark_notification_read(
    notification_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    notification = (
        db.query(Notification)
        .filter(Notification.id == notification_id)
        .first()
    )

    if not notification:
        raise HTTPException(
            status_code=404,
            detail="Notification not found.",
        )

    notification.is_read = True

    db.commit()
    db.refresh(notification)

    return {
        "success": True,
        "demo_mode": True,
        "message": "Notification marked as read.",
        "notification_id": str(notification.id),
    }