from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://10.179.214.134:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)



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