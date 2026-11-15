import uuid

from datetime import datetime



from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from pydantic import BaseModel

from sqlalchemy import text

from sqlalchemy.orm import Session



from app.database import get_db

from app.models.user import User, EmergencyContact

from app.models.emergency import EmergencyRequest, EmergencyTimeline

from app.models.notification import Notification



from app.ai.rag_engine import retrieve_relevant_knowledge
from app.utils.jwt import decode_access_token





# ============================================================

# MediRescue AI - Emergency Router

# ============================================================



router = APIRouter(

    prefix="/emergency",

    tags=["Emergency"]

)

# JWT authentication for protected emergency actions.
security = HTTPBearer()





# ============================================================

# Request Schema

# ============================================================



class EmergencyRequestInput(BaseModel):

    description: str

    latitude: float

    longitude: float





# ============================================================

# Emergency Classification

# ============================================================



def classify_emergency(description: str):

    """

    Basic emergency classification layer.



    RAG is used after classification to retrieve

    grounded emergency guidance.



    This is NOT a medical diagnosis.

    """



    if not description:

        return {

            "type": "GENERAL",

            "severity": "MEDIUM",

            "keywords": ["Emergency"]

        }



    text_value = description.lower()



    # --------------------------------------------------------

    # CARDIAC

    # --------------------------------------------------------



    cardiac_keywords = [

        "chest pain",

        "chest pressure",

        "heart attack",

        "heart pain",

        "cardiac",

        "breathing difficulty",

        "difficulty breathing",

        "shortness of breath",

        "breathless",

        "breathing problem",

        "severe chest",

    ]



    if any(

        keyword in text_value

        for keyword in cardiac_keywords

    ):

        return {

            "type": "CARDIAC",

            "severity": "CRITICAL",

            "keywords": [

                "Emergency",

                "Cardiology",

                "ICU"

            ]

        }



    # --------------------------------------------------------

    # TRAUMA

    # --------------------------------------------------------



    trauma_keywords = [

        "accident",

        "road accident",

        "crash",

        "injury",

        "injured",

        "bleeding",

        "severe bleeding",

        "fracture",

        "broken bone",

        "wound",

        "trauma",

        "fall",

    ]



    if any(

        keyword in text_value

        for keyword in trauma_keywords

    ):

        return {

            "type": "TRAUMA",

            "severity": "HIGH",

            "keywords": [

                "Emergency",

                "Trauma",

                "ICU"

            ]

        }



    # --------------------------------------------------------

    # NEUROLOGICAL

    # --------------------------------------------------------



    neurological_keywords = [

        "stroke",

        "paralysis",

        "paralyzed",

        "unconscious",

        "seizure",

        "convulsion",

        "brain",

        "neurological",

        "cannot speak",

        "difficulty speaking",

    ]



    if any(

        keyword in text_value

        for keyword in neurological_keywords

    ):

        return {

            "type": "NEUROLOGICAL",

            "severity": "CRITICAL",

            "keywords": [

                "Emergency",

                "Neurology",

                "ICU"

            ]

        }



    # --------------------------------------------------------

    # PEDIATRIC

    # --------------------------------------------------------



    pediatric_keywords = [

        "child",

        "baby",

        "infant",

        "kid",

        "pediatric",

        "paediatric",

        "children",

    ]



    if any(

        keyword in text_value

        for keyword in pediatric_keywords

    ):

        return {

            "type": "PEDIATRIC",

            "severity": "HIGH",

            "keywords": [

                "Emergency",

                "Pediatrics"

            ]

        }



    # --------------------------------------------------------

    # GENERAL

    # --------------------------------------------------------



    return {

        "type": "GENERAL",

        "severity": "MEDIUM",

        "keywords": [

            "Emergency"

        ]

    }





# ============================================================

# AI + RAG Analysis

# ============================================================



