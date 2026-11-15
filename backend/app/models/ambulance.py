import uuid

from sqlalchemy import (
    Column,
    String,
    Boolean,
    DateTime,
    ForeignKey,
    Float,
)

from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class Ambulance(Base):
    __tablename__ = "ambulances"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )

    hospital_id = Column(
        UUID(as_uuid=True),
        ForeignKey("hospitals.id", ondelete="SET NULL")
    )

    vehicle_number = Column(
        String(50),
        unique=True,
        nullable=False
    )

    ambulance_type = Column(
        String(50),
        default="BASIC"
    )

    driver_name = Column(String(150))

    driver_phone = Column(String(20))

    status = Column(
        String(30),
        nullable=False,
        default="AVAILABLE"
    )

    # ---------------------------------------------------------
    # DEMO GPS LOCATION
    # ---------------------------------------------------------
    latitude = Column(
        Float,
        nullable=True
    )

    longitude = Column(
        Float,
        nullable=True
    )

    is_demo = Column(
        Boolean,
        default=False
    )

    created_at = Column(
        DateTime(timezone=True)
    )

    updated_at = Column(
        DateTime(timezone=True)
    )