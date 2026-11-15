import uuid

from datetime import datetime, timezone

from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from sqlalchemy import text

from sqlalchemy.orm import Session

from app.database import get_db

from app.models.emergency import (
    EmergencyRequest,
    EmergencyTimeline
)


# ============================================================
# ROUTER
# ============================================================

router = APIRouter(
    prefix="/hospital",
    tags=["Hospital Dashboard"]
)


# ============================================================
# DEMO HOSPITAL
# ============================================================

DEMO_HOSPITAL_NAME = (
    "ABC Hospital - MediRescue Demo"
)


# ============================================================
# ADD TIMELINE EVENT
# ============================================================

def add_hospital_timeline_event(

    db: Session,

    emergency_id,

    status: str,

    message: str

):

    event = EmergencyTimeline(

        id=uuid.uuid4(),

        emergency_request_id=emergency_id,

        status=status,

        message=message,

        created_at=datetime.now(
            timezone.utc
        )

    )

    db.add(event)

    db.commit()

    db.refresh(event)

    return event


# ============================================================
# GET DEMO HOSPITAL
# ============================================================

def get_demo_hospital(
    db: Session
):

    hospital = db.execute(

        text("""
            SELECT
                id,
                name,
                hospital_type,
                phone,
                email,
                address,
                emergency_available,
                trauma_available,
                cardiology_available,
                neurology_available,
                pediatrics_available,
                maternity_available,
                icu_available,
                ambulance_available,
                rating,
                is_verified,
                is_demo
            FROM hospitals
            WHERE name = :name
            LIMIT 1
        """),

        {
            "name":
                DEMO_HOSPITAL_NAME
        }

    ).mappings().first()


    if not hospital:

        raise HTTPException(

            status_code=404,

            detail=(
                "Demo hospital not found. "
                "Please insert the demo hospital "
                "into the hospitals table."
            )

        )


    return hospital


# ============================================================
# HOSPITAL PROFILE
# ============================================================

@router.get("/profile")
def hospital_profile(

    db: Session = Depends(get_db)

):

    hospital = get_demo_hospital(
        db
    )


    return {

        "success":
            True,

        "hospital": {

            "id":
                str(hospital["id"]),

            "name":
                hospital["name"],

            "hospital_type":
                hospital["hospital_type"],

            "phone":
                hospital["phone"],

            "email":
                hospital["email"],

            "address":
                hospital["address"],

            "emergency_available":
                hospital[
                    "emergency_available"
                ],

            "trauma_available":
                hospital[
                    "trauma_available"
                ],

            "cardiology_available":
                hospital[
                    "cardiology_available"
                ],

            "neurology_available":
                hospital[
                    "neurology_available"
                ],

            "pediatrics_available":
                hospital[
                    "pediatrics_available"
                ],

            "maternity_available":
                hospital[
                    "maternity_available"
                ],

            "icu_available":
                hospital[
                    "icu_available"
                ],

            "ambulance_available":
                hospital[
                    "ambulance_available"
                ],

            "rating":
                float(
                    hospital["rating"] or 0
                ),

            "is_verified":
                hospital[
                    "is_verified"
                ],

            "is_demo":
                hospital[
                    "is_demo"
                ]
        },

        "demo_mode":
            True
    }


# ============================================================
# GET EMERGENCY REQUESTS FOR HOSPITAL
# ============================================================

@router.get("/emergencies")
def get_hospital_emergencies(

    db: Session = Depends(get_db)

):

    hospital = get_demo_hospital(
        db
    )


    # --------------------------------------------------------
    # Find emergencies recommended
    # to this hospital
    # --------------------------------------------------------

    emergencies = db.execute(

        text("""
            SELECT

                e.id,

                e.emergency_description,

                e.emergency_type,

                e.severity,

                e.status,

                e.address,

                e.ai_summary,

                e.ai_recommendation,

                e.created_at,

                e.updated_at,

                u.full_name AS user_name,

                u.phone AS user_phone

            FROM emergency_requests e

            LEFT JOIN users u
                ON u.id = e.user_id

            WHERE
                e.recommended_hospital_id = :hospital_id
                OR e.assigned_hospital_id = :hospital_id
                OR (
                    e.assigned_hospital_id IS NULL
                    AND e.status = 'SEARCHING'
                )

            ORDER BY
                e.created_at DESC
        """),

        {
            "hospital_id":
                hospital["id"]
        }

    ).mappings().all()


    return {

        "success":
            True,

        "hospital": {

            "id":
                str(hospital["id"]),

            "name":
                hospital["name"]
        },

        "emergency_count":
            len(emergencies),

        "emergencies": [

            {

                "emergency_id":
                    str(
                        emergency["id"]
                    ),

                "patient_name":
                    emergency["user_name"],

                "patient_phone":
                    emergency["user_phone"],

                "description":
                    emergency[
                        "emergency_description"
                    ],

                "emergency_type":
                    emergency[
                        "emergency_type"
                    ],

                "severity":
                    emergency[
                        "severity"
                    ],

                "status":
                    emergency[
                        "status"
                    ],

                "address":
                    emergency[
                        "address"
                    ],

                "ai_summary":
                    emergency[
                        "ai_summary"
                    ],

                "ai_recommendation":
                    emergency[
                        "ai_recommendation"
                    ],

                "created_at":
                    emergency[
                        "created_at"
                    ],

                "updated_at":
                    emergency[
                        "updated_at"
                    ]
            }

            for emergency in emergencies

        ],

        "demo_mode":
            True
    }


