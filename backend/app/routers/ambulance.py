import math

import uuid



from fastapi import APIRouter, Depends, HTTPException

from sqlalchemy import text, select

from sqlalchemy.orm import Session



from app.database import get_db

from app.models.ambulance import Ambulance

from app.models.emergency import EmergencyRequest, EmergencyTimeline





router = APIRouter(

    prefix="/ambulance",

    tags=["Ambulance"]

)





# ============================================================

# CONSTANTS

# ============================================================



DEMO_SPEED_KMH = 30.0



ARRIVAL_DISTANCE_KM = 0.02



DEMO_AMBULANCE_ID = "3fc8ae8d-27d8-4cd6-b5dc-1dd6bac363b4"



DEMO_START_LATITUDE = 22.5600

DEMO_START_LONGITUDE = 88.3500





# ============================================================

# HELPER: ADD TIMELINE EVENT

# ============================================================



def add_timeline_event(

    db: Session,

    emergency_id,

    status: str,

    message: str

):

    event = EmergencyTimeline(

        id=uuid.uuid4(),

        emergency_request_id=emergency_id,

        status=status,

        message=message

    )



    db.add(event)





# ============================================================

# HELPER: GET AMBULANCE COORDINATES

# ============================================================



def get_ambulance_coordinates(

    db: Session,

    ambulance_id

):

    """

    Get ambulance coordinates directly from latitude/longitude

    columns.



    We do NOT use PostGIS here because the ambulance model stores

    demo GPS as normal FLOAT columns.

    """



    result = db.execute(

        text(

            """

            SELECT

                latitude,

                longitude

            FROM ambulances

            WHERE id = :ambulance_id

            """

        ),

        {

            "ambulance_id": str(ambulance_id)

        }

    ).mappings().first()



    if not result:

        raise HTTPException(

            status_code=404,

            detail="Ambulance not found."

        )



    latitude = result["latitude"]

    longitude = result["longitude"]



    if latitude is None or longitude is None:

        raise HTTPException(

            status_code=400,

            detail="Ambulance latitude/longitude is not configured."

        )



    return float(latitude), float(longitude)





# ============================================================

# HELPER: GET EMERGENCY COORDINATES

# ============================================================



def get_emergency_coordinates(

    db: Session,

    emergency_id

):

    """

    Extract latitude/longitude from the emergency's PostGIS

    geography column.



    IMPORTANT:

    We deliberately do NOT use ST_Transform(ST_GeomFromWKB(...))

    because ST_GeomFromWKB removes SRID information.



    Instead, we explicitly set SRID 4326.

    """



    result = db.execute(

        text(

            """

            SELECT

                ST_Y(

                    ST_SetSRID(

                        ST_GeomFromWKB(

                            ST_AsBinary(location)

                        ),

                        4326

                    )

                ) AS latitude,



                ST_X(

                    ST_SetSRID(

                        ST_GeomFromWKB(

                            ST_AsBinary(location)

                        ),

                        4326

                    )

                ) AS longitude



            FROM emergency_requests



            WHERE id = :emergency_id

            """

        ),

        {

            "emergency_id": str(emergency_id)

        }

    ).mappings().first()



    if not result:

        raise HTTPException(

            status_code=404,

            detail="Emergency not found."

        )



    latitude = result["latitude"]

    longitude = result["longitude"]



    if latitude is None or longitude is None:

        raise HTTPException(

            status_code=400,

            detail="Emergency location is not configured."

        )



    return float(latitude), float(longitude)





# ============================================================

# HELPER: CALCULATE DISTANCE

# ============================================================



def calculate_distance_km(

    db: Session,

    ambulance_lat: float,

    ambulance_lon: float,

    emergency_id

):

    """

    Calculate distance between ambulance and emergency using

    PostGIS geography.



    Both points explicitly use SRID 4326.

    """



    result = db.execute(

        text(

            """

            SELECT

                ST_Distance(

                    ST_SetSRID(

                        ST_MakePoint(

                            :ambulance_lon,

                            :ambulance_lat

                        ),

                        4326

                    )::geography,



                    location

                ) / 1000.0 AS distance_km



            FROM emergency_requests



            WHERE id = :emergency_id

            """

        ),

        {

            "ambulance_lon": ambulance_lon,

            "ambulance_lat": ambulance_lat,

            "emergency_id": str(emergency_id)

        }

    ).scalar()



    if result is None:

        raise HTTPException(

            status_code=404,

            detail="Emergency location not found."

        )



    return float(result)





