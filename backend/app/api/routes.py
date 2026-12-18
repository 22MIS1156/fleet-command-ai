"""
Fleet Command AI - Routing & Journey Assessment Router
"""
from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.models.database import get_db
from backend.app.models.entities import Bus, Tyre, RoadHazard, RoadIncident, Depot, DepotInventory
from backend.app.services.route_service import route_service
from backend.app.services.journey_engine import journey_engine
from backend.app.services.hazard_service import hazard_service

router = APIRouter(prefix="/routes", tags=["Routes & Journey Feasibility"])

class RouteRequest(BaseModel):
    source: str
    destination: str

class JourneyAssessmentRequest(BaseModel):
    bus_id: str
    source: str
    destination: str
    passenger_load: int = 40
    weather: str = "Sunny"
    ambient_temp_c: float = 34.0
    road_type: str = "National Highway"
    road_roughness_index: float = 2.4
    safety_reserve_km: Optional[float] = 150.0

@router.get("/geocode")
def geocode_location(q: str = Query(..., description="Place or city name")):
    return route_service.geocode(q)

@router.post("/calculate")
def calculate_route(payload: RouteRequest):
    return route_service.calculate_route(payload.source, payload.destination)

@router.post("/journey/assess")
def assess_bus_journey(payload: JourneyAssessmentRequest, db: Session = Depends(get_db)):
    # Fetch real tyres of the selected bus from DB
    bus = db.query(Bus).filter(Bus.id == payload.bus_id).first()
    if not bus:
        raise HTTPException(status_code=404, detail=f"Bus {payload.bus_id} not found in fleet.")

    tyres_db = db.query(Tyre).filter(Tyre.bus_id == payload.bus_id).all()
    tyres_data = [
        {
            "id": t.id,
            "position": t.position,
            "condition": t.condition,
            "classification": t.condition,
            "tread_depth_mm": t.tread_depth_mm,
            "remaining_useful_life_km": t.remaining_life_km,
            "burst_risk": t.burst_risk,
            "burst_probability": t.burst_probability
        }
        for t in tyres_db
    ]

    assessment = journey_engine.assess_journey(
        bus_id=payload.bus_id,
        source=payload.source,
        destination=payload.destination,
        tyres_data=tyres_data,
        passenger_load=payload.passenger_load,
        weather=payload.weather,
        ambient_temp_c=payload.ambient_temp_c,
        road_type=payload.road_type,
        road_roughness_index=payload.road_roughness_index,
        safety_reserve_km=payload.safety_reserve_km
    )

    # Sync bus readiness status with database
    bus.readiness_status = assessment["readiness_status"]
    if assessment["dispatch_blocked"]:
        bus.safety_hold_reason = assessment["recommendation"]
    else:
        bus.safety_hold_reason = None
    db.commit()

    # Enrich journey assessment with active route hazards
    route_data = route_service.calculate_route(payload.source, payload.destination)
    hazard_analysis = hazard_service.assess_route_hazards(db, route_data.get("polyline", []))
    assessment["hazard_analysis"] = hazard_analysis

    return assessment

# ==========================================
# GEOSPATIAL HAZARD MAP & INCIDENTS
# ==========================================

class IncidentReportRequest(BaseModel):
    bus_id: str
    tyre_id: str
    tyre_position: str
    latitude: float
    longitude: float
    incident_type: str = "TYRE_PUNCTURE_OR_DAMAGE"
    description: str = "Tyre failed during transit"

@router.get("/hazards")
def get_road_hazards(db: Session = Depends(get_db)):
    """Returns all active road hazards, accident blackspots, and construction zones."""
    return hazard_service.get_all_hazards(db)

@router.post("/calculate-with-hazards")
def calculate_route_with_hazards(payload: RouteRequest, db: Session = Depends(get_db)):
    """
    Calculates OSRM route and evaluates intersecting hazards, road stress factors,
    and composite risk score.
    """
    route_data = route_service.calculate_route(payload.source, payload.destination)
    hazard_analysis = hazard_service.assess_route_hazards(db, route_data.get("polyline", []))
    
    return {
        **route_data,
        "hazard_analysis": hazard_analysis
    }

@router.post("/incidents/report")
def report_road_incident(payload: IncidentReportRequest, db: Session = Depends(get_db)):
    """
    Logs an emergency road incident, places the bus on safety hold,
    discovers nearest depot with compatible tyre stock, and provides pullover guidance.
    """
    return hazard_service.report_incident(
        db=db,
        bus_id=payload.bus_id,
        tyre_id=payload.tyre_id,
        tyre_position=payload.tyre_position,
        lat=payload.latitude,
        lng=payload.longitude,
        incident_type=payload.incident_type,
        description=payload.description
    )