# ============================================================
# GET SINGLE EMERGENCY
# ============================================================

@router.get(
    "/emergencies/{emergency_id}"
)
def get_single_emergency(

    emergency_id: uuid.UUID,

    db: Session = Depends(get_db)

):

    hospital = get_demo_hospital(
        db
    )


    emergency = db.execute(

        text("""
            SELECT

                e.id,

                e.emergency_description,

                e.emergency_type,

                e.severity,

                e.status,

                e.address,

                e.ai_summary,

                e.ai_recommendation,

                e.created_at,

                e.updated_at,

                e.recommended_hospital_id,

                u.full_name AS user_name,

                u.phone AS user_phone

            FROM emergency_requests e

            LEFT JOIN users u
                ON u.id = e.user_id

            WHERE
                e.id = :emergency_id

                AND (
    e.recommended_hospital_id = :hospital_id
    OR e.assigned_hospital_id = :hospital_id
    OR (
        e.assigned_hospital_id IS NULL
        AND e.status = 'SEARCHING'
    )
)

            LIMIT 1
        """),

        {

            "emergency_id":
                emergency_id,

            "hospital_id":
                hospital["id"]
        }

    ).mappings().first()


    if not emergency:

        raise HTTPException(

            status_code=404,

            detail=(
                "Emergency request not found "
                "for this hospital."
            )

        )


    # --------------------------------------------------------
    # Get timeline
    # --------------------------------------------------------

    timeline = (

        db.query(
            EmergencyTimeline
        )

        .filter(

            EmergencyTimeline
            .emergency_request_id
            == emergency_id

        )

        .order_by(

            EmergencyTimeline
            .created_at
            .asc()

        )

        .all()

    )


    return {

        "success":
            True,

        "hospital": {

            "id":
                str(hospital["id"]),

            "name":
                hospital["name"]

        },

        "emergency": {

            "emergency_id":
                str(
                    emergency["id"]
                ),

            "patient_name":
                emergency["user_name"],

            "patient_phone":
                emergency["user_phone"],

            "description":
                emergency[
                    "emergency_description"
                ],

            "emergency_type":
                emergency[
                    "emergency_type"
                ],

            "severity":
                emergency[
                    "severity"
                ],

            "status":
                emergency[
                    "status"
                ],

            "address":
                emergency["address"],

            "ai_summary":
                emergency[
                    "ai_summary"
                ],

            "ai_recommendation":
                emergency[
                    "ai_recommendation"
                ],

            "created_at":
                emergency[
                    "created_at"
                ],

            "updated_at":
                emergency[
                    "updated_at"
                ]
        },

        "timeline": [

            {

                "id":
                    str(
                        event.id
                    ),

                "status":
                    event.status,

                "message":
                    event.message,

                "created_at":
                    event.created_at
            }

            for event in timeline

        ],

        "demo_mode":
            True
    }


# ============================================================
# ACCEPT EMERGENCY
# ============================================================

