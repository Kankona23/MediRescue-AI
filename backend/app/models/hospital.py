import uuid

from sqlalchemy import (
    Column,
    String,
    Text,
    Boolean,
    Integer,
    Numeric,
    DateTime
)

from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    name = Column(String(200), nullable=False)

    hospital_type = Column(String(20), nullable=False)

    phone = Column(String(20))
    email = Column(String(255))
    address = Column(Text)

    emergency_available = Column(Boolean, default=False)
    trauma_available = Column(Boolean, default=False)
    cardiology_available = Column(Boolean, default=False)
    neurology_available = Column(Boolean, default=False)
    pediatrics_available = Column(Boolean, default=False)
    maternity_available = Column(Boolean, default=False)
    icu_available = Column(Boolean, default=False)
    ambulance_available = Column(Boolean, default=False)

    rating = Column(Numeric(2, 1), default=0.0)
    review_count = Column(Integer, default=0)

    is_verified = Column(Boolean, default=False)
    is_demo = Column(Boolean, default=False)

    last_verified = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True))
    updated_at = Column(DateTime(timezone=True))