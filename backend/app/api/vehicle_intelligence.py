"""
Fleet Command AI - Vehicle Intelligence, Behaviour Pattern & Automated Depot Requisitions API
"""
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.models.database import get_db
from backend.app.models.entities import Bus, Tyre, Depot
from backend.app.services.automated_depot_service import automated_depot_service
from backend.app.services.vehicle_pattern_service import vehicle_pattern_service

router = APIRouter(tags=["Vehicle Intelligence & Automated Depot Requisitions"])

# ----------------------------------------------------
# Pydantic Request Schemas
# ----------------------------------------------------

class AutoEvaluatePayload(BaseModel):
    bus_id: str
    tyre_id: Optional[str] = None
    journey_source: Optional[str] = "Chennai"
    journey_destination: Optional[str] = "Coimbatore"
    journey_distance_km: Optional[float] = 500.0
    auto_create_request: bool = False

class AutoCreateRequestPayload(BaseModel):
    bus_id: str
    tyre_id: str
    requested_by: Optional[str] = "Automated Safety Engine"
    journey_source: Optional[str] = "Chennai"
    journey_destination: Optional[str] = "Coimbatore"
    journey_distance_km: Optional[float] = 500.0

class MetaPatternAnalyzePayload(BaseModel):
    bus_id: str

# ----------------------------------------------------
# 1. Automated Depot Discovery & Requisitions
# ----------------------------------------------------

@router.post("/maintenance/auto-evaluate")
def auto_evaluate_tyre_maintenance(
    payload: AutoEvaluatePayload,
    db: Session = Depends(get_db)
):
    """
    Evaluates bus tyres against composite safety triggers:
    tread depth < 3.0mm, burst risk > 40%, health degradation, CV defect classification,
    insufficient RUL for journey, and urgent priority.
    Returns nearby compatible depots and optionally auto-creates a replacement request.
    """
    bus = db.query(Bus).filter(Bus.id == payload.bus_id).first()
    if not bus:
        raise HTTPException(status_code=404, detail=f"Bus {payload.bus_id} not found.")

    if payload.tyre_id:
        tyres_to_eval = db.query(Tyre).filter(
            Tyre.bus_id == payload.bus_id,
            Tyre.id == payload.tyre_id
        ).all()
    else:
        tyres_to_eval = db.query(Tyre).filter(Tyre.bus_id == payload.bus_id).all()

    if not tyres_to_eval:
        raise HTTPException(status_code=404, detail="No matching tyres found on this bus.")

    evaluations = []
    created_requests = []

    for t in tyres_to_eval:
        trigger_eval = automated_depot_service.evaluate_tyre_triggers(
            db=db,
            tyre=t,
            bus=bus,
            journey_distance_km=payload.journey_distance_km
        )

        depot_disco = None
        if trigger_eval["is_replacement_required"]:
            depot_disco = automated_depot_service.discover_nearby_compatible_depots(
                db=db,
                current_depot_id=bus.current_depot_id,
                required_tyre_size=t.size or "295/80 R22.5"
            )

            if payload.auto_create_request:
                creation_res = automated_depot_service.auto_evaluate_and_create_request(
                    db=db,
                    bus_id=bus.id,
                    tyre_id=t.id,
                    journey_source=payload.journey_source,
                    journey_destination=payload.journey_destination,
                    journey_distance_km=payload.journey_distance_km
                )
                created_requests.append(creation_res)

        evaluations.append({
            "tyre_id": t.id,
            "position": t.position,
            "size": t.size,
            "trigger_evaluation": trigger_eval,
            "compatible_depots": depot_disco
        })

    return {
        "bus_id": bus.id,
        "current_depot_id": bus.current_depot_id,
        "readiness_status": bus.readiness_status,
        "tyres_evaluated": len(evaluations),
        "results": evaluations,
        "auto_created_requests": created_requests
    }

@router.get("/depots/nearby-compatible")
def get_nearby_compatible_depots(
    tyre_size: str = Query("295/80 R22.5", description="Tyre size specification"),
    bus_id: Optional[str] = Query(None, description="Bus ID to retrieve current depot location"),
    current_depot_id: Optional[str] = Query(None, description="Source depot ID"),
    tyre_type: Optional[str] = Query(None, description="Tyre type, e.g. Radial"),
    wheel_position: Optional[str] = Query(None, description="FL, FR, RL, RR"),
    db: Session = Depends(get_db)
):
    """
    Searches all state depots, calculates distances and transfer times,
    and returns ranked depots possessing mechanically compatible tyre stock.
    """
    source_depot = current_depot_id
    if not source_depot and bus_id:
        b = db.query(Bus).filter(Bus.id == bus_id).first()
        if b:
            source_depot = b.current_depot_id

    result = automated_depot_service.discover_nearby_compatible_depots(
        db=db,
        current_depot_id=source_depot,
        required_tyre_size=tyre_size,
        required_tyre_type=tyre_type,
        wheel_position=wheel_position
    )
    return result