# ============================================================

# GET AVAILABLE AMBULANCES

# ============================================================



@router.get("/available")

def get_available_ambulances(

    db: Session = Depends(get_db)

):

    ambulances = (

        db.query(Ambulance)

        .filter(Ambulance.status == "AVAILABLE")

        .all()

    )



    return {

        "success": True,

        "count": len(ambulances),

        "ambulances": [

            {

                "id": str(ambulance.id),

                "vehicle_number": ambulance.vehicle_number,

                "ambulance_type": ambulance.ambulance_type,

                "driver_name": ambulance.driver_name,

                "driver_phone": ambulance.driver_phone,

                "status": ambulance.status,

                "latitude": ambulance.latitude,

                "longitude": ambulance.longitude,

                "hospital_id": (

                    str(ambulance.hospital_id)

                    if ambulance.hospital_id

                    else None

                ),

                "is_demo": ambulance.is_demo

            }

            for ambulance in ambulances

        ],

        "demo_mode": True

    }





# ============================================================

# GET AMBULANCE DETAILS

# ============================================================



@router.get("/{ambulance_id}")

def get_ambulance(

    ambulance_id: str,

    db: Session = Depends(get_db)

):

    try:

        ambulance_uuid = uuid.UUID(ambulance_id)

    except ValueError:

        raise HTTPException(

            status_code=400,

            detail="Invalid ambulance ID."

        )



    ambulance = (

        db.query(Ambulance)

        .filter(Ambulance.id == ambulance_uuid)

        .first()

    )



    if not ambulance:

        raise HTTPException(

            status_code=404,

            detail="Ambulance not found."

        )



    return {

        "success": True,

        "ambulance": {

            "id": str(ambulance.id),

            "vehicle_number": ambulance.vehicle_number,

            "ambulance_type": ambulance.ambulance_type,

            "driver_name": ambulance.driver_name,

            "driver_phone": ambulance.driver_phone,

            "status": ambulance.status,

            "latitude": ambulance.latitude,

            "longitude": ambulance.longitude,

            "hospital_id": (

                str(ambulance.hospital_id)

                if ambulance.hospital_id

                else None

            ),

            "is_demo": ambulance.is_demo

        },

        "demo_mode": True

    }





# ============================================================

# ASSIGN AMBULANCE

# ============================================================



