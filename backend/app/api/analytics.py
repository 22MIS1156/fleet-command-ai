"""
Fleet Command AI - Historical Analytics & Risk Router
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.app.models.database import get_db
from backend.app.services.analytics_service import analytics_service

router = APIRouter(prefix="/analytics", tags=["Historical Analytics & Road Risk"])

@router.get("/historical-risk")
def get_historical_risk(db: Session = Depends(get_db)):
    """
    Returns empirical fleet wear rates by brand, bus category,
    failure root causes, and depot maintenance performance.
    """
    return analytics_service.get_fleet_historical_analytics(db)