# ------------------------------------------------------------------------------
# PART 2 & PART 3: MULTI-TRIP & FESTIVAL TYRE RECOMMENDATION ENDPOINTS
# ------------------------------------------------------------------------------

class MultiTripDistanceRequest(BaseModel):
    source: str = "Chennai"
    destination: str = "Madurai"
    round_trips: int = 1
    one_way_trips: int = 0
    operating_days: int = 1
    additional_km: float = 0.0

class MultiTripRecommendRequest(BaseModel):
    bus_id: str
    source: str = "Chennai"
    destination: str = "Madurai"
    round_trips: int = 3
    one_way_trips: int = 0
    operating_days: int = 3
    additional_km: float = 0.0
    safety_reserve_km: float = 300.0
    tyre_config: str = "6-tyre" # "4-tyre" or "6-tyre"

class FestivalPlanRequest(BaseModel):
    festival_name: str = "Pongal Festival Special Operations"
    start_date: str = "2026-01-14"
    end_date: str = "2026-01-18"
    bus_schedules: Optional[List[Dict[str, Any]]] = None

@router.post("/multi-trip/calculate")
def calculate_multi_trip_distance(payload: MultiTripDistanceRequest):
    """
    Calculates total multi-trip operational distance and travel durations.
    """
    return journey_engine.calculate_multi_trip_distance(
        source=payload.source,
        destination=payload.destination,
        round_trips=payload.round_trips,
        one_way_trips=payload.one_way_trips,
        operating_days=payload.operating_days,
        additional_km=payload.additional_km
    )

@router.post("/multi-trip/recommend")
def recommend_tyres_for_journey(payload: MultiTripRecommendRequest, db: Session = Depends(get_db)):
    """
    Part 2: Intelligent journey planning and tyre allocation engine.
    Queries actual available tyres from depot database, compares individual tyre RUL
    against total planned distance + safety reserve, matches dual wheels, and recommends allocations.
    """
    result = journey_engine.recommend_tyres_for_multi_trip(
        db=db,
        bus_id=payload.bus_id,
        source=payload.source,
        destination=payload.destination,
        round_trips=payload.round_trips,
        one_way_trips=payload.one_way_trips,
        operating_days=payload.operating_days,
        additional_km=payload.additional_km,
        safety_reserve_km=payload.safety_reserve_km,
        tyre_config=payload.tyre_config
    )

    # Sync bus readiness status with database
    bus = db.query(Bus).filter(Bus.id == payload.bus_id).first()
    if bus:
        if not result["is_authorized_ready"]:
            bus.readiness_status = "NOT READY FOR AUTHORIZED DISPATCH"
            bus.safety_hold_reason = result["summary_recommendation"]
        db.commit()

    return result

@router.post("/festival/plan")
def plan_festival_fleet_operations(payload: FestivalPlanRequest, db: Session = Depends(get_db)):
    """
    Part 3: Festival Period Repeated Journey Multi-Bus Planning & Fleet Readiness Dashboard.
    Evaluates individual multi-trip schedules for each bus, aggregates fleet tyre demand,
    and identifies local depot stock vs nearby depot transfer solutions.
    """
    return journey_engine.plan_festival_fleet(
        db=db,
        festival_name=payload.festival_name,
        start_date=payload.start_date,
        end_date=payload.end_date,
        bus_schedules=payload.bus_schedules
    )

@router.get("/depot-stock/{depot_id}")
def get_depot_available_stock(depot_id: str, db: Session = Depends(get_db)):
    """
    Retrieves real available tyres and stock from DB for the specified depot.
    """
    depot = db.query(Depot).filter(Depot.id == depot_id).first()
    if not depot:
        raise HTTPException(status_code=404, detail=f"Depot {depot_id} not found.")

    stock = db.query(DepotInventory).filter(
        DepotInventory.depot_id == depot_id
    ).all()

    return {
        "depot_id": depot.id,
        "depot_name": depot.name,
        "storage_capacity": depot.storage_capacity,
        "total_available_units": sum(s.available_quantity for s in stock),
        "inventory": [
            {
                "brand": s.tyre_brand,
                "model": s.tyre_model,
                "size": s.tyre_size,
                "type": s.tyre_type,
                "available_quantity": s.available_quantity,
                "total_quantity": s.total_quantity,
                "reserved_quantity": s.reserved_quantity,
                "condition": s.condition
            }
            for s in stock
        ]
    }