def generate_ai_analysis(

    description: str,

    emergency_type: str,

    severity: str

):

    """

    Combine emergency classification with RAG retrieval.



    The RAG knowledge base provides grounded emergency

    safety information.



    This function does NOT diagnose the patient.

    """



    try:



        rag_result = retrieve_relevant_knowledge(

            query=description,

            emergency_type=emergency_type,

            top_k=3,

        )



    except Exception as exc:



        rag_result = {

            "success": False,

            "context": "",

            "source": None,

            "result_count": 0,

            "error": str(exc),

        }



    # --------------------------------------------------------

    # Default fallback

    # --------------------------------------------------------



    if emergency_type == "CARDIAC":



        summary = (

            "The emergency description indicates potentially "

            "serious cardiac or breathing-related symptoms."

        )



        recommendation = (

            "Seek emergency medical assistance immediately. "

            "Do not delay emergency care."

        )



    elif emergency_type == "TRAUMA":



        summary = (

            "The emergency description indicates a potentially "

            "serious injury or trauma-related situation."

        )



        recommendation = (

            "Seek emergency medical assistance immediately "

            "and avoid unnecessary movement when serious injury "

            "is suspected."

        )



    elif emergency_type == "NEUROLOGICAL":



        summary = (

            "The emergency description contains symptoms that "

            "may require urgent neurological emergency assessment."

        )



        recommendation = (

            "Seek emergency medical assistance immediately "

            "and do not delay professional assessment."

        )



    elif emergency_type == "PEDIATRIC":



        summary = (

            "The emergency description involves a child or "

            "infant and may require urgent medical assessment."

        )



        recommendation = (

            "Seek appropriate emergency medical assistance "

            "and do not delay professional medical care."

        )



    else:



        summary = (

            "The emergency description could not be confidently "

            "categorized and should be assessed by emergency "

            "medical professionals when serious symptoms are present."

        )



        recommendation = (

            "Seek appropriate emergency medical assistance "

            "if serious or rapidly worsening symptoms are present."

        )



    # --------------------------------------------------------

    # Safety guidance from RAG

    # --------------------------------------------------------



    safety_guidance = []



    if rag_result.get("success"):



        context = rag_result.get(

            "context",

            ""

        )



        # Keep the complete grounded context available

        # for the frontend/API.

        safety_guidance = context



    else:



        safety_guidance = (

            "Emergency guidance is currently unavailable. "

            "Seek professional emergency medical assistance."

        )



    return {

        "type": emergency_type,

        "severity": severity,

        "summary": summary,

        "recommendation": recommendation,

        "safety_guidance": safety_guidance,

        "rag": {

            "enabled": True,

            "success": rag_result.get(

                "success",

                False

            ),

            "source": rag_result.get(

                "source"

            ),

            "retrieved_sections": rag_result.get(

                "result_count",

                0

            ),

        },

        "disclaimer": (

            "MediRescue AI provides emergency safety guidance "

            "and does not provide a medical diagnosis."

        ),

    }





# ============================================================

# Timeline Helper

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

        message=message,

    )



    db.add(event)



    return event





# ============================================================

# Demo User

# ============================================================
# Authenticated User
# ============================================================

def get_authenticated_user(
    credentials: HTTPAuthorizationCredentials,
    db: Session
):
    """
    Resolve the real logged-in user from the JWT access token.

    The JWT created by /auth/login contains the user's UUID
    in the `sub` claim.
    """

    token = credentials.credentials

    payload = decode_access_token(token)

    if not payload:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token."
        )

    user_id = payload.get("sub")

    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Invalid token payload."
        )

    try:
        user = (
            db.query(User)
            .filter(User.id == uuid.UUID(str(user_id)))
            .first()
        )
    except (ValueError, AttributeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid user ID in access token."
        )

    if not user:
        raise HTTPException(
            status_code=401,
            detail="Authenticated user not found."
        )

    return user


# ============================================================

# Demo Family Notifications

# ============================================================