@router.post(
    "/emergencies/{emergency_id}/accept"
)
def accept_emergency(

    emergency_id: uuid.UUID,

    db: Session = Depends(get_db)

):

    hospital = get_demo_hospital(
        db
    )


    # --------------------------------------------------------
    # Find emergency
    # --------------------------------------------------------

    
    emergency = db.execute(
        text("""
            SELECT
                id,
                status,
                recommended_hospital_id,
                assigned_hospital_id
            FROM emergency_requests
            WHERE id = :emergency_id
  AND (
      recommended_hospital_id = :hospital_id
      OR assigned_hospital_id = :hospital_id
      OR (
          assigned_hospital_id IS NULL
          AND status = 'SEARCHING'
      )
  )
LIMIT 1
        """),
        {
            "emergency_id": emergency_id,
            "hospital_id": hospital["id"],
        },
    ).mappings().first()



    if not emergency:

        raise HTTPException(

            status_code=404,

            detail="Emergency request not found."

        )


    # --------------------------------------------------------
    # Prevent duplicate acceptance
    # --------------------------------------------------------

    # --------------------------------------------------------
    # Prevent duplicate acceptance
    # --------------------------------------------------------

    if emergency["status"] in ("HOSPITAL_ACCEPTED", "AMBULANCE_ASSIGNED", "AMBULANCE_EN_ROUTE", "AMBULANCE_ARRIVED"):
        current = db.execute(
            text("""
                SELECT e.status, e.assigned_ambulance_id, a.vehicle_number
                FROM emergency_requests e
                LEFT JOIN ambulances a ON a.id = e.assigned_ambulance_id
                WHERE e.id = :emergency_id
            """),
            {"emergency_id": emergency_id},
        ).mappings().first()
        return {
            "success": True,
            "message": "Emergency already accepted.",
            "emergency_id": str(emergency_id),
            "status": current["status"] if current else emergency["status"],
            "assigned_ambulance_id": (
                str(current["assigned_ambulance_id"])
                if current and current["assigned_ambulance_id"] else None
            ),
            "ambulance_vehicle_number": current["vehicle_number"] if current else None,
            "demo_mode": True,
        }

    # --------------------------------------------------------
    # Find an available ambulance belonging to the demo hospital
    # --------------------------------------------------------

    ambulance = db.execute(
        text("""
            SELECT id, vehicle_number
            FROM ambulances
            WHERE hospital_id = :hospital_id
              AND status = 'AVAILABLE'
            ORDER BY is_demo DESC
            LIMIT 1
            FOR UPDATE
        """),
        {"hospital_id": hospital["id"]},
    ).mappings().first()

    # --------------------------------------------------------
    # Accept emergency and assign ambulance if available
    # --------------------------------------------------------

    db.execute(
        text("""
            UPDATE emergency_requests
            SET status = :new_status,
                assigned_hospital_id = :hospital_id,
                assigned_ambulance_id = :ambulance_id,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = :emergency_id
        """),
        {
            "emergency_id": emergency_id,
            "hospital_id": hospital["id"],
            "ambulance_id": ambulance["id"] if ambulance else None,
            "new_status": "AMBULANCE_ASSIGNED" if ambulance else "HOSPITAL_ACCEPTED",
        },
    )

    if ambulance:
        db.execute(
            text("""
                UPDATE ambulances
                SET status = 'ASSIGNED'
                WHERE id = :ambulance_id
            """),
            {"ambulance_id": ambulance["id"]},
        )

    db.commit()

    # --------------------------------------------------------
    # Timeline
    # --------------------------------------------------------

    add_hospital_timeline_event(
        db=db,
        emergency_id=emergency_id,
        status="AMBULANCE_ASSIGNED" if ambulance else "HOSPITAL_ACCEPTED",
        message=(
            f"{hospital['name']} has accepted the emergency request."
            + (
                f" Ambulance {ambulance['vehicle_number']} assigned."
                if ambulance
                else " No available ambulance; assignment is pending."
            )
        ),
    )

    return {
        "success": True,
        "message": "Emergency accepted successfully.",
        "emergency_id": str(emergency_id),
        "hospital": {
            "id": str(hospital["id"]),
            "name": hospital["name"],
        },
        "status": "AMBULANCE_ASSIGNED" if ambulance else "HOSPITAL_ACCEPTED",
        "assigned_ambulance_id": (
            str(ambulance["id"]) if ambulance else None
        ),
        "ambulance_vehicle_number": (
            ambulance["vehicle_number"] if ambulance else None
        ),
        "next_step": (
            "Ambulance en route" if ambulance
            else "Ambulance assignment pending"
        ),
        "demo_mode": True,
    }


# ============================================================
# REJECT EMERGENCY
# ============================================================



# ============================================================
# REJECT EMERGENCY
# ============================================================

@router.post(
    "/emergencies/{emergency_id}/reject"
)
def reject_emergency(

    emergency_id: uuid.UUID,

    db: Session = Depends(get_db)

):

    hospital = get_demo_hospital(
        db
    )


    # --------------------------------------------------------
    # Find emergency
    # --------------------------------------------------------

    emergency = db.execute(

        text("""
            SELECT
                id,
                status,
                recommended_hospital_id
            FROM emergency_requests

            WHERE
    id = :emergency_id
    AND status = 'SEARCHING'
    AND (
        recommended_hospital_id = :hospital_id
        OR assigned_hospital_id = :hospital_id
        OR assigned_hospital_id IS NULL
    )

            LIMIT 1
        """),

        {

            "emergency_id":
                emergency_id,

            "hospital_id":
                hospital["id"]

        }

    ).mappings().first()


    if not emergency:

        raise HTTPException(

            status_code=404,

            detail="Emergency request not found."

        )


    # --------------------------------------------------------
    # Update emergency
    # --------------------------------------------------------

    db.execute(

        text("""
            UPDATE emergency_requests

            SET

                status =
                    'HOSPITAL_REJECTED',

                updated_at =
                    CURRENT_TIMESTAMP

            WHERE
                id = :emergency_id
        """),

        {

            "emergency_id":
                emergency_id

        }

    )


    db.commit()


    # --------------------------------------------------------
    # Timeline
    # --------------------------------------------------------

    add_hospital_timeline_event(

        db=db,

        emergency_id=
            emergency_id,

        status=
            "HOSPITAL_REJECTED",

        message=(

            f"{hospital['name']} "
            f"has rejected the emergency request."
        )

    )


    return {

        "success":
            True,

        "message":
            "Emergency rejected.",

        "emergency_id":
            str(emergency_id),

        "hospital": {

            "id":
                str(hospital["id"]),

            "name":
                hospital["name"]

        },

        "status":
            "HOSPITAL_REJECTED",

        "demo_mode":
            True
    }