@router.post("/{ambulance_id}/assign/{emergency_id}")
def assign_ambulance(
    ambulance_id: str,
    emergency_id: str,
    db: Session = Depends(get_db)
):
    """
    Automatically assign the nearest available real ambulance
    belonging to the hospital assigned to this emergency.

    The ambulance_id path parameter is retained for compatibility
    with the existing frontend, but it is no longer used to force
    a specific/demo ambulance.
    """

    try:
        emergency_uuid = uuid.UUID(emergency_id)
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Invalid emergency ID."
        )

    emergency = (
        db.query(EmergencyRequest)
        .filter(EmergencyRequest.id == emergency_uuid)
        .first()
    )

    if not emergency:
        raise HTTPException(
            status_code=404,
            detail="Emergency not found."
        )

    # --------------------------------------------------------
    # Hospital must accept first
    # --------------------------------------------------------

    if emergency.status != "HOSPITAL_ACCEPTED":
        raise HTTPException(
            status_code=400,
            detail=(
                "Hospital must accept the emergency before "
                "assigning an ambulance. "
                f"Current emergency status: {emergency.status}"
            )
        )

    # --------------------------------------------------------
    # Emergency must have an assigned hospital
    # --------------------------------------------------------

    if not emergency.assigned_hospital_id:
        raise HTTPException(
            status_code=400,
            detail=(
                "No hospital is assigned to this emergency, "
                "so an ambulance cannot be selected."
            )
        )

    # --------------------------------------------------------
    # Find nearest AVAILABLE REAL ambulance
    # belonging to the assigned hospital.
    # --------------------------------------------------------

    ambulance_result = db.execute(
        text(
            """
            SELECT
                a.id,
                a.vehicle_number,
                a.ambulance_type,
                a.driver_name,
                a.driver_phone,
                a.status,
                a.latitude,
                a.longitude,
                a.hospital_id,
                a.is_demo,
                ST_Distance(
                    ST_SetSRID(
                        ST_MakePoint(
                            a.longitude,
                            a.latitude
                        ),
                        4326
                    )::geography,
                    e.location
                ) / 1000.0 AS distance_km
            FROM ambulances a
            CROSS JOIN emergency_requests e
           WHERE e.id = :emergency_id
  AND a.status = 'AVAILABLE'
  AND a.hospital_id = :hospital_id
  AND a.latitude IS NOT NULL
  AND a.longitude IS NOT NULL
            ORDER BY distance_km ASC
            LIMIT 1
            """
        ),
        {
            "emergency_id": str(emergency.id),
            "hospital_id": str(emergency.assigned_hospital_id)
        }
    ).mappings().first()

    if not ambulance_result:
        raise HTTPException(
            status_code=409,
            detail=(
                "No available real ambulance was found for the "
                "assigned hospital."
            )
        )

    ambulance_uuid = uuid.UUID(str(ambulance_result["id"]))

    ambulance = (
        db.query(Ambulance)
        .filter(Ambulance.id == ambulance_uuid)
        .first()
    )

    if not ambulance:
        raise HTTPException(
            status_code=404,
            detail="Selected ambulance no longer exists."
        )

    # --------------------------------------------------------
    # Final availability check
    # --------------------------------------------------------

    if ambulance.status != "AVAILABLE":
        raise HTTPException(
            status_code=409,
            detail=(
                "The selected ambulance is no longer available. "
                "Please try again."
            )
        )

    # --------------------------------------------------------
    # Assign ambulance
    # --------------------------------------------------------

    ambulance.status = "ASSIGNED"

    emergency.assigned_ambulance_id = ambulance.id
    emergency.status = "AMBULANCE_ASSIGNED"

    add_timeline_event(
        db,
        emergency.id,
        "AMBULANCE_ASSIGNED",
        (
            f"Ambulance {ambulance.vehicle_number} "
            f"automatically assigned from "
            f"{float(ambulance_result['distance_km']):.2f} km away."
        )
    )

    db.commit()
    db.refresh(ambulance)
    db.refresh(emergency)

    return {
        "success": True,
        "message": "Nearest available ambulance assigned automatically.",
        "ambulance": {
            "id": str(ambulance.id),
            "vehicle_number": ambulance.vehicle_number,
            "ambulance_type": ambulance.ambulance_type,
            "driver_name": ambulance.driver_name,
            "driver_phone": ambulance.driver_phone,
            "status": ambulance.status,
            "latitude": ambulance.latitude,
            "longitude": ambulance.longitude,
            "hospital_id": (
                str(ambulance.hospital_id)
                if ambulance.hospital_id
                else None
            ),
            "is_demo": ambulance.is_demo,
            "distance_km": round(
                float(ambulance_result["distance_km"]),
                3
            )
        },
        "emergency": {
            "id": str(emergency.id),
            "status": emergency.status
        },
        "selection": {
            "automatic": True,
            "criteria": [
                "AVAILABLE",
                "REAL_AMBULANCE",
                "ASSIGNED_HOSPITAL",
                "NEAREST_DISTANCE"
            ]
        },
        "demo_mode": False
    }
# ============================================================

# START JOURNEY / EN ROUTE

# ============================================================



@router.post("/{ambulance_id}/en-route/{emergency_id}")

def ambulance_en_route(

    ambulance_id: str,

    emergency_id: str,

    db: Session = Depends(get_db)

):

    try:

        ambulance_uuid = uuid.UUID(ambulance_id)

        emergency_uuid = uuid.UUID(emergency_id)

    except ValueError:

        raise HTTPException(

            status_code=400,

            detail="Invalid ambulance or emergency ID."

        )



    ambulance = (

        db.query(Ambulance)

        .filter(Ambulance.id == ambulance_uuid)

        .first()

    )



    emergency = (

        db.query(EmergencyRequest)

        .filter(EmergencyRequest.id == emergency_uuid)

        .first()

    )



    if not ambulance:

        raise HTTPException(

            status_code=404,

            detail="Ambulance not found."

        )



    if not emergency:

        raise HTTPException(

            status_code=404,

            detail="Emergency not found."

        )



    # --------------------------------------------------------

    # Allow starting from ASSIGNED only

    # --------------------------------------------------------



    if ambulance.status != "ASSIGNED":

        raise HTTPException(

            status_code=400,

            detail=(

                "Ambulance must be ASSIGNED before starting "

                f"the journey. Current status: {ambulance.status}"

            )

        )



    if emergency.status != "AMBULANCE_ASSIGNED":

        raise HTTPException(

            status_code=400,

            detail=(

                "Emergency must be in AMBULANCE_ASSIGNED status "

                "before starting the journey. "

                f"Current status: {emergency.status}"

            )

        )



    ambulance.status = "EN_ROUTE"



    emergency.status = "AMBULANCE_EN_ROUTE"



    add_timeline_event(

        db,

        emergency.id,

        "AMBULANCE_EN_ROUTE",

        (

            f"Ambulance {ambulance.vehicle_number} "

            "started journey to the emergency."

        )

    )



    db.commit()



    return {

        "success": True,

        "message": "Ambulance journey started.",

        "ambulance": {

            "id": str(ambulance.id),

            "vehicle_number": ambulance.vehicle_number,

            "status": ambulance.status,

            "latitude": ambulance.latitude,

            "longitude": ambulance.longitude

        },

        "emergency": {

            "id": str(emergency.id),

            "status": emergency.status

        },

        "demo_mode": True,

        "movement": {

            "automatic": True,

            "interval_seconds": 5

        }

    }





