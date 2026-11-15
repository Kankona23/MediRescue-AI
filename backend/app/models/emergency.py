import uuid

from sqlalchemy import (
    Column,
    String,
    Text,
    DateTime,
    ForeignKey
)

from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from geoalchemy2 import Geography

from app.database import Base


# ============================================================
# EMERGENCY REQUEST
# ============================================================

class EmergencyRequest(Base):

    __tablename__ = "emergency_requests"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )

    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey(
            "users.id",
            ondelete="CASCADE"
        ),
        nullable=False
    )

    emergency_description = Column(Text)

    emergency_type = Column(String(50))

    severity = Column(String(20))

    location = Column(
        Geography(
            geometry_type="POINT",
            srid=4326
        ),
        nullable=False
    )

    address = Column(Text)

    status = Column(
        String(40),
        nullable=False,
        default="CREATED"
    )

    ai_summary = Column(Text)

    ai_recommendation = Column(Text)

    recommended_hospital_id = Column(
        UUID(as_uuid=True),
        ForeignKey(
            "hospitals.id",
            ondelete="SET NULL"
        )
    )

    assigned_hospital_id = Column(
        UUID(as_uuid=True),
        ForeignKey(
            "hospitals.id",
            ondelete="SET NULL"
        )
    )

    assigned_ambulance_id = Column(
        UUID(as_uuid=True),
        ForeignKey(
            "ambulances.id",
            ondelete="SET NULL"
        )
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )


# ============================================================
# EMERGENCY TIMELINE
# ============================================================

class EmergencyTimeline(Base):

    __tablename__ = "emergency_timeline"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )

    emergency_request_id = Column(
        UUID(as_uuid=True),
        ForeignKey(
            "emergency_requests.id",
            ondelete="CASCADE"
        ),
        nullable=False
    )

    status = Column(
        String(50),
        nullable=False
    )

    message = Column(
        Text,
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )