"""
Fleet Command AI - Tabular Predictive Maintenance Router
"""
from typing import Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.models.database import get_db
from backend.app.services.tabular_predictor import tabular_service

router = APIRouter(prefix="/predict", tags=["Predictive Maintenance"])

class TelemetryPayload(BaseModel):
    bus_id: Optional[str] = "BUS_0001"
    tire_id: Optional[str] = "T_BUS_0001_FL"
    bus_type: Optional[str] = "Volvo AC"
    tire_position: Optional[str] = "FL"
    tire_brand: Optional[str] = "Apollo"
    bus_age_months: Optional[int] = 24
    tire_age_months: Optional[int] = 8
    total_distance_km: Optional[float] = 25000.0
    tread_depth_mm: Optional[float] = 9.5
    pressure_ratio: Optional[float] = 1.0
    tire_temperature: Optional[float] = 45.0
    temperature_ratio: Optional[float] = 1.0
    patch_count: Optional[int] = 0
    largest_patch_size_mm: Optional[float] = 0.0
    suspension_health: Optional[float] = 85.0
    alignment_error: Optional[float] = 0.2
    balancing_score: Optional[float] = 90.0
    passenger_load: Optional[float] = 40.0
    vehicle_speed: Optional[float] = 65.0
    avg_daily_distance: Optional[float] = 350.0
    harsh_braking_score: Optional[float] = 12.0
    aggressive_turning_score: Optional[float] = 10.0
    road_roughness_index: Optional[float] = 2.5
    road_type: Optional[str] = "National Highway"
    weather: Optional[str] = "Sunny"
    rainfall_mm: Optional[float] = 0.0
    ambient_temp: Optional[float] = 32.0
    vibration_level: Optional[float] = 1.2
    air_leakage_rate: Optional[float] = 0.05
    fuel_efficiency: Optional[float] = 4.5
    last_rotation_distance: Optional[float] = 12000.0
    days_since_rotation: Optional[int] = 45
    days_since_maintenance: Optional[int] = 15
    rotations_done: Optional[int] = 2
    avg_brakes_per_trip: Optional[int] = 45
    braking_intensity_score: Optional[float] = 15.0
    source: Optional[str] = "Chennai"
    destination: Optional[str] = "Coimbatore"
    pressure_stability_index: Optional[float] = 95.0
    heat_stress_score: Optional[float] = 25.0
    patch_severity_score: Optional[float] = 0.0
    suspension_impact_score: Optional[float] = 15.0
    driver_stress_index: Optional[float] = 20.0
    road_severity_index: Optional[float] = 25.0
    tire_fatigue_index: Optional[float] = 28.0
    load_stress_ratio: Optional[float] = 1.0
    speed_stress_index: Optional[float] = 30.0
    braking_stress_index: Optional[float] = 22.0
    rotation_required: Optional[int] = 0
    safe_passenger_capacity: Optional[int] = 55
    trip_distance_km: Optional[float] = 350.0
    trip_duration_hours: Optional[float] = 6.5

@router.post("/tyre-health")
def predict_health(payload: TelemetryPayload):
    all_res = tabular_service.predict_all(payload.model_dump())
    return {
        "bus_id": payload.bus_id,
        "tire_id": payload.tire_id,
        "health_class": all_res["health_class"],
        "health_score": all_res["health_score"],
        "wear_rate": all_res["wear_rate_mm_per_1000km"],
        "risk_level": all_res["risk_level"]
    }

@router.post("/burst-risk")
def predict_burst(payload: TelemetryPayload):
    all_res = tabular_service.predict_all(payload.model_dump())
    return {
        "bus_id": payload.bus_id,
        "tire_id": payload.tire_id,
        "burst_risk": all_res["burst_risk"],
        "burst_probability": all_res["burst_probability"],
        "risk_level": all_res["risk_level"],
        "root_cause": all_res["root_cause"]
    }

@router.post("/remaining-life")
def predict_rul(payload: TelemetryPayload):
    all_res = tabular_service.predict_all(payload.model_dump())
    return {
        "bus_id": payload.bus_id,
        "tire_id": payload.tire_id,
        "remaining_useful_life_km": all_res["remaining_useful_life_km"],
        "wear_rate_mm_per_1000km": all_res["wear_rate_mm_per_1000km"],
        "maintenance_priority": all_res["maintenance_priority"]
    }

@router.post("/all")
def predict_all_metrics(payload: TelemetryPayload):
    return tabular_service.predict_all(payload.model_dump())