# ============================================================

# MOVE AMBULANCE

# ============================================================



@router.post("/{ambulance_id}/move/{emergency_id}")

def move_ambulance(

    ambulance_id: str,

    emergency_id: str,

    db: Session = Depends(get_db)

):

    try:

        ambulance_uuid = uuid.UUID(ambulance_id)

        emergency_uuid = uuid.UUID(emergency_id)

    except ValueError:

        raise HTTPException(

            status_code=400,

            detail="Invalid ambulance or emergency ID."

        )



    ambulance = (

        db.query(Ambulance)

        .filter(Ambulance.id == ambulance_uuid)

        .first()

    )



    emergency = (

        db.query(EmergencyRequest)

        .filter(EmergencyRequest.id == emergency_uuid)

        .first()

    )



    if not ambulance:

        raise HTTPException(

            status_code=404,

            detail="Ambulance not found."

        )



    if not emergency:

        raise HTTPException(

            status_code=404,

            detail="Emergency not found."

        )



    # --------------------------------------------------------

    # Must be EN_ROUTE

    # --------------------------------------------------------



    if ambulance.status != "EN_ROUTE":

        raise HTTPException(

            status_code=400,

            detail=(

                "Ambulance must be EN_ROUTE before moving. "

                f"Current status: {ambulance.status}"

            )

        )



    # --------------------------------------------------------

    # Get current ambulance coordinates

    # --------------------------------------------------------



    ambulance_lat, ambulance_lon = get_ambulance_coordinates(

        db,

        ambulance.id

    )



    # --------------------------------------------------------

    # Get emergency coordinates

    # --------------------------------------------------------



    emergency_lat, emergency_lon = get_emergency_coordinates(

        db,

        emergency.id

    )



    # --------------------------------------------------------

    # Calculate current distance

    # --------------------------------------------------------



    current_distance_km = calculate_distance_km(

        db,

        ambulance_lat,

        ambulance_lon,

        emergency.id

    )



    # --------------------------------------------------------

    # Already arrived

    # --------------------------------------------------------



    if current_distance_km <= ARRIVAL_DISTANCE_KM:



        ambulance.latitude = emergency_lat

        ambulance.longitude = emergency_lon



        ambulance.status = "ARRIVED"



        emergency.status = "AMBULANCE_ARRIVED"



        add_timeline_event(

            db,

            emergency.id,

            "AMBULANCE_ARRIVED",

            (

                f"Ambulance {ambulance.vehicle_number} "

                "has arrived at the emergency location."

            )

        )



        db.commit()



        return {

            "success": True,

            "message": "Ambulance has arrived.",

            "ambulance": {

                "id": str(ambulance.id),

                "vehicle_number": ambulance.vehicle_number,

                "status": ambulance.status,

                "latitude": ambulance.latitude,

                "longitude": ambulance.longitude

            },

            "emergency": {

                "id": str(emergency.id),

                "status": emergency.status

            },

            "tracking": {

                "distance_km": 0,

                "eta_minutes": 0

            },

            "demo_mode": True

        }



    # --------------------------------------------------------

    # Move 30% closer to emergency

    # --------------------------------------------------------



    movement_factor = 0.30



    new_latitude = (

        ambulance_lat

        + (emergency_lat - ambulance_lat)

        * movement_factor

    )



    new_longitude = (

        ambulance_lon

        + (emergency_lon - ambulance_lon)

        * movement_factor

    )



    # --------------------------------------------------------

    # Update ambulance position

    # --------------------------------------------------------



    ambulance.latitude = new_latitude

    ambulance.longitude = new_longitude



    # --------------------------------------------------------

    # Calculate remaining distance

    # --------------------------------------------------------



    remaining_distance_km = calculate_distance_km(

        db,

        new_latitude,

        new_longitude,

        emergency.id

    )



    # --------------------------------------------------------

    # Calculate demo ETA

    # --------------------------------------------------------



    eta_minutes = math.ceil(

        (remaining_distance_km / DEMO_SPEED_KMH) * 60

    )



    # --------------------------------------------------------

    # Check arrival after movement

    # --------------------------------------------------------



    if remaining_distance_km <= ARRIVAL_DISTANCE_KM:



        ambulance.latitude = emergency_lat

        ambulance.longitude = emergency_lon



        ambulance.status = "ARRIVED"



        emergency.status = "AMBULANCE_ARRIVED"



        add_timeline_event(

            db,

            emergency.id,

            "AMBULANCE_ARRIVED",

            (

                f"Ambulance {ambulance.vehicle_number} "

                "arrived at the emergency location."

            )

        )



        db.commit()



        return {

            "success": True,

            "message": "Ambulance has arrived at the emergency location.",

            "ambulance": {

                "id": str(ambulance.id),

                "vehicle_number": ambulance.vehicle_number,

                "status": ambulance.status,

                "latitude": ambulance.latitude,

                "longitude": ambulance.longitude

            },

            "emergency": {

                "id": str(emergency.id),

                "status": emergency.status

            },

            "tracking": {

                "distance_km": 0,

                "eta_minutes": 0

            },

            "demo_mode": True

        }



    # --------------------------------------------------------

    # Add movement timeline event

    # --------------------------------------------------------



    add_timeline_event(

        db,

        emergency.id,

        "AMBULANCE_MOVING",

        (

            f"Ambulance {ambulance.vehicle_number} moved closer "

            f"to the emergency. Remaining distance: "

            f"{remaining_distance_km:.2f} km."

        )

    )



    db.commit()



    return {

        "success": True,

        "message": "Ambulance moved closer to the emergency.",

        "ambulance": {

            "id": str(ambulance.id),

            "vehicle_number": ambulance.vehicle_number,

            "status": ambulance.status,

            "latitude": ambulance.latitude,

            "longitude": ambulance.longitude

        },

        "emergency": {

            "id": str(emergency.id),

            "status": emergency.status,

            "latitude": emergency_lat,

            "longitude": emergency_lon

        },

        "tracking": {

            "distance_km": round(

                remaining_distance_km,

                3

            ),

            "eta_minutes": eta_minutes

        },

        "demo_mode": True,

        "eta_note": (

            "Demo ETA based on assumed 30 km/h speed; "

            "not live traffic."

        )

    }