def create_demo_family_notifications(

    db: Session,

    user_id,

    emergency_id,

    emergency_type: str,

    severity: str,

):

    """

    Prepare demo family notifications for the user's saved

    emergency contacts.



    DEMO ONLY:

    No SMS, WhatsApp message, phone call, or push notification

    is actually sent.

    """



    contacts = (

        db.query(EmergencyContact)

        .filter(

            EmergencyContact.user_id == user_id

        )

        .order_by(

            EmergencyContact.created_at.asc()

        )

        .all()

    )



    notifications = []



    for contact in contacts:

        message = (

            "Demo emergency alert: "

            "A MediRescue emergency has been created "

            f"with {severity} severity "

            f"({emergency_type}). "

            "Please contact the user and seek appropriate "

            "emergency assistance."

        )



        notification = Notification(

            id=uuid.uuid4(),

            user_id=user_id,

            emergency_request_id=emergency_id,

            notification_type="FAMILY_EMERGENCY_ALERT",

            title="MediRescue Emergency Alert",

            message=message,

            is_read=False,

            channel="DEMO",

        )



        db.add(notification)



        add_timeline_event(

            db=db,

            emergency_id=emergency_id,

            status="FAMILY_ALERT_PREPARED",

            message=(

                f"Demo family alert prepared for "

                f"{contact.name} ({contact.phone})."

            ),

        )



        notifications.append(

            {

                "notification_id": str(notification.id),

                "contact_id": str(contact.id),

                "name": contact.name,

                "phone": contact.phone,

                "relationship": contact.relationship,

                "status": "PREPARED",

                "message": message,

                "sent": False,

                "demo_mode": True,

            }

        )



    return notifications





# ============================================================

# Analyze Emergency

# ============================================================



@router.post("/analyze")

def analyze_emergency(

    request: EmergencyRequestInput,

    db: Session = Depends(get_db)

):



    if not request.description.strip():



        raise HTTPException(

            status_code=400,

            detail="Emergency description is required."

        )



    classification = classify_emergency(

        request.description

    )



    ai_analysis = generate_ai_analysis(

        description=request.description,

        emergency_type=classification["type"],

        severity=classification["severity"],

    )



    return {

        "success": True,

        "demo_mode": True,



        "analysis": ai_analysis,



        "emergency_type": classification["type"],



        "severity": classification["severity"],



        "required_capabilities": classification[

            "keywords"

        ],



        "description": request.description,



        "location": {

            "latitude": request.latitude,

            "longitude": request.longitude,

        },

    }





# ============================================================

# SOS

# ============================================================



@router.post("/sos")

