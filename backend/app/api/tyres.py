"""
Fleet Command AI - Tyre Assets Router
"""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.app.models.database import get_db
from backend.app.models.entities import Tyre, Bus, Inspection

router = APIRouter(prefix="/tyres", tags=["Tyre Assets"])

@router.get("")
def list_tyres(
    bus_id: Optional[str] = None,
    condition: Optional[str] = None,
    position: Optional[str] = None,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    query = db.query(Tyre)
    if bus_id:
        query = query.filter(Tyre.bus_id == bus_id)
    if condition:
        query = query.filter(Tyre.condition == condition)
    if position:
        query = query.filter(Tyre.position == position)
    return query.limit(limit).all()

@router.get("/{tyre_id}")
def get_tyre(tyre_id: str, db: Session = Depends(get_db)):
    t = db.query(Tyre).filter(Tyre.id == tyre_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tyre not found.")
    inspections = db.query(Inspection).filter(Inspection.tyre_id == tyre_id).order_by(Inspection.inspection_timestamp.desc()).limit(10).all()
    return {
        "id": t.id,
        "bus_id": t.bus_id,
        "position": t.position,
        "brand": t.brand,
        "model": t.model,
        "size": t.size,
        "condition": t.condition,
        "tread_depth_mm": t.tread_depth_mm,
        "health_class": t.health_class,
        "health_score": t.health_score,
        "burst_risk": t.burst_risk,
        "burst_probability": t.burst_probability,
        "remaining_life_km": t.remaining_life_km,
        "wear_rate": t.wear_rate,
        "maintenance_priority": t.maintenance_priority,
        "replacement_required": t.replacement_required,
        "installation_date": t.installation_date.isoformat() if t.installation_date else None,
        "last_inspected_at": t.last_inspected_at.isoformat() if t.last_inspected_at else None,
        "recent_inspections": inspections
    }