# ============================================================

# TRACKING

# ============================================================



@router.get("/tracking/{ambulance_id}/{emergency_id}")

def ambulance_tracking(

    ambulance_id: str,

    emergency_id: str,

    db: Session = Depends(get_db)

):

    try:

        ambulance_uuid = uuid.UUID(ambulance_id)

        emergency_uuid = uuid.UUID(emergency_id)

    except ValueError:

        raise HTTPException(

            status_code=400,

            detail="Invalid ambulance or emergency ID."

        )



    ambulance = (

        db.query(Ambulance)

        .filter(Ambulance.id == ambulance_uuid)

        .first()

    )



    emergency = (

        db.query(EmergencyRequest)

        .filter(EmergencyRequest.id == emergency_uuid)

        .first()

    )



    if not ambulance:

        raise HTTPException(

            status_code=404,

            detail="Ambulance not found."

        )



    if not emergency:

        raise HTTPException(

            status_code=404,

            detail="Emergency not found."

        )



    # --------------------------------------------------------

    # Get ambulance coordinates

    # --------------------------------------------------------



    ambulance_lat, ambulance_lon = get_ambulance_coordinates(

        db,

        ambulance.id

    )



    # --------------------------------------------------------

    # Get emergency coordinates

    # --------------------------------------------------------



    emergency_lat, emergency_lon = get_emergency_coordinates(

        db,

        emergency.id

    )



    # --------------------------------------------------------

    # Calculate distance

    # --------------------------------------------------------



    distance_km = calculate_distance_km(

        db,

        ambulance_lat,

        ambulance_lon,

        emergency.id

    )



    # --------------------------------------------------------

    # ETA

    # --------------------------------------------------------



    if distance_km <= ARRIVAL_DISTANCE_KM:

        eta_minutes = 0

    else:

        eta_minutes = math.ceil(

            (distance_km / DEMO_SPEED_KMH) * 60

        )



    return {

        "success": True,



        "ambulance": {

            "id": str(ambulance.id),

            "vehicle_number": ambulance.vehicle_number,

            "status": ambulance.status,

            "latitude": ambulance_lat,

            "longitude": ambulance_lon

        },



        "emergency": {

            "id": str(emergency.id),

            "status": emergency.status,

            "latitude": emergency_lat,

            "longitude": emergency_lon

        },



        "tracking": {

            "distance_km": round(

                distance_km,

                3

            ),

            "eta_minutes": eta_minutes

        },



        "demo_mode": True,



        "eta_note": (

            "Demo ETA based on assumed 30 km/h speed; "

            "not live traffic."

        )

    }





