import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import get_db


router = APIRouter(
    prefix="/admin",
    tags=["Admin"],
)


# ============================================================
# HELPERS
# ============================================================

def row_to_dict(row):
    return {
        key: (
            str(value)
            if isinstance(value, uuid.UUID)
            else value
        )
        for key, value in row.items()
    }


# ============================================================
# ADMIN SUMMARY
# ============================================================

@router.get("/summary")
def get_admin_summary(
    db: Session = Depends(get_db),
):
    users = db.execute(
        text("SELECT COUNT(*) FROM users")
    ).scalar() or 0

    hospitals = db.execute(
        text("SELECT COUNT(*) FROM hospitals")
    ).scalar() or 0

    ambulances = db.execute(
        text("SELECT COUNT(*) FROM ambulances")
    ).scalar() or 0

    available_ambulances = db.execute(
        text(
            """
            SELECT COUNT(*)
            FROM ambulances
            WHERE UPPER(status) = 'AVAILABLE'
            """
        )
    ).scalar() or 0

    total_emergencies = db.execute(
        text("SELECT COUNT(*) FROM emergency_requests")
    ).scalar() or 0

    active_emergencies = db.execute(
        text(
            """
            SELECT COUNT(*)
            FROM emergency_requests
            WHERE UPPER(status) NOT IN (
                'AMBULANCE_ARRIVED',
                'COMPLETED',
                'HOSPITAL_REJECTED'
            )
            """
        )
    ).scalar() or 0

    completed_emergencies = db.execute(
        text(
            """
            SELECT COUNT(*)
            FROM emergency_requests
            WHERE UPPER(status) IN (
                'AMBULANCE_ARRIVED',
                'COMPLETED'
            )
            """
        )
    ).scalar() or 0

    critical_cases = db.execute(
        text(
            """
            SELECT COUNT(*)
            FROM emergency_requests
            WHERE UPPER(severity) = 'CRITICAL'
            """
        )
    ).scalar() or 0

    return {
        "success": True,
        "demo_mode": True,
        "users": {
            "total": int(users),
        },
        "hospitals": {
            "total": int(hospitals),
        },
        "ambulances": {
            "total": int(ambulances),
            "available": int(available_ambulances),
        },
        "emergencies": {
            "total": int(total_emergencies),
            "active": int(active_emergencies),
            "completed": int(completed_emergencies),
            "critical": int(critical_cases),
        },
    }


# ============================================================
# ALL EMERGENCIES
# ============================================================

@router.get("/emergencies")
def get_admin_emergencies(
    db: Session = Depends(get_db),
):
    rows = db.execute(
        text(
            """
            SELECT
                e.id,
                e.emergency_description,
                e.emergency_type,
                e.severity,
                e.status,
                e.address,
                e.recommended_hospital_id,
                e.assigned_hospital_id,
                e.assigned_ambulance_id,
                e.created_at,
                e.updated_at,

                u.full_name AS patient_name,
                u.phone AS patient_phone,

                rh.name AS recommended_hospital_name,
                ah.name AS assigned_hospital_name,

                aa.vehicle_number AS ambulance_vehicle_number

            FROM emergency_requests e

            LEFT JOIN users u
                ON u.id = e.user_id

            LEFT JOIN hospitals rh
                ON rh.id = e.recommended_hospital_id

            LEFT JOIN hospitals ah
                ON ah.id = e.assigned_hospital_id

            LEFT JOIN ambulances aa
                ON aa.id = e.assigned_ambulance_id

            ORDER BY e.created_at DESC
            """
        )
    ).mappings().all()

    return {
        "success": True,
        "demo_mode": True,
        "emergencies": [
            row_to_dict(row)
            for row in rows
        ],
    }


# ============================================================
# EMERGENCY DETAILS
# ============================================================

