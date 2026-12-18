"""
Fleet Command AI - Core Domain Models & Database Schema
"""
from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, JSON, Enum
)
from sqlalchemy.orm import relationship
from backend.app.models.database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(120), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(120), nullable=False)
    role = Column(String(50), default="Fleet Manager") # Admin, Fleet Manager, Depot Manager, Inspector, Technician
    depot_id = Column(String(50), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class Depot(Base):
    __tablename__ = "depots"
    
    id = Column(String(50), primary_key=True, index=True) # e.g. "DEPOT_CHENNAI"
    name = Column(String(120), nullable=False)
    address = Column(String(255), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    contact_number = Column(String(50), nullable=False)
    manager_name = Column(String(100), nullable=False)
    operating_status = Column(String(50), default="ACTIVE") # ACTIVE, MAINTENANCE, INACTIVE
    storage_capacity = Column(Integer, default=500)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    inventories = relationship("DepotInventory", back_populates="depot", cascade="all, delete-orphan")
    buses = relationship("Bus", back_populates="current_depot")

class Bus(Base):
    __tablename__ = "buses"
    
    id = Column(String(50), primary_key=True, index=True) # e.g. "BUS_0001"
    bus_type = Column(String(50), nullable=False) # "Volvo AC", "City Bus", "Express Deluxe"
    bus_age_months = Column(Integer, default=24)
    total_distance_km = Column(Float, default=0.0)
    avg_daily_distance = Column(Float, default=350.0)
    current_depot_id = Column(String(50), ForeignKey("depots.id"), nullable=True)
    
    # Readiness and dispatch safety hold
    readiness_status = Column(String(50), default="READY FOR AUTHORIZED DISPATCH") 
    # READY FOR AUTHORIZED DISPATCH, READY AFTER INSPECTION, REPLACEMENT REQUIRED, NOT READY (SAFETY HOLD)
    safety_hold_reason = Column(Text, nullable=True)
    last_inspection_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    current_depot = relationship("Depot", back_populates="buses")
    tyres = relationship("Tyre", back_populates="bus", cascade="all, delete-orphan")
    inspections = relationship("Inspection", back_populates="bus")

class Tyre(Base):
    __tablename__ = "tyres"
    
    id = Column(String(50), primary_key=True, index=True) # e.g. "T_BUS_0001_FL"
    bus_id = Column(String(50), ForeignKey("buses.id"), nullable=True)
    position = Column(String(10), nullable=False) # FL, FR, RL, RR, RLL, RRR
    brand = Column(String(50), default="Apollo")
    model = Column(String(50), default="EnduRace RA")
    size = Column(String(30), default="295/80 R22.5")
    condition = Column(String(30), default="GOOD") # GOOD, DEFECTIVE, NEEDS_MANUAL_INSPECTION
    
    # Measurements & telemetry
    tread_depth_mm = Column(Float, default=12.0)
    pressure_ratio = Column(Float, default=1.0)
    temperature_c = Column(Float, default=45.0)
    total_distance_km = Column(Float, default=15000.0)
    
    # ML predicted metrics
    health_class = Column(String(30), default="Good") # Excellent, Good, Fair, Poor, Critical
    health_score = Column(Float, default=88.0)
    burst_risk = Column(Integer, default=0)
    burst_probability = Column(Float, default=0.08)
    remaining_life_km = Column(Float, default=35000.0)
    wear_rate = Column(Float, default=0.18) # mm / 1,000 km
    maintenance_priority = Column(String(30), default="Low") # Low, Medium, High, Urgent
    
    replacement_required = Column(Boolean, default=False)
    installation_date = Column(DateTime, default=datetime.utcnow)
    last_inspected_at = Column(DateTime, nullable=True)
    
    bus = relationship("Bus", back_populates="tyres")
    inspections = relationship("Inspection", back_populates="tyre")

class Inspection(Base):
    __tablename__ = "inspections"
    
    id = Column(String(50), primary_key=True, index=True) # e.g. "INSP_20261104_001"
    bus_id = Column(String(50), ForeignKey("buses.id"), nullable=False)
    tyre_id = Column(String(50), ForeignKey("tyres.id"), nullable=False)
    tyre_position = Column(String(10), nullable=False)
    inspection_type = Column(String(30), default="IMAGE") # IMAGE, CAMERA, VIDEO, MANUAL_GAUGE
    
    # Uploaded image and generated artifacts
    image_path = Column(String(255), nullable=True)
    heatmap_path = Column(String(255), nullable=True) # Grad-CAM attention map
    annotated_image_path = Column(String(255), nullable=True)
    
    # CV Classification Outputs
    classification = Column(String(30), nullable=False) # GOOD, DEFECTIVE, NEEDS MANUAL INSPECTION
    good_probability = Column(Float, default=0.0)
    defective_probability = Column(Float, default=0.0)
    confidence = Column(Float, default=0.0)
    model_version = Column(String(30), default="1.0.0")
    status_label = Column(String(50), default="VERIFIED") # SAFE, REQUIRES INSPECTION, CRITICAL REPLACEMENT
    
    # Tread Depth Analysis
    tread_condition = Column(String(50), default="UNABLE TO MEASURE") # GOOD, MODERATE WEAR, HIGH WEAR, CRITICAL WEAR, UNABLE TO MEASURE
    measured_tread_depth_mm = Column(Float, nullable=True)
    measurement_method = Column(String(80), default="Uncalibrated Image Only") 
    # Reference Marker (Calibrated), Calibration Card, Physical Depth Gauge, Uncalibrated Image Only
    calibration_status = Column(String(30), default="UNCALIBRATED") # CALIBRATED, UNCALIBRATED, MANUAL_GAUGE
    calibration_reference_mm = Column(Float, nullable=True)
    measurement_confidence = Column(Float, default=0.0)
    
    # Wear diagnostics
    inner_tread_depth_mm = Column(Float, nullable=True)
    centre_tread_depth_mm = Column(Float, nullable=True)
    outer_tread_depth_mm = Column(Float, nullable=True)
    inner_outer_asymmetry_mm = Column(Float, nullable=True)
    uneven_wear_index = Column(Float, nullable=True)
    estimated_wear_rate = Column(Float, nullable=True) # mm / 1,000 km
    recommended_action = Column(String(120), nullable=True)
    
    # Video inspection aggregation (if type is VIDEO)
    video_path = Column(String(255), nullable=True)
    frames_extracted = Column(Integer, default=0)
    defective_frames_count = Column(Integer, default=0)
    good_frames_count = Column(Integer, default=0)
    uncertain_frames_count = Column(Integer, default=0)
    
    inspector_name = Column(String(100), default="AI Vision Inspector")
    inspection_timestamp = Column(DateTime, default=datetime.utcnow)
    notes = Column(Text, nullable=True)
    
    bus = relationship("Bus", back_populates="inspections")
    tyre = relationship("Tyre", back_populates="inspections")

class DepotInventory(Base):
    __tablename__ = "depot_inventories"
    
    id = Column(String(50), primary_key=True, index=True) # e.g. "INV_CH_001"
    depot_id = Column(String(50), ForeignKey("depots.id"), nullable=False)
    tyre_brand = Column(String(50), default="Apollo")
    tyre_model = Column(String(50), default="EnduRace RA")
    tyre_size = Column(String(30), default="295/80 R22.5")
    tyre_type = Column(String(30), default="Tubeless Radial")
    bus_compatibility = Column(String(100), default="Volvo AC, City Bus, Express Deluxe")
    position_compatibility = Column(String(100), default="All Positions (Steer & Drive)")
    condition = Column(String(30), default="NEW") # NEW, RETREADED, GOOD_USED
    status = Column(String(30), default="IN_STOCK") # IN_STOCK, LOW_STOCK, OUT_OF_STOCK
    
    total_quantity = Column(Integer, default=10)
    reserved_quantity = Column(Integer, default=0)
    available_quantity = Column(Integer, default=10)
    min_stock_level = Column(Integer, default=3)
    purchase_date = Column(DateTime, default=datetime.utcnow)
    warranty_months = Column(Integer, default=36)
    
    depot = relationship("Depot", back_populates="inventories")

class ReplacementRequest(Base):
    __tablename__ = "replacement_requests"
    
    id = Column(String(50), primary_key=True, index=True) # e.g. "REQ_20261104_001"
    source_depot_id = Column(String(50), ForeignKey("depots.id"), nullable=False) # Current bus depot
    supplying_depot_id = Column(String(50), ForeignKey("depots.id"), nullable=True) # Depot providing stock
    bus_id = Column(String(50), ForeignKey("buses.id"), nullable=False)
    tyre_id_to_replace = Column(String(50), nullable=False)
    tyre_position = Column(String(10), nullable=False)
    
    required_specs = Column(String(100), default="295/80 R22.5 Radial")
    required_quantity = Column(Integer, default=1)
    allocated_quantity = Column(Integer, default=0)
    reason = Column(Text, nullable=False)
    risk_level = Column(String(30), default="CRITICAL") # LOW, MODERATE, HIGH, CRITICAL
    priority = Column(String(30), default="EMERGENCY") # NORMAL, HIGH, EMERGENCY (Pre-Departure)
    
    journey_source = Column(String(100), nullable=True)
    journey_destination = Column(String(100), nullable=True)
    journey_distance_km = Column(Float, nullable=True)
    departure_datetime = Column(DateTime, nullable=True)
    
    # State transitions:
    # CREATED -> PENDING_APPROVAL -> APPROVED -> RESERVED -> READY_FOR_TRANSFER -> 
    # IN_TRANSIT -> RECEIVED -> ALLOCATED_TO_BUS -> INSTALLED -> COMPLETED (or REJECTED / CANCELLED)
    status = Column(String(50), default="CREATED")
    
    # Automated replacement fields & tracking
    trigger_conditions = Column(JSON, nullable=True)
    recommended_depot_distance_km = Column(Float, nullable=True)
    estimated_transfer_hours = Column(Float, nullable=True)
    technician_name = Column(String(100), nullable=True)
    installed_tyre_serial = Column(String(100), nullable=True)

    requested_by = Column(String(100), default="Fleet Safety Engine")
    approved_by = Column(String(100), nullable=True)
    rejection_reason = Column(Text, nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    transfers = relationship("Transfer", back_populates="request", cascade="all, delete-orphan")

class Transfer(Base):
    __tablename__ = "transfers"
    
    id = Column(String(50), primary_key=True, index=True) # e.g. "TRF_20261104_001"
    request_id = Column(String(50), ForeignKey("replacement_requests.id"), nullable=False)
    source_depot_id = Column(String(50), ForeignKey("depots.id"), nullable=False)
    destination_depot_id = Column(String(50), ForeignKey("depots.id"), nullable=False)
    inventory_id = Column(String(50), ForeignKey("depot_inventories.id"), nullable=False)
    quantity = Column(Integer, default=1)
    
    tracking_number = Column(String(100), unique=True, nullable=False)
    carrier_info = Column(String(100), default="Inter-Depot Express Logistics")
    estimated_arrival = Column(DateTime, nullable=True)
    
    # CREATED -> DISPATCHED -> IN_TRANSIT -> RECEIVED -> INSTALLED_ON_BUS
    status = Column(String(50), default="CREATED")
    dispatched_at = Column(DateTime, nullable=True)
    received_at = Column(DateTime, nullable=True)
    installed_at = Column(DateTime, nullable=True)
    technician_name = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    request = relationship("ReplacementRequest", back_populates="transfers")

class Notification(Base):
    __tablename__ = "notifications"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    title = Column(String(150), nullable=False)
    message = Column(Text, nullable=False)
    category = Column(String(50), default="SAFETY_ALERT") 
    # SAFETY_ALERT, STOCK_SHORTAGE, REPLACEMENT_REQUEST, TRANSFER_UPDATE, SYSTEM
    priority = Column(String(30), default="HIGH") # LOW, MEDIUM, HIGH, CRITICAL
    is_read = Column(Boolean, default=False)
    related_entity_type = Column(String(50), nullable=True) # BUS, TYRE, REPLACEMENT_REQUEST, TRANSFER
    related_entity_id = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class AuditLog(Base):
    __tablename__ = "audit_logs"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    action = Column(String(100), nullable=False)
    performed_by = Column(String(100), nullable=False)
    entity_type = Column(String(50), nullable=False)
    entity_id = Column(String(50), nullable=False)
    details = Column(JSON, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)

# ==========================================
# GEMINI AI CONVERSATIONS & EXPLANATIONS
# ==========================================

class AIConversation(Base):
    __tablename__ = "ai_conversations"

    id = Column(String(50), primary_key=True, index=True) # e.g. "CONV_20261109_001"
    user_id = Column(String(50), nullable=True)
    bus_id = Column(String(50), nullable=True, index=True)
    tyre_id = Column(String(50), nullable=True, index=True)
    inspection_id = Column(String(50), nullable=True, index=True)
    title = Column(String(200), default="Tyre Safety Consultation")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    messages = relationship("AIMessage", back_populates="conversation", cascade="all, delete-orphan", order_by="AIMessage.timestamp")

class AIMessage(Base):
    __tablename__ = "ai_messages"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    conversation_id = Column(String(50), ForeignKey("ai_conversations.id"), nullable=False, index=True)
    sender = Column(String(20), nullable=False) # "user", "assistant", "system"
    message_text = Column(Text, nullable=False)
    context_snapshot = Column(JSON, nullable=True) # Snapshot of tyre metrics, CV class, tread at time of message
    timestamp = Column(DateTime, default=datetime.utcnow)

    conversation = relationship("AIConversation", back_populates="messages")

class AIInspectionExplanation(Base):
    __tablename__ = "ai_inspection_explanations"

    id = Column(String(50), primary_key=True, index=True) # e.g. "AIEXP_INSP_001"
    inspection_id = Column(String(50), ForeignKey("inspections.id"), nullable=False, unique=True, index=True)
    bus_id = Column(String(50), nullable=False)
    tyre_id = Column(String(50), nullable=False)
    
    cv_explanation = Column(Text, nullable=False)
    tread_explanation = Column(Text, nullable=False)
    risk_explanation = Column(Text, nullable=False)
    recommendation_explanation = Column(Text, nullable=False)
    grounded_summary = Column(Text, nullable=False)
    
    model_used = Column(String(50), default="gemini-2.5-flash")
    is_live_gemini = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

# ==========================================
# ADVANCED TYRE ALIGNMENT & WEAR PATTERNS
# ==========================================

class TyreAlignmentRecord(Base):
    __tablename__ = "tyre_alignment_records"

    id = Column(String(50), primary_key=True, index=True) # e.g. "ALIGN_20261109_001"
    bus_id = Column(String(50), ForeignKey("buses.id"), nullable=False, index=True)
    tyre_id = Column(String(50), ForeignKey("tyres.id"), nullable=False, index=True)
    inspection_id = Column(String(50), nullable=True)
    tyre_position = Column(String(10), nullable=False) # FL, FR, RL, RR, etc.
    
    # 3-Zone measurements
    inner_tread_mm = Column(Float, nullable=False)
    centre_tread_mm = Column(Float, nullable=False)
    outer_tread_mm = Column(Float, nullable=False)
    inner_outer_asymmetry_mm = Column(Float, nullable=False)
    uneven_wear_index = Column(Float, nullable=False)

    # Wear pattern classification
    wear_pattern = Column(String(50), nullable=False) 
    # NORMAL, INNER_SHOULDER_WEAR, OUTER_SHOULDER_WEAR, CENTRE_OVERINFLATION_WEAR, 
    # BOTH_SHOULDERS_UNDERINFLATION_WEAR, FEATHERING_TOE_ERROR, CUPPING_SUSPENSION_FAULT

    severity = Column(String(30), default="MODERATE") # LOW, MODERATE, HIGH, CRITICAL
    probable_root_cause = Column(String(200), nullable=False)
    camber_recommendation = Column(String(150), nullable=True)
    toe_recommendation = Column(String(150), nullable=True)
    pressure_recommendation = Column(String(150), nullable=True)
    suspension_recommendation = Column(String(150), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

# ==========================================
# GEOSPATIAL ROAD HAZARDS & INCIDENT MGMT
# ==========================================

class RoadHazard(Base):
    __tablename__ = "road_hazards"

    id = Column(String(50), primary_key=True, index=True) # e.g. "HAZ_TN_001"
    hazard_type = Column(String(50), nullable=False)
    # ACCIDENT_BLACKSPOT, CONSTRUCTION_ZONE, POTHOLE_CLUSTER, MONSOON_FLOODING, HISTORICAL_TYRE_BURST
    name = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    severity = Column(String(30), default="HIGH") # MODERATE, HIGH, CRITICAL
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    corridor = Column(String(100), default="Chennai-Salem-Coimbatore NH44/NH48")
    source = Column(String(100), default="MoRTH / NHAI / Fleet Safety Records")
    speed_impact_kmh = Column(Float, default=20.0)
    tyre_stress_factor = Column(Float, default=1.5) # Multiplier for wear & thermal load
    is_active = Column(Boolean, default=True)
    reported_date = Column(DateTime, default=datetime.utcnow)

class RoadIncident(Base):
    __tablename__ = "road_incidents"

    id = Column(String(50), primary_key=True, index=True) # e.g. "INC_20261109_001"
    bus_id = Column(String(50), ForeignKey("buses.id"), nullable=False, index=True)
    tyre_id = Column(String(50), nullable=False)
    tyre_position = Column(String(10), nullable=False)
    incident_type = Column(String(50), default="TYRE_PUNCTURE_OR_DAMAGE")
    # TYRE_PUNCTURE_OR_DAMAGE, THERMAL_OVERHEATING, RAPID_PRESSURE_LOSS, STRUCTURAL_FAILURE
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    location_description = Column(String(200), nullable=False)
    
    status = Column(String(50), default="REPORTED") 
    # REPORTED, NEAREST_DEPOT_ALERTED, REPLACEMENT_DISPATCHED, RESOLVED_ON_SITE
    
    nearest_depot_id = Column(String(50), nullable=True)
    distance_to_nearest_depot_km = Column(Float, nullable=True)
    replacement_request_id = Column(String(50), nullable=True)
    safe_stop_guidance = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

# ==========================================
# VEHICLE BEHAVIOUR & META-PATTERN MODELS
# ==========================================

class VehicleDailySummary(Base):
    __tablename__ = "vehicle_daily_summaries"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    bus_id = Column(String(50), ForeignKey("buses.id"), nullable=False, index=True)
    date = Column(DateTime, nullable=False, index=True)
    distance_km = Column(Float, default=350.0)
    avg_speed_kmh = Column(Float, default=52.0)
    harsh_braking_count = Column(Integer, default=4)
    aggressive_turning_count = Column(Integer, default=2)
    route_roughness_index = Column(Float, default=32.0) # 0 to 100
    ambient_temp_avg_c = Column(Float, default=33.5)
    avg_pressure_psi = Column(Float, default=118.0)
    passenger_load_pct = Column(Float, default=78.0)
    wear_rate_observed = Column(Float, default=0.19) # mm per 1,000 km
    created_at = Column(DateTime, default=datetime.utcnow)

class VehicleOperatingPattern(Base):
    __tablename__ = "vehicle_operating_patterns"

    id = Column(String(50), primary_key=True, index=True) # e.g. "VOP_BUS_0001"
    bus_id = Column(String(50), ForeignKey("buses.id"), nullable=False, unique=True, index=True)
    primary_pattern = Column(String(50), nullable=False)
    # HIGHWAY_CRUISER, CITY_STOP_AND_GO, SEVERE_ROUGH_ROAD, HIGH_THERMAL_STRESS, ACCELERATED_WEAR
    confidence_score = Column(Float, default=0.88)
    pattern_description = Column(Text, nullable=False)
    avg_daily_distance = Column(Float, default=350.0)
    aggression_score = Column(Float, default=25.0) # 0 to 100
    stress_index = Column(Float, default=30.0) # 0 to 100
    thermal_stress_level = Column(String(30), default="MODERATE") # LOW, MODERATE, HIGH, CRITICAL
    roughness_exposure = Column(String(30), default="NORMAL") # SMOOTH, NORMAL, ROUGH, SEVERE
    braking_intensity = Column(String(30), default="NORMAL") # GENTLE, NORMAL, FREQUENT_HARSH, AGGRESSIVE
    identified_at = Column(DateTime, default=datetime.utcnow)

class MetaPatternAnalysis(Base):
    __tablename__ = "meta_pattern_analyses"

    id = Column(String(50), primary_key=True, index=True) # e.g. "MPA_BUS_0001"
    bus_id = Column(String(50), ForeignKey("buses.id"), nullable=False, index=True)
    risk_title = Column(String(150), nullable=False)
    correlated_factors = Column(JSON, nullable=False) # Multi-factor correlation dict or list
    anomaly_score = Column(Float, default=15.0) # 0 to 100
    deviation_from_fleet_pct = Column(Float, default=0.0) # e.g. +38.5%
    failure_mode_risk = Column(String(100), nullable=False)
    # THERMAL_BLOWOUT, SHOULDER_SCRUBBING, SIDEWALL_FATIGUE, RAPID_CENTRE_WEAR, BEAD_FAILURE
    risk_level = Column(String(30), default="MODERATE") # LOW, MODERATE, HIGH, CRITICAL
    confidence = Column(Float, default=0.85)
    evidence_summary = Column(Text, nullable=False)
    recommendation = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

class MaintenanceForecast(Base):
    __tablename__ = "maintenance_forecasts"

    id = Column(String(50), primary_key=True, index=True) # e.g. "FCST_T_BUS_0001_FL"
    bus_id = Column(String(50), ForeignKey("buses.id"), nullable=False, index=True)
    tyre_id = Column(String(50), ForeignKey("tyres.id"), nullable=False, index=True)
    tyre_position = Column(String(10), nullable=False)
    current_tread_depth_mm = Column(Float, nullable=False)
    projected_wear_rate = Column(Float, default=0.18) # mm / 1,000 km
    simulated_daily_distance_km = Column(Float, default=350.0)
    days_to_critical_tread = Column(Float, default=45.0) # Days to 3.0mm
    action_category = Column(String(50), default="ROUTINE INSPECTION")
    # IMMEDIATE ACTION, BEFORE NEXT JOURNEY, WITHIN 24 HOURS, WITHIN 7 DAYS, ROUTINE INSPECTION, NO CURRENT MAINTENANCE REQUIRED
    urgency_score = Column(Float, default=20.0) # 0 to 100
    recommended_action = Column(Text, nullable=False)
    forecast_generated_at = Column(DateTime, default=datetime.utcnow)