# ============================================================

# RESET DEMO AMBULANCE

# ============================================================



@router.post("/reset-demo/{ambulance_id}")

def reset_demo_ambulance(

    ambulance_id: str,

    db: Session = Depends(get_db)

):

    try:

        ambulance_uuid = uuid.UUID(ambulance_id)

    except ValueError:

        raise HTTPException(

            status_code=400,

            detail="Invalid ambulance ID."

        )



    ambulance = (

        db.query(Ambulance)

        .filter(Ambulance.id == ambulance_uuid)

        .first()

    )



    if not ambulance:

        raise HTTPException(

            status_code=404,

            detail="Ambulance not found."

        )



    # --------------------------------------------------------

    # Reset ambulance

    # --------------------------------------------------------



    ambulance.status = "AVAILABLE"



    ambulance.latitude = DEMO_START_LATITUDE

    ambulance.longitude = DEMO_START_LONGITUDE



    db.commit()

    db.refresh(ambulance)



    return {

        "success": True,

        "message": (

            "Demo ambulance reset successfully."

        ),

        "ambulance": {

            "id": str(ambulance.id),

            "vehicle_number": ambulance.vehicle_number,

            "status": ambulance.status,

            "latitude": ambulance.latitude,

            "longitude": ambulance.longitude

        },

        "demo_mode": True

    }





# ============================================================

# MARK ARRIVED MANUALLY

# ============================================================



@router.post("/{ambulance_id}/arrived/{emergency_id}")

def mark_arrived(

    ambulance_id: str,

    emergency_id: str,

    db: Session = Depends(get_db)

):

    try:

        ambulance_uuid = uuid.UUID(ambulance_id)

        emergency_uuid = uuid.UUID(emergency_id)

    except ValueError:

        raise HTTPException(

            status_code=400,

            detail="Invalid ambulance or emergency ID."

        )



    ambulance = (

        db.query(Ambulance)

        .filter(Ambulance.id == ambulance_uuid)

        .first()

    )



    emergency = (

        db.query(EmergencyRequest)

        .filter(EmergencyRequest.id == emergency_uuid)

        .first()

    )



    if not ambulance:

        raise HTTPException(

            status_code=404,

            detail="Ambulance not found."

        )



    if not emergency:

        raise HTTPException(

            status_code=404,

            detail="Emergency not found."

        )



    # --------------------------------------------------------

    # Get emergency coordinates

    # --------------------------------------------------------



    emergency_lat, emergency_lon = get_emergency_coordinates(

        db,

        emergency.id

    )



    # --------------------------------------------------------

    # Move ambulance to destination

    # --------------------------------------------------------



    ambulance.latitude = emergency_lat

    ambulance.longitude = emergency_lon



    ambulance.status = "ARRIVED"



    emergency.status = "AMBULANCE_ARRIVED"



    add_timeline_event(

        db,

        emergency.id,

        "AMBULANCE_ARRIVED",

        (

            f"Ambulance {ambulance.vehicle_number} "

            "marked as arrived."

        )

    )



    db.commit()



    return {

        "success": True,

        "message": "Ambulance marked as arrived.",

        "ambulance": {

            "id": str(ambulance.id),

            "vehicle_number": ambulance.vehicle_number,

            "status": ambulance.status,

            "latitude": ambulance.latitude,

            "longitude": ambulance.longitude

        },

        "emergency": {

            "id": str(emergency.id),

            "status": emergency.status

        },

        "demo_mode": True

    }