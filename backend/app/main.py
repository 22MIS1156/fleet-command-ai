"""
Fleet Command AI - Main FastAPI Application
"""
import os
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.app.core.config import settings
from backend.app.models.database import engine, Base
from backend.app.models.seed_data import seed_database
from backend.app.api import (
    auth, inspection, prediction, routes, depots,
    inventory, replacements, transfers, buses, tyres,
    notifications, ml, ai, analytics, vehicle_intelligence
)

# Ensure database tables are created and initial data is seeded on launch
Base.metadata.create_all(bind=engine)
try:
    seed_database()
except Exception as _seed_err:
    print(f"Auto-seed notice: {_seed_err}")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Real-world bus tyre safety, tread depth measurement, predictive maintenance, route risk, and multi-depot tyre replacement management system."
)

# Configure CORS for frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount uploads directory for static image/video serving
uploads_path = settings.UPLOAD_DIR
os.makedirs(uploads_path, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_path)), name="uploads")

# Include all API Routers under /api
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(inspection.router, prefix=settings.API_V1_STR)
app.include_router(prediction.router, prefix=settings.API_V1_STR)
app.include_router(routes.router, prefix=settings.API_V1_STR)
app.include_router(depots.router, prefix=settings.API_V1_STR)
app.include_router(inventory.router, prefix=settings.API_V1_STR)
app.include_router(replacements.router, prefix=settings.API_V1_STR)
app.include_router(transfers.router, prefix=settings.API_V1_STR)
app.include_router(buses.router, prefix=settings.API_V1_STR)
app.include_router(tyres.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(ml.router, prefix=settings.API_V1_STR)
app.include_router(ai.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)
app.include_router(vehicle_intelligence.router, prefix=settings.API_V1_STR)

from fastapi.responses import FileResponse

@app.get("/health")
def health_check():
    return {"status": "HEALTHY", "models_loaded": True}

# Static Files for React Frontend
frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/assets", StaticFiles(directory=str(frontend_dist / "assets")), name="assets")

    @app.get("/{full_path:path}")
    def serve_frontend_spa(full_path: str):
        target = frontend_dist / full_path
        if full_path and target.exists() and target.is_file():
            return FileResponse(target)
        return FileResponse(frontend_dist / "index.html")
else:
    @app.get("/")
    def root():
        return {
            "system": settings.PROJECT_NAME,
            "version": settings.VERSION,
            "status": "OPERATIONAL"
        }