def create_sos(
    request: EmergencyRequestInput,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):



    if not request.description.strip():



        raise HTTPException(

            status_code=400,

            detail="Emergency description is required."

        )



    # --------------------------------------------------------

    # Demo user

    # --------------------------------------------------------



    user = get_authenticated_user(
        credentials=credentials,
        db=db
    )



    # --------------------------------------------------------

    # Classify emergency

    # --------------------------------------------------------



    # Quick SOS: the patient may be unable to describe symptoms.
    # Treat this explicit SOS message as critical priority instead of
    # allowing the generic classifier to default to MEDIUM severity.
    is_quick_sos = request.description.strip().upper().startswith("URGENT SOS:")

    if is_quick_sos:
        classification = {
            "type": "GENERAL",
            "severity": "CRITICAL",
            "keywords": ["Emergency", "ICU"],
        }
    else:
        classification = classify_emergency(request.description)

    emergency_type = classification["type"]
    severity = classification["severity"]



    # --------------------------------------------------------

    # AI + RAG

    # --------------------------------------------------------



    ai_analysis = generate_ai_analysis(
        description=request.description,
        emergency_type=emergency_type,
        severity=severity,
    )

    if is_quick_sos:
        ai_analysis["summary"] = (
            "An urgent SOS was triggered because the patient may be unable "
            "to describe the emergency. Immediate professional assessment is needed."
        )
        ai_analysis["recommendation"] = (
            "Treat as a critical-priority emergency. Request emergency medical "
            "assistance immediately; do not delay care while trying to identify symptoms."
        )
        ai_analysis["severity"] = "CRITICAL"



    # --------------------------------------------------------

    # Create PostGIS point

    #

    # POINT(longitude latitude)

    # --------------------------------------------------------



    location_wkt = (

        f"SRID=4326;"

        f"POINT({request.longitude} {request.latitude})"

    )



    emergency_id = uuid.uuid4()



    emergency = EmergencyRequest(

        id=emergency_id,

        user_id=user.id,

        emergency_description=request.description,

        emergency_type=emergency_type,

        severity=severity,

        location=location_wkt,

        address=None,

        status="SEARCHING",

        ai_summary=ai_analysis["summary"],

        ai_recommendation=ai_analysis["recommendation"],

    )



    db.add(emergency)



    db.flush()



    # --------------------------------------------------------

    # Timeline: SOS CREATED

    # --------------------------------------------------------



    add_timeline_event(

        db=db,

        emergency_id=emergency.id,

        status="SOS_CREATED",

        message="Emergency SOS request created.",

    )



    # --------------------------------------------------------

    # Timeline: AI ANALYZED

    # --------------------------------------------------------



    add_timeline_event(

        db=db,

        emergency_id=emergency.id,

        status="AI_ANALYZED",

        message=(

            f"AI classified emergency as "

            f"{emergency_type} with "

            f"{severity} severity."

        ),

    )



    # --------------------------------------------------------

    # Find suitable hospitals

    # --------------------------------------------------------



    hospitals = db.execute(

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

                is_verified,

                is_demo,



                ST_Distance(

                    location,

                    ST_SetSRID(

                        ST_MakePoint(

                            :longitude,

                            :latitude

                        ),

                        4326

                    )::geography

                ) / 1000.0 AS distance_km



            FROM hospitals



            WHERE emergency_available = TRUE

            AND is_demo = FALSE
            ORDER BY distance_km ASC

            """

        ),

        {

            "longitude": request.longitude,

            "latitude": request.latitude,

        },

    ).mappings().all()



    # --------------------------------------------------------

    # Rank hospitals

    # --------------------------------------------------------



    ranked_hospitals = []



    required_capabilities = set(

        classification["keywords"]

    )



    for hospital in hospitals:



        capability_score = 0



        # Emergency is already guaranteed by query.

        capability_score += 50



        if (

            "Trauma" in required_capabilities

            and hospital["trauma_available"]

        ):

            capability_score += 10



        if (

            "Cardiology" in required_capabilities

            and hospital["cardiology_available"]

        ):

            capability_score += 10



        if (

            "Neurology" in required_capabilities

            and hospital["neurology_available"]

        ):

            capability_score += 10



        if (

            "ICU" in required_capabilities

            and hospital["icu_available"]

        ):

            capability_score += 10



        if (

            "Pediatrics" in required_capabilities

            and hospital["pediatrics_available"]

        ):

            capability_score += 10



        # ----------------------------------------------------

        # Distance score

        # ----------------------------------------------------



        distance_km = float(

            hospital["distance_km"] or 0

        )



        if distance_km <= 1:

            distance_score = 20



        elif distance_km <= 3:

            distance_score = 15



        elif distance_km <= 5:

            distance_score = 10



        elif distance_km <= 10:

            distance_score = 5



        else:

            distance_score = 2



        # ----------------------------------------------------

        # Rating

        # ----------------------------------------------------



        rating = float(

            hospital["rating"] or 0

        )



        rating_score = min(

            rating * 2,

            10

        )



        # ----------------------------------------------------

        # Verification / trust

        # ----------------------------------------------------



        trust_score = 0



        if hospital["is_verified"]:

            trust_score += 7
        # ----------------------------------------------------

        # Total

        # ----------------------------------------------------



        suitability_score = min(

            capability_score

            + distance_score

            + rating_score

            + trust_score,

            100,

        )



        # ----------------------------------------------------

        # Demo ETA

        # ----------------------------------------------------



        assumed_speed_kmh = 30



        eta_minutes = round(

            (

                distance_km

                / assumed_speed_kmh

            ) * 60

        )



        ranked_hospitals.append(

            {

                "hospital_id": str(

                    hospital["id"]

                ),



                "name": hospital["name"],



                "hospital_type": hospital[

                    "hospital_type"

                ],



                "phone": hospital["phone"],



                "email": hospital["email"],



                "address": hospital["address"],



                "latitude": float(

                    hospital["latitude"]

                ),



                "longitude": float(

                    hospital["longitude"]

                ),



                "distance_km": round(

                    distance_km,

                    2

                ),



                "eta_minutes": eta_minutes,



                "rating": rating,



                "verified": bool(

                    hospital["is_verified"]

                ),



                "demo": bool(

                    hospital["is_demo"]

                ),



                "suitability_score": round(

                    suitability_score,

                    2

                ),



                "capability_score": capability_score,



                "distance_score": distance_score,



                "rating_score": round(

                    rating_score,

                    2

                ),



                "trust_score": trust_score,

            }

        )



    # --------------------------------------------------------

    # Sort hospitals

    # --------------------------------------------------------



    ranked_hospitals.sort(

        key=lambda hospital: (

            -hospital["suitability_score"],

            hospital["distance_km"],

        )

    )



    # --------------------------------------------------------

    # Select best hospital

    # --------------------------------------------------------



    best_hospital = (

        ranked_hospitals[0]

        if ranked_hospitals

        else None

    )



    if best_hospital:



        emergency.recommended_hospital_id = (

            uuid.UUID(

                best_hospital["hospital_id"]

            )

        )



        add_timeline_event(

            db=db,

            emergency_id=emergency.id,

            status="HOSPITAL_MATCHED",

            message=(

                f"Recommended hospital: "

                f"{best_hospital['name']} "

                f"with suitability score "

                f"{best_hospital['suitability_score']}."

            ),

        )



    # --------------------------------------------------------

    # Demo family notifications

    # --------------------------------------------------------



    family_notifications = create_demo_family_notifications(

        db=db,

        user_id=user.id,

        emergency_id=emergency.id,

        emergency_type=emergency_type,

        severity=severity,

    )



    # --------------------------------------------------------

    # Save

    # --------------------------------------------------------



    db.commit()



    # --------------------------------------------------------

    # Response

    # --------------------------------------------------------



    return {

        "success": True,



        "demo_mode": True,



        "emergency_id": str(

            emergency.id

        ),



        "status": emergency.status,



        "emergency": {

            "id": str(

                emergency.id

            ),



            "user_id": str(

                user.id

            ),



            "emergency_description": (

                emergency.emergency_description

            ),



            "emergency_type": (

                emergency.emergency_type

            ),



            "severity": (

                emergency.severity

            ),



            "status": emergency.status,



            "address": emergency.address,



            "location": {

                "srid": 4326,

                "latitude": request.latitude,

                "longitude": request.longitude,

            },



            "ai_summary": (

                emergency.ai_summary

            ),



            "ai_recommendation": (

                emergency.ai_recommendation

            ),



            "ai_analysis": ai_analysis,



            "recommended_hospital_id": (

                str(

                    emergency.recommended_hospital_id

                )

                if emergency.recommended_hospital_id

                else None

            ),

        },



        "ai_analysis": ai_analysis,



        "best_hospital": best_hospital,



        "ranked_hospitals": ranked_hospitals,



        "family_notifications": family_notifications,



        "eta_note": (

            "Hospital ETA is a demo estimate based on "

            "an assumed speed of 30 km/h. It is not "

            "live traffic information."

        ),

    }





# ============================================================

# Timeline

# ============================================================



@router.get("/{emergency_id}/timeline")

def get_emergency_timeline(

    emergency_id: uuid.UUID,

    db: Session = Depends(get_db)

):



    emergency = (

        db.query(EmergencyRequest)

        .filter(

            EmergencyRequest.id == emergency_id

        )

        .first()

    )



    if not emergency:



        raise HTTPException(

            status_code=404,

            detail="Emergency not found."

        )



    events = (

        db.query(EmergencyTimeline)

        .filter(

            EmergencyTimeline.emergency_request_id

            == emergency_id

        )

        .order_by(

            EmergencyTimeline.created_at.asc()

        )

        .all()

    )



    return {

        "success": True,



        "emergency_id": str(

            emergency_id

        ),



        "timeline": [

            {

                "id": str(event.id),

                "status": event.status,

                "message": event.message,

                "created_at": (

                    event.created_at.isoformat()

                    if event.created_at

                    else None

                ),

            }

            for event in events

        ],

    }





# ============================================================

# Emergency Status

# ============================================================



@router.get("/{emergency_id}/status")

def get_emergency_status(

    emergency_id: uuid.UUID,

    db: Session = Depends(get_db)

):



    emergency = (

        db.query(EmergencyRequest)

        .filter(

            EmergencyRequest.id == emergency_id

        )

        .first()

    )



    if not emergency:



        raise HTTPException(

            status_code=404,

            detail="Emergency not found."

        )



    events = (

        db.query(EmergencyTimeline)

        .filter(

            EmergencyTimeline.emergency_request_id

            == emergency_id

        )

        .order_by(

            EmergencyTimeline.created_at.asc()

        )

        .all()

    )



    timeline = [

        {

            "id": str(event.id),

            "status": event.status,

            "message": event.message,

            "created_at": (

                event.created_at.isoformat()

                if event.created_at

                else None

            ),

        }

        for event in events

    ]



    ai = {

        "type": emergency.emergency_type,

        "severity": emergency.severity,

        "summary": emergency.ai_summary,

        "recommendation": emergency.ai_recommendation,

        "safety_guidance": None,

        "rag": {

            "enabled": True

        },

        "disclaimer": (

            "MediRescue AI provides emergency safety guidance "

            "and does not provide a medical diagnosis."

        ),

    }



    return {

        "success": True,



        "demo_mode": True,



        "emergency_id": str(

            emergency.id

        ),



        "status": emergency.status,



        "emergency_type": (

            emergency.emergency_type

        ),



        "severity": emergency.severity,



        "emergency": {

            "id": str(emergency.id),

            "emergency_description": (

                emergency.emergency_description

            ),

            "emergency_type": (

                emergency.emergency_type

            ),

            "type": emergency.emergency_type,

            "severity": emergency.severity,

            "status": emergency.status,



            "recommended_hospital_id": (

                str(emergency.recommended_hospital_id)

                if emergency.recommended_hospital_id

                else None

            ),



            "assigned_hospital_id": (

                str(emergency.assigned_hospital_id)

                if emergency.assigned_hospital_id

                else None

            ),



            "assigned_ambulance_id": (

                str(emergency.assigned_ambulance_id)

                if emergency.assigned_ambulance_id

                else None

            ),

        },



        "ai": ai,



        "timeline": timeline,



        "assigned_hospital_id": (

            str(emergency.assigned_hospital_id)

            if emergency.assigned_hospital_id

            else None

        ),



        "assigned_ambulance_id": (

            str(emergency.assigned_ambulance_id)

            if emergency.assigned_ambulance_id

            else None

        ),

    }





# ============================================================

# Reset Demo

# ============================================================



@router.post("/reset-demo")

def reset_demo(

    db: Session = Depends(get_db)

):



    try:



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



        db.commit()



        return {

            "success": True,

            "message": (

                "Demo emergency data reset successfully."

            ),

            "demo_mode": True,

        }



    except Exception as exc:



        db.rollback()



        raise HTTPException(

            status_code=500,

            detail=(

                "Could not reset demo data: "

                f"{str(exc)}"

            ),

        )