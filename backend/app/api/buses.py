"""
Fleet Command AI - Bus Fleet Management Router
"""
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.app.models.database import get_db
from backend.app.models.entities import Bus, Tyre

router = APIRouter(prefix="/buses", tags=["Bus Fleet Management"])

@router.get("")
def list_buses(
    depot_id: Optional[str] = None,
    readiness_status: Optional[str] = None,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    query = db.query(Bus)
    if depot_id:
        query = query.filter(Bus.current_depot_id == depot_id)
    if readiness_status:
        query = query.filter(Bus.readiness_status == readiness_status)
    buses = query.limit(limit).all()
    
    res = []
    for b in buses:
        res.append({
            "id": b.id,
            "bus_type": b.bus_type,
            "bus_age_months": b.bus_age_months,
            "total_distance_km": b.total_distance_km,
            "current_depot_id": b.current_depot_id,
            "readiness_status": b.readiness_status,
            "safety_hold_reason": b.safety_hold_reason,
            "tyres_count": len(b.tyres),
            "critical_tyres_count": sum(1 for t in b.tyres if t.condition == "DEFECTIVE" or t.tread_depth_mm <= 3.0)
        })
    return res

@router.get("/{bus_id}")
def get_bus_details(bus_id: str, db: Session = Depends(get_db)):
    bus = db.query(Bus).filter(Bus.id == bus_id).first()
    if not bus:
        raise HTTPException(status_code=404, detail=f"Bus {bus_id} not found.")

    tyres = [
        {
            "id": t.id,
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
            "replacement_required": t.replacement_required,
            "last_inspected_at": t.last_inspected_at.isoformat() if t.last_inspected_at else None
        }
        for t in bus.tyres
    ]

    return {
        "id": bus.id,
        "bus_type": bus.bus_type,
        "bus_age_months": bus.bus_age_months,
        "total_distance_km": bus.total_distance_km,
        "current_depot_id": bus.current_depot_id,
        "readiness_status": bus.readiness_status,
        "safety_hold_reason": bus.safety_hold_reason,
        "tyres": tyres
    }