@router.get("/emergencies/{emergency_id}")
def get_admin_emergency_details(
    emergency_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    row = db.execute(
        text(
            """
            SELECT
                e.id,
                e.user_id,
                e.emergency_description,
                e.emergency_type,
                e.severity,
                e.address,
                e.status,
                e.ai_summary,
                e.ai_recommendation,
                e.recommended_hospital_id,
                e.assigned_hospital_id,
                e.assigned_ambulance_id,
                e.created_at,
                e.updated_at,

                ST_Y(
                    ST_SetSRID(
                        ST_GeomFromWKB(
                            ST_AsBinary(e.location)
                        ),
                        4326
                    )
                ) AS latitude,

                ST_X(
                    ST_SetSRID(
                        ST_GeomFromWKB(
                            ST_AsBinary(e.location)
                        ),
                        4326
                    )
                ) AS longitude,

                u.full_name AS patient_name,
                u.phone AS patient_phone,
                u.email AS patient_email,

                rh.name AS recommended_hospital_name,
                ah.name AS assigned_hospital_name,

                aa.vehicle_number AS ambulance_vehicle_number

            FROM emergency_requests e

            LEFT JOIN users u
                ON u.id = e.user_id

            LEFT JOIN hospitals rh
                ON rh.id = e.recommended_hospital_id

            LEFT JOIN hospitals ah
                ON ah.id = e.assigned_hospital_id

            LEFT JOIN ambulances aa
                ON aa.id = e.assigned_ambulance_id

            WHERE e.id = :emergency_id
            """
        ),
        {
            "emergency_id": str(emergency_id),
        },
    ).mappings().first()

    if not row:
        raise HTTPException(
            status_code=404,
            detail="Emergency not found.",
        )

    emergency = row_to_dict(row)

    emergency["location"] = {
        "latitude": emergency.pop("latitude", None),
        "longitude": emergency.pop("longitude", None),
    }

    return {
        "success": True,
        "demo_mode": True,
        "emergency": emergency,
    }


# ============================================================
# EMERGENCY TIMELINE
# ============================================================

@router.get("/timeline/{emergency_id}")
def get_admin_timeline(
    emergency_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    exists = db.execute(
        text(
            """
            SELECT 1
            FROM emergency_requests
            WHERE id = :emergency_id
            """
        ),
        {
            "emergency_id": str(emergency_id),
        },
    ).first()

    if not exists:
        raise HTTPException(
            status_code=404,
            detail="Emergency not found.",
        )

    rows = db.execute(
        text(
            """
            SELECT
                id,
                status,
                message,
                created_at
            FROM emergency_timeline
            WHERE emergency_request_id = :emergency_id
            ORDER BY created_at ASC
            """
        ),
        {
            "emergency_id": str(emergency_id),
        },
    ).mappings().all()

    return {
        "success": True,
        "demo_mode": True,
        "emergency_id": str(emergency_id),
        "timeline": [
            row_to_dict(row)
            for row in rows
        ],
    }


# ============================================================
# HOSPITALS
# ============================================================

@router.get("/hospitals")
def get_admin_hospitals(
    db: Session = Depends(get_db),
):
    rows = db.execute(
        text(
            """
            SELECT
                id,
                name,
                hospital_type,
                phone,
                email,
                address,

                ST_Y(location::geometry) AS latitude,
                ST_X(location::geometry) AS longitude,

                emergency_available,
                trauma_available,
                cardiology_available,
                neurology_available,
                icu_available,
                pediatrics_available,
                maternity_available,
                ambulance_available,

                rating,
                review_count,
                is_verified,
                is_demo

            FROM hospitals
            ORDER BY name ASC
            """
        )
    ).mappings().all()

    return {
        "success": True,
        "demo_mode": True,
        "hospitals": [
            row_to_dict(row)
            for row in rows
        ],
    }


# ============================================================
# AMBULANCES
# ============================================================

@router.get("/ambulances")
def get_admin_ambulances(
    db: Session = Depends(get_db),
):
    rows = db.execute(
        text(
            """
            SELECT
                id,
                vehicle_number,
                ambulance_type,
                driver_name,
                driver_phone,
                status,
                latitude,
                longitude,
                created_at,
                updated_at

            FROM ambulances
            ORDER BY vehicle_number ASC
            """
        )
    ).mappings().all()

    return {
        "success": True,
        "demo_mode": True,
        "ambulances": [
            row_to_dict(row)
            for row in rows
        ],
    }


# ============================================================
# RESET COMPLETE DEMO
# ============================================================

@router.post("/reset-demo")
def reset_admin_demo(
    db: Session = Depends(get_db),
):
    try:
        # Clear emergency-related demo records.
        db.execute(
            text(
                """
                TRUNCATE TABLE
                    emergency_requests
                RESTART IDENTITY
                CASCADE
                """
            )
        )

        # Reset demo ambulance state.
        db.execute(
            text(
                """
                UPDATE ambulances
                SET
                    status = 'AVAILABLE',
                    latitude = 22.5600,
                    longitude = 88.3500,
                    updated_at = NOW()
                WHERE vehicle_number = 'MR-DEMO-01'
                """
            )
        )

        db.commit()

        return {
            "success": True,
            "demo_mode": True,
            "message": (
                "MediRescue AI demo reset successfully. "
                "Emergency records were cleared and "
                "MR-DEMO-01 was reset to AVAILABLE."
            ),
        }

    except Exception as exc:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=f"Could not reset demo data: {str(exc)}",
        )