@router.post("/depot-requests/auto-create")
def auto_create_depot_request(
    payload: AutoCreateRequestPayload,
    db: Session = Depends(get_db)
):
    """
    Automated Replacement Requisition Creator with Duplicate Request Prevention:
    Checks if active request exists for this bus/tyre. If not, auto-discovers nearest
    compatible depot and creates replacement requisition with pre-departure hold.
    """
    try:
        res = automated_depot_service.auto_evaluate_and_create_request(
            db=db,
            bus_id=payload.bus_id,
            tyre_id=payload.tyre_id,
            requested_by=payload.requested_by,
            journey_source=payload.journey_source,
            journey_destination=payload.journey_destination,
            journey_distance_km=payload.journey_distance_km
        )
        return res
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

# ----------------------------------------------------
# 2. Vehicle Behaviour & Meta-Pattern Intelligence
# ----------------------------------------------------

@router.get("/vehicles/{bus_id}/behaviour-patterns")
def get_vehicle_behaviour_patterns(
    bus_id: str,
    db: Session = Depends(get_db)
):
    """
    Classifies vehicle behaviour pattern (Highway Cruiser, City Stop-and-Go,
    Severe Rough Road, High Thermal Stress, Accelerated Wear) and provides 30-day stats.
    """
    bus = db.query(Bus).filter(Bus.id == bus_id).first()
    if not bus:
        raise HTTPException(status_code=404, detail=f"Bus {bus_id} not found.")

    return vehicle_pattern_service.classify_operating_pattern(db, bus_id)

@router.get("/vehicles/{bus_id}/daily-analytics")
def get_vehicle_daily_analytics(
    bus_id: str,
    days: int = Query(30, ge=7, le=90),
    db: Session = Depends(get_db)
):
    """
    Returns time-series daily operational telemetry:
    distance, speed, harsh braking, aggressive turning, roughness, temperature, pressure, wear.
    """
    bus = db.query(Bus).filter(Bus.id == bus_id).first()
    if not bus:
        raise HTTPException(status_code=404, detail=f"Bus {bus_id} not found.")

    return vehicle_pattern_service.get_daily_analytics(db, bus_id, days)

@router.post("/meta-pattern/analyze")
def analyze_bus_meta_pattern(
    payload: MetaPatternAnalyzePayload,
    db: Session = Depends(get_db)
):
    """
    Performs multi-factor correlation and anomaly detection against fleet baselines:
    Correlates (Harsh Braking + Rough Road), (High Temp + Heavy Load), etc.
    """
    bus = db.query(Bus).filter(Bus.id == payload.bus_id).first()
    if not bus:
        raise HTTPException(status_code=404, detail=f"Bus {payload.bus_id} not found.")

    return vehicle_pattern_service.analyze_meta_patterns(db, payload.bus_id)

@router.get("/meta-pattern/fleet-summary")
def get_fleet_meta_pattern_summary(
    db: Session = Depends(get_db)
):
    """
    Returns fleet-wide intelligence:
    Pattern distribution, high-risk vehicles, and maintenance action urgency breakdown.
    """
    return vehicle_pattern_service.get_fleet_meta_pattern_summary(db)

@router.get("/maintenance/forecasts")
def get_maintenance_forecasts(
    bus_id: Optional[str] = Query(None, description="Specific Bus ID or fleet-wide"),
    db: Session = Depends(get_db)
):
    """
    Calculates Days to 3.0mm critical tread based on daily distance and wear rate.
    Categorizes into IMMEDIATE ACTION, BEFORE NEXT JOURNEY, WITHIN 24 HOURS, WITHIN 7 DAYS, etc.
    """
    if bus_id:
        return vehicle_pattern_service.forecast_maintenance_for_bus(db, bus_id)

    # Fleet-wide forecasts
    all_buses = db.query(Bus).all()
    fleet_forecasts = {}
    for b in all_buses[:10]: # Top 10 for performance
        fleet_forecasts[b.id] = vehicle_pattern_service.forecast_maintenance_for_bus(db, b.id)
    return fleet_forecasts
