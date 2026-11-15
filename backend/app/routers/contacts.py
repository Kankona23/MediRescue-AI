import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User, EmergencyContact


router = APIRouter(
    prefix="/emergency-contacts",
    tags=["Emergency Contacts"]
)


# =========================================================
# REQUEST MODEL
# =========================================================

class EmergencyContactCreate(BaseModel):
    name: str
    phone: str
    relationship: str | None = None


# =========================================================
# DEMO USER
# =========================================================

def get_demo_user(db: Session):
    """
    Demo mode:
    Uses the first USER account in the database.
    If no user exists, creates the MediRescue demo user.
    """

    user = (
        db.query(User)
        .filter(User.role == "USER")
        .order_by(User.created_at.asc())
        .first()
    )

    if user:
        return user

    demo_user = User(
        id=uuid.uuid4(),
        full_name="MediRescue Demo User",
        email="demo.user@medirescue.local",
        phone="+910000000000",
        password_hash="DEMO_MODE",
        role="USER",
    )

    db.add(demo_user)
    db.commit()
    db.refresh(demo_user)

    return demo_user


# =========================================================
# GET ALL EMERGENCY CONTACTS
# =========================================================

@router.get("")
def get_emergency_contacts(
    db: Session = Depends(get_db)
):
    user = get_demo_user(db)

    contacts = (
        db.query(EmergencyContact)
        .filter(
            EmergencyContact.user_id == user.id
        )
        .order_by(
            EmergencyContact.created_at.asc()
        )
        .all()
    )

    return {
        "success": True,
        "demo_mode": True,
        "user_id": str(user.id),
        "contacts": [
            {
                "id": str(contact.id),
                "name": contact.name,
                "phone": contact.phone,
                "relationship": contact.relationship,
                "created_at": (
                    contact.created_at.isoformat()
                    if contact.created_at
                    else None
                ),
            }
            for contact in contacts
        ],
        "total": len(contacts),
    }


# =========================================================
# ADD EMERGENCY CONTACT
# =========================================================

@router.post("")
def add_emergency_contact(
    contact_data: EmergencyContactCreate,
    db: Session = Depends(get_db)
):
    user = get_demo_user(db)

    name = contact_data.name.strip()
    phone = contact_data.phone.strip()

    if not name:
        raise HTTPException(
            status_code=400,
            detail="Contact name is required."
        )

    if not phone:
        raise HTTPException(
            status_code=400,
            detail="Contact phone number is required."
        )

    # Prevent duplicate phone numbers for the same user
    existing_contact = (
        db.query(EmergencyContact)
        .filter(
            EmergencyContact.user_id == user.id,
            EmergencyContact.phone == phone
        )
        .first()
    )

    if existing_contact:
        raise HTTPException(
            status_code=400,
            detail="This phone number is already an emergency contact."
        )

    new_contact = EmergencyContact(
        id=uuid.uuid4(),
        user_id=user.id,
        name=name,
        phone=phone,
        relationship=(
            contact_data.relationship.strip()
            if contact_data.relationship
            else None
        ),
    )

    db.add(new_contact)
    db.commit()
    db.refresh(new_contact)

    return {
        "success": True,
        "demo_mode": True,
        "message": "Emergency contact added successfully.",
        "contact": {
            "id": str(new_contact.id),
            "name": new_contact.name,
            "phone": new_contact.phone,
            "relationship": new_contact.relationship,
            "created_at": (
                new_contact.created_at.isoformat()
                if new_contact.created_at
                else None
            ),
        },
    }


# =========================================================
# DELETE EMERGENCY CONTACT
# =========================================================

@router.delete("/{contact_id}")
def delete_emergency_contact(
    contact_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    user = get_demo_user(db)

    contact = (
        db.query(EmergencyContact)
        .filter(
            EmergencyContact.id == contact_id,
            EmergencyContact.user_id == user.id
        )
        .first()
    )

    if not contact:
        raise HTTPException(
            status_code=404,
            detail="Emergency contact not found."
        )

    db.delete(contact)
    db.commit()

    return {
        "success": True,
        "demo_mode": True,
        "message": "Emergency contact deleted successfully.",
        "contact_id": str(contact_id),
    }