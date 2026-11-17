from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

from app.routers.auth import router as auth_router
from app.routers.emergency import router as emergency_router
from app.routers.hospital import router as hospital_router
from app.routers.ambulance import router as ambulance_router
from app.routers.contacts import router as contacts_router
from app.routers.admin import router as admin_router


app = FastAPI(
    title="MediRescue AI",
    description=(
        "AI-powered emergency hospital and "
        "ambulance coordination system"
    ),
    version="1.0.0",
)


# ============================================================
# CORS CONFIGURATION
# ============================================================


allowed_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=os.getenv("CORS_ORIGIN_REGEX", r"https://[a-zA-Z0-9-]+\\.vercel\\.app"),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)



@app.on_event("startup")
def create_database_tables():
    # Import model definitions before creating tables for a fresh hosted DB.
    from app import models  # noqa: F401
    from app.database import Base, engine

    Base.metadata.create_all(bind=engine)


# ============================================================
# ROUTERS
# ============================================================

app.include_router(auth_router)
app.include_router(emergency_router)
app.include_router(hospital_router)
app.include_router(ambulance_router)
app.include_router(contacts_router)

# Admin Dashboard APIs
app.include_router(admin_router)


# ============================================================
# ROOT ENDPOINT
# ============================================================

@app.get("/")
def root():
    return {
        "message": "MediRescue AI Backend is running",
        "status": "success",
        "demo_mode": True,
    }


# ============================================================
# HEALTH CHECK
# ============================================================

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "MediRescue AI Backend",
    }