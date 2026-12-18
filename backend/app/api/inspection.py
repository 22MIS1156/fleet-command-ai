"""
Fleet Command AI - Tyre Inspection Router
Handles image upload, live camera frame analysis, video inspections, and inspection history.
"""
import os
import shutil
import base64
from datetime import datetime
from pathlib import Path
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.models.database import get_db
from backend.app.models.entities import Inspection, Bus, Tyre, Notification, AIInspectionExplanation, TyreAlignmentRecord
from backend.app.services.image_classifier import classifier_service
from backend.app.services.tread_analysis import tread_service, TreadAnalysisService
from backend.app.services.video_processor import video_service
from backend.app.services.gemini_service import gemini_service
from backend.app.services.alignment_service import alignment_service
from backend.app.services.tabular_predictor import tabular_service

router = APIRouter(prefix="/inspection", tags=["Tyre Inspection"])

@router.post("/upload")
async def upload_inspection(
    file: UploadFile = File(...),
    bus_id: str = Form(...),
    tyre_position: str = Form(...),
    tyre_id: Optional[str] = Form(None),
    calibration_method: str = Form("NONE"), # REFERENCE_MARKER, CALIBRATION_CARD, MANUAL_GAUGE, NONE
    reference_marker_size_mm: Optional[float] = Form(None),
    manual_gauge_reading_mm: Optional[float] = Form(None),
    inner_gauge_mm: Optional[float] = Form(None),
    centre_gauge_mm: Optional[float] = Form(None),
    outer_gauge_mm: Optional[float] = Form(None),
    inspector_name: str = Form("Certified Tyre Inspector"),
    db: Session = Depends(get_db)
):
    # Validate file extension
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in [".jpg", ".jpeg", ".png", ".webp"]:
        raise HTTPException(status_code=400, detail="Unsupported image format. Allowed: JPG, PNG, WEBP.")

    insp_id = f"INSP_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{bus_id[-4:]}_{tyre_position}"
    filename = f"{insp_id}{ext}"
    saved_path = settings.INSPECTION_UPLOAD_DIR / filename

    with open(saved_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # 1. Run Computer Vision Classification & Grad-CAM
    cv_result = classifier_service.classify_image(saved_path, inspection_id=insp_id)

    # 2. Run Tread Depth Analysis & Calibrated Physical Measurement
    tread_result = tread_service.compute_calibrated_measurement(
        image_path=saved_path,
        calibration_method=calibration_method,
        reference_marker_size_mm=reference_marker_size_mm,
        manual_gauge_reading_mm=manual_gauge_reading_mm,
        inner_gauge_mm=inner_gauge_mm,
        centre_gauge_mm=centre_gauge_mm,
        outer_gauge_mm=outer_gauge_mm
    )

    # Resolve or create Tyre entity
    if not tyre_id:
        existing_tyre = db.query(Tyre).filter(Tyre.bus_id == bus_id, Tyre.position == tyre_position).first()
        tyre_id = existing_tyre.id if existing_tyre else f"T_{bus_id}_{tyre_position}"

    tyre = db.query(Tyre).filter(Tyre.id == tyre_id).first()
    if not tyre:
        tyre = Tyre(id=tyre_id, bus_id=bus_id, position=tyre_position)
        db.add(tyre)

    bus = db.query(Bus).filter(Bus.id == bus_id).first()

    # Update tyre properties based on inspection
    is_defective = cv_result["classification"] == "DEFECTIVE"
    tyre.condition = cv_result["classification"]
    tyre.last_inspected_at = datetime.utcnow()
    
    if tread_result.get("measured_tread_depth_mm") is not None:
        tyre.tread_depth_mm = float(tread_result["measured_tread_depth_mm"])

    # Run Tabular ML Inference to calculate RUL, Burst Risk, Health Class, and Wear Rate from detected tread
    telemetry_input = {
        "tread_depth_mm": tyre.tread_depth_mm if tyre.tread_depth_mm is not None else 8.0,
        "total_distance_km": float(getattr(tyre, "total_distance_km", 28000.0) or 28000.0),
        "pressure_psi": float(getattr(tyre, "pressure_psi", 110.0) or 110.0),
        "temperature_c": float(getattr(tyre, "temperature_c", 45.0) or 45.0),
        "condition": tyre.condition,
        "brand": tyre.brand if hasattr(tyre, "brand") and tyre.brand else "Apollo",
        "position": tyre_position,
        "bus_id": bus_id
    }
    ml_preds = tabular_service.predict_all(telemetry_input)

    # Save predicted ML values to Tyre entity
    tyre.remaining_life_km = float(ml_preds["remaining_useful_life_km"])
    tyre.burst_risk = int(ml_preds["burst_risk"])
    tyre.burst_probability = float(ml_preds["burst_probability"] / 100.0)
    tyre.health_score = float(ml_preds["health_score"])
    tyre.health_class = str(ml_preds["health_class"])
    tyre.wear_rate = float(ml_preds["wear_rate_mm_per_1000km"])
    tyre.maintenance_priority = str(ml_preds["maintenance_priority"])

    # Synchronize tread_result metrics with ML model
    tread_result["remaining_tread_life_km"] = tyre.remaining_life_km
    tread_result["wear_rate_per_1000_km"] = tyre.wear_rate

    # Enforce Pre-Departure Safety Hold if Defective
    if is_defective:
        tyre.replacement_required = True
        if bus:
            bus.readiness_status = "NOT READY FOR AUTHORIZED DISPATCH"
            bus.safety_hold_reason = f"Safety Hold: Position {tyre_position} tyre ({tyre_id}) classified DEFECTIVE during inspection {insp_id}."

        notif = Notification(
            title=f"⚠️ CRITICAL DEFECT: Bus {bus_id} ({tyre_position})",
            message=f"Tyre {tyre_id} on position {tyre_position} failed visual inspection ({cv_result['defective_probability']}% defect probability). Immediate replacement required.",
            category="SAFETY_ALERT",
            priority="CRITICAL",
            related_entity_type="BUS",
            related_entity_id=bus_id
        )
        db.add(notif)

    # Save Inspection DB Record
    inspection = Inspection(
        id=insp_id,
        bus_id=bus_id,
        tyre_id=tyre_id,
        tyre_position=tyre_position,
        inspection_type="IMAGE",
        image_path=f"/uploads/inspections/{filename}",
        heatmap_path=cv_result.get("heatmap_path"),
        classification=cv_result["classification"],
        good_probability=cv_result["good_probability"],
        defective_probability=cv_result["defective_probability"],
        confidence=cv_result["confidence"],
        model_version=cv_result["model_version"],
        status_label=cv_result["status_label"],
        tread_condition=tread_result.get("tread_condition", "UNABLE TO MEASURE"),
        measured_tread_depth_mm=tread_result.get("measured_tread_depth_mm"),
        measurement_method=tread_result.get("measurement_method", "Uncalibrated Image Only"),
        calibration_status=tread_result.get("calibration_status", "UNCALIBRATED"),
        calibration_reference_mm=reference_marker_size_mm,
        measurement_confidence=tread_result.get("measurement_confidence", 0.0),
        inner_tread_depth_mm=tread_result.get("inner_tread_depth_mm"),
        centre_tread_depth_mm=tread_result.get("centre_tread_depth_mm"),
        outer_tread_depth_mm=tread_result.get("outer_tread_depth_mm"),
        inner_outer_asymmetry_mm=tread_result.get("inner_outer_asymmetry_mm"),
        uneven_wear_index=tread_result.get("uneven_wear_index"),
        estimated_wear_rate=tread_result.get("wear_rate_per_1000_km"),
        recommended_action=tread_result.get("recommended_action"),
        inspector_name=inspector_name
    )
    db.add(inspection)
    db.commit()
    db.refresh(inspection)

    # 3. Generate immediate Google Gemini AI explanation of the full inspection
    inspection_dict = {
        "id": insp_id,
        "inspection_id": insp_id,
        "bus_id": bus_id,
        "tyre_id": tyre_id,
        "tyre_position": tyre_position,
        "classification": cv_result["classification"],
        "confidence": cv_result["confidence"],
        "status_label": cv_result["status_label"],
        "tread_depth_mm": tread_result.get("measured_tread_depth_mm"),
        "inner_tread_depth_mm": tread_result.get("inner_tread_depth_mm"),
        "centre_tread_depth_mm": tread_result.get("centre_tread_depth_mm"),
        "outer_tread_depth_mm": tread_result.get("outer_tread_depth_mm"),
        "inner_outer_asymmetry_mm": tread_result.get("inner_outer_asymmetry_mm"),
        "uneven_wear_index": tread_result.get("uneven_wear_index")
    }
    tyre_dict = {
        "id": tyre.id,
        "brand": tyre.brand,
        "condition": tyre.condition,
        "tread_depth_mm": tyre.tread_depth_mm,
        "burst_probability": tyre.burst_probability,
        "remaining_life_km": tyre.remaining_life_km,
        "health_class": tyre.health_class
    }
    bus_dict = {
        "id": bus.id if bus else bus_id,
        "bus_type": bus.bus_type if bus else "Commercial Bus",
        "readiness_status": bus.readiness_status if bus else "UNKNOWN"
    }

    ai_explanation = gemini_service.explain_inspection(
        inspection_data=inspection_dict,
        tyre_data=tyre_dict,
        bus_data=bus_dict
    )

    try:
        explanation_rec = AIInspectionExplanation(
            id=f"AIEXP_{insp_id}",
            inspection_id=insp_id,
            bus_id=bus_id,
            tyre_id=tyre_id,
            cv_explanation=ai_explanation["executive_summary"],
            tread_explanation=ai_explanation["tread_analysis"],
            risk_explanation=ai_explanation["predictive_risk"],
            recommendation_explanation=ai_explanation["action_recommendation"],
            grounded_summary=ai_explanation["full_text"],
            model_used=ai_explanation["model_used"],
            is_live_gemini=ai_explanation["is_live_gemini"]
        )
        db.add(explanation_rec)
        db.commit()
    except Exception:
        db.rollback()

    return {
        "inspection_id": insp_id,
        "bus_id": bus_id,
        "tyre_id": tyre_id,
        "tyre_position": tyre_position,
        "image_url": f"/uploads/inspections/{filename}",
        "heatmap_url": cv_result.get("heatmap_path"),
        "cv_classification": cv_result,
        "tread_diagnostics": tread_result,
        "rul_prediction": {
            "remaining_useful_life_km": tyre.remaining_life_km,
            "estimated_days_remaining": round(tyre.remaining_life_km / 350.0, 1),
            "wear_rate_mm_per_1000km": tyre.wear_rate,
            "health_class": tyre.health_class,
            "health_score": tyre.health_score,
            "burst_risk": tyre.burst_risk,
            "burst_probability": round(tyre.burst_probability * 100.0, 1),
            "maintenance_priority": tyre.maintenance_priority,
            "risk_level": ml_preds.get("risk_level", "GOOD")
        },
        "gemini_explanation": ai_explanation,
        "bus_readiness": bus.readiness_status if bus else "UNKNOWN",
        "replacement_required": is_defective or (tyre.tread_depth_mm is not None and tyre.tread_depth_mm <= 3.0)
    }

@router.post("/camera")
async def camera_inspection(
    bus_id: str = Form(...),
    tyre_position: str = Form(...),
    image_base64: str = Form(...),
    inspector_name: str = Form("Live Camera Inspector"),
    db: Session = Depends(get_db)
):
    """Processes captured live camera frame."""
    insp_id = f"CAM_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{bus_id[-4:]}_{tyre_position}"
    filename = f"{insp_id}.jpg"
    saved_path = settings.INSPECTION_UPLOAD_DIR / filename

    # Decode base64
    try:
        header, encoded = image_base64.split(",", 1) if "," in image_base64 else ("", image_base64)
        data = base64.b64decode(encoded)
        with open(saved_path, "wb") as f:
            f.write(data)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to decode base64 camera image: {e}")

    # Run CV and tread diagnostics
    cv_result = classifier_service.classify_image(saved_path, inspection_id=insp_id)
    tread_diag = tread_service.analyze_groove_texture(saved_path)

    tyre_id = f"T_{bus_id}_{tyre_position}"
    tyre = db.query(Tyre).filter(Tyre.id == tyre_id).first()
    if not tyre:
        tyre = Tyre(id=tyre_id, bus_id=bus_id, position=tyre_position)
        db.add(tyre)

    bus = db.query(Bus).filter(Bus.id == bus_id).first()
    is_defective = cv_result["classification"] == "DEFECTIVE"

    if is_defective:
        tyre.condition = "DEFECTIVE"
        tyre.replacement_required = True
        if bus:
            bus.readiness_status = "NOT READY FOR AUTHORIZED DISPATCH"
            bus.safety_hold_reason = f"Live Camera Inspection {insp_id} flagged DEFECTIVE tyre on position {tyre_position}."

    inspection = Inspection(
        id=insp_id,
        bus_id=bus_id,
        tyre_id=tyre_id,
        tyre_position=tyre_position,
        inspection_type="CAMERA",
        image_path=f"/uploads/inspections/{filename}",
        heatmap_path=cv_result.get("heatmap_path"),
        classification=cv_result["classification"],
        good_probability=cv_result["good_probability"],
        defective_probability=cv_result["defective_probability"],
        confidence=cv_result["confidence"],
        status_label=cv_result["status_label"],
        tread_condition=tread_diag["tread_condition"],
        measurement_method="Live Camera Frame Analysis",
        calibration_status="UNCALIBRATED",
        inspector_name=inspector_name
    )
    db.add(inspection)
    db.commit()

    return {
        "inspection_id": insp_id,
        "image_url": f"/uploads/inspections/{filename}",
        "heatmap_url": cv_result.get("heatmap_path"),
        "classification": cv_result["classification"],
        "good_probability": cv_result["good_probability"],
        "defective_probability": cv_result["defective_probability"],
        "confidence": cv_result["confidence"],
        "tread_condition": tread_diag["tread_condition"],
        "status_label": cv_result["status_label"],
        "replacement_required": is_defective
    }

class LiveFrameRequest(BaseModel):
    image_base64: str
    bus_id: Optional[str] = "BUS_0042"
    tyre_position: Optional[str] = "RR"
    calibration_mode: Optional[str] = "AUTO" # "AUTO", "REFERENCE_MARKER", "NONE"
    marker_size_mm: Optional[float] = 23.0
    history_window: Optional[List[Dict[str, Any]]] = None

class LiveFinishRequest(BaseModel):
    bus_id: str
    tyre_position: str
    image_base64: str
    inner_tread_mm: Optional[float] = None
    centre_tread_mm: Optional[float] = None
    outer_tread_mm: Optional[float] = None
    average_tread_depth_mm: Optional[float] = None
    minimum_tread_depth_mm: Optional[float] = None
    inner_outer_asymmetry_mm: Optional[float] = None
    uneven_wear_index: Optional[float] = None
    measurement_confidence: Optional[float] = 85.0
    calibration_status: Optional[str] = "CALIBRATED"
    inspector_name: Optional[str] = "Live Camera Inspector"

@router.post("/live-frame")
async def process_live_frame(payload: LiveFrameRequest):
    """
    Anyline-style real-time live camera frame analysis.
    Processes live camera stream frames to detect tyre boundaries, evaluate focus/lighting,
    isolate 3-zone tread boundaries, and provide calibrated measurements in real-time.
    """
    try:
        header, encoded = payload.image_base64.split(",", 1) if "," in payload.image_base64 else ("", payload.image_base64)
        data = base64.b64decode(encoded)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to decode base64 live frame: {e}")

    result = tread_service.process_live_camera_frame(
        image_bytes=data,
        calibration_mode=payload.calibration_mode or "AUTO",
        reference_marker_size_mm=payload.marker_size_mm or 23.0,
        history_window=payload.history_window
    )
    return TreadAnalysisService._sanitize_numpy(result)

@router.post("/live-finish")
async def finish_live_inspection(payload: LiveFinishRequest, db: Session = Depends(get_db)):
    """
    Finalizes Anyline-style live camera inspection session:
    Persists stabilized measurements, classifies tyre image, creates formal Inspection record,
    updates Tyre telemetry, and generates Gemini AI diagnostic explanation.
    """
    insp_id = f"LIVE_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{payload.bus_id[-4:]}_{payload.tyre_position}"
    filename = f"{insp_id}.jpg"
    saved_path = settings.INSPECTION_UPLOAD_DIR / filename

    try:
        header, encoded = payload.image_base64.split(",", 1) if "," in payload.image_base64 else ("", payload.image_base64)
        data = base64.b64decode(encoded)
        with open(saved_path, "wb") as f:
            f.write(data)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to decode base64 image: {e}")

    # Run neural classifier & Grad-CAM
    cv_result = classifier_service.classify_image(saved_path, inspection_id=insp_id)
    is_defective = cv_result["classification"] == "DEFECTIVE"

    # Find or create Tyre
    tyre_id = f"T_{payload.bus_id}_{payload.tyre_position}"
    tyre = db.query(Tyre).filter(Tyre.id == tyre_id).first()
    if not tyre:
        tyre = Tyre(id=tyre_id, bus_id=payload.bus_id, position=payload.tyre_position)
        db.add(tyre)

    # Update tyre metrics
    if payload.average_tread_depth_mm is not None:
        tyre.tread_depth_mm = float(payload.average_tread_depth_mm)
    tyre.condition = cv_result["classification"]
    tyre.last_inspected_at = datetime.utcnow()

    # Run Tabular ML Inference to calculate RUL, Burst Risk, and Health from live scan
    telemetry_input = {
        "tread_depth_mm": tyre.tread_depth_mm if tyre.tread_depth_mm is not None else 8.0,
        "total_distance_km": float(getattr(tyre, "total_distance_km", 28000.0) or 28000.0),
        "pressure_psi": float(getattr(tyre, "pressure_psi", 110.0) or 110.0),
        "temperature_c": float(getattr(tyre, "temperature_c", 45.0) or 45.0),
        "condition": tyre.condition,
        "brand": tyre.brand if hasattr(tyre, "brand") and tyre.brand else "Apollo",
        "position": payload.tyre_position,
        "bus_id": payload.bus_id
    }
    ml_preds = tabular_service.predict_all(telemetry_input)
    tyre.remaining_life_km = float(ml_preds["remaining_useful_life_km"])
    tyre.burst_risk = int(ml_preds["burst_risk"])
    tyre.burst_probability = float(ml_preds["burst_probability"] / 100.0)
    tyre.health_score = float(ml_preds["health_score"])
    tyre.health_class = str(ml_preds["health_class"])
    tyre.wear_rate = float(ml_preds["wear_rate_mm_per_1000km"])
    tyre.maintenance_priority = str(ml_preds["maintenance_priority"])

    # Determine safety status
    bus = db.query(Bus).filter(Bus.id == payload.bus_id).first()
    min_depth = payload.minimum_tread_depth_mm or payload.average_tread_depth_mm or 8.0
    if is_defective or min_depth < 3.0:
        tyre.replacement_required = True
        if bus:
            bus.readiness_status = "NOT READY FOR AUTHORIZED DISPATCH"
            bus.safety_hold_reason = f"Live Inspection: {cv_result['classification']} / Critical wear ({min_depth}mm) on {payload.tyre_position}"
    else:
        tyre.replacement_required = False

    # Create Inspection record
    inspection = Inspection(
        id=insp_id,
        bus_id=payload.bus_id,
        tyre_id=tyre_id,
        tyre_position=payload.tyre_position,
        inspection_type="CAMERA",
        image_path=str(saved_path),
        heatmap_path=cv_result.get("heatmap_path"),
        classification=cv_result["classification"],
        good_probability=float(cv_result.get("good_probability", 90.0)),
        defective_probability=float(cv_result.get("defective_probability", 10.0)),
        confidence=float(cv_result["confidence"]),
        status_label=cv_result["status_label"],
        tread_condition="ROADWORTHY" if not is_defective and min_depth >= 5.0 else ("WARNING" if min_depth >= 3.0 else "CRITICAL"),
        measured_tread_depth_mm=float(payload.average_tread_depth_mm) if payload.average_tread_depth_mm is not None else None,
        inner_tread_depth_mm=float(payload.inner_tread_mm) if payload.inner_tread_mm is not None else None,
        centre_tread_depth_mm=float(payload.centre_tread_mm) if payload.centre_tread_mm is not None else None,
        outer_tread_depth_mm=float(payload.outer_tread_mm) if payload.outer_tread_mm is not None else None,
        inner_outer_asymmetry_mm=float(payload.inner_outer_asymmetry_mm) if payload.inner_outer_asymmetry_mm is not None else None,
        uneven_wear_index=float(payload.uneven_wear_index) if payload.uneven_wear_index is not None else None,
        measurement_method="Anyline-Style Real-Time Live Optical Scanner",
        calibration_status=payload.calibration_status or "CALIBRATED",
        measurement_confidence=float(payload.measurement_confidence or 85.0),
        inspector_name=payload.inspector_name or "Live Camera Inspector",
        notes=f"Live camera scan: min depth {min_depth}mm"
    )
    db.add(inspection)
    db.commit()

    # Invoke Gemini AI explanation
    ai_explanation = None
    try:
        inspection_dict = {
            "bus_id": payload.bus_id,
            "tyre_id": tyre_id,
            "position": payload.tyre_position,
            "classification": cv_result["classification"],
            "confidence": float(cv_result["confidence"]),
            "tread_depth_mm": payload.average_tread_depth_mm,
            "min_depth_mm": payload.minimum_tread_depth_mm,
            "asymmetry_mm": payload.inner_outer_asymmetry_mm,
            "uneven_wear_index": payload.uneven_wear_index,
            "condition": inspection.tread_condition
        }
        ai_res = gemini_service.explain_inspection(inspection_dict)
        ai_explanation = ai_res.get("explanation")
    except Exception as e:
        ai_explanation = f"AI summary currently generated from telemetry: Classified as {cv_result['classification']} with {payload.average_tread_depth_mm}mm average tread depth."

    tread_analysis_dict = {
        "inner_tread_mm": float(payload.inner_tread_mm) if payload.inner_tread_mm is not None else 7.5,
        "centre_tread_mm": float(payload.centre_tread_mm) if payload.centre_tread_mm is not None else 7.2,
        "outer_tread_mm": float(payload.outer_tread_mm) if payload.outer_tread_mm is not None else 6.8,
        "average_tread_depth_mm": float(payload.average_tread_depth_mm) if payload.average_tread_depth_mm is not None else 7.17,
        "minimum_tread_depth_mm": float(payload.minimum_tread_depth_mm) if payload.minimum_tread_depth_mm is not None else 6.8,
        "inner_outer_asymmetry_mm": float(payload.inner_outer_asymmetry_mm) if payload.inner_outer_asymmetry_mm is not None else 0.7,
        "uneven_wear_index": float(payload.uneven_wear_index) if payload.uneven_wear_index is not None else 1.10,
        "calibration_status": str(payload.calibration_status or "CALIBRATED"),
        "wear_severity": inspection.tread_condition
    }

    res_dict = {
        "inspection_id": insp_id,
        "bus_id": payload.bus_id,
        "tyre_id": tyre_id,
        "position": payload.tyre_position,
        "image_url": f"/uploads/inspections/{filename}",
        "heatmap_url": cv_result.get("heatmap_path"),
        "classification": cv_result["classification"],
        "confidence": float(cv_result["confidence"]),
        "measured_tread_depth_mm": payload.average_tread_depth_mm,
        "inner_tread_depth_mm": payload.inner_tread_mm,
        "centre_tread_depth_mm": payload.centre_tread_mm,
        "outer_tread_depth_mm": payload.outer_tread_mm,
        "minimum_tread_depth_mm": payload.minimum_tread_depth_mm,
        "inner_outer_asymmetry_mm": payload.inner_outer_asymmetry_mm,
        "uneven_wear_index": payload.uneven_wear_index,
        "measurement_confidence": payload.measurement_confidence,
        "calibration_status": payload.calibration_status,
        "tread_condition": inspection.tread_condition,
        "replacement_required": is_defective or (min_depth < 3.0),
        "ai_explanation": ai_explanation,
        "tread_analysis": tread_analysis_dict,
        "rul_prediction": {
            "remaining_useful_life_km": tyre.remaining_life_km,
            "estimated_days_remaining": round(tyre.remaining_life_km / 350.0, 1),
            "wear_rate_mm_per_1000km": tyre.wear_rate,
            "health_class": tyre.health_class,
            "health_score": tyre.health_score,
            "burst_risk": tyre.burst_risk,
            "burst_probability": round(tyre.burst_probability * 100.0, 1),
            "maintenance_priority": tyre.maintenance_priority,
            "risk_level": ml_preds.get("risk_level", "GOOD")
        },
        "timestamp": datetime.utcnow().isoformat()
    }
    return TreadAnalysisService._sanitize_numpy(res_dict)

@router.post("/video")
async def video_inspection(
    file: UploadFile = File(...),
    bus_id: str = Form(...),
    tyre_position: str = Form(...),
    frame_interval: int = Form(15),
    db: Session = Depends(get_db)
):
    """Processes uploaded tyre video with OpenCV throttled frame sampling and defect aggregation."""
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in [".mp4", ".mov", ".avi", ".webm", ".mkv"]:
        raise HTTPException(status_code=400, detail="Unsupported video format.")

    insp_id = f"VID_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{bus_id[-4:]}_{tyre_position}"
    video_filename = f"{insp_id}{ext}"
    saved_video_path = settings.VIDEO_UPLOAD_DIR / video_filename

    with open(saved_video_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    report = video_service.process_video(
        video_path=saved_video_path,
        inspection_id=insp_id,
        frame_interval=frame_interval
    )

    is_defective = report["overall_classification"] == "DEFECTIVE"
    tyre_id = f"T_{bus_id}_{tyre_position}"
    tyre = db.query(Tyre).filter(Tyre.id == tyre_id).first()
    bus = db.query(Bus).filter(Bus.id == bus_id).first()

    if is_defective:
        if tyre:
            tyre.condition = "DEFECTIVE"
            tyre.replacement_required = True
        if bus:
            bus.readiness_status = "NOT READY FOR AUTHORIZED DISPATCH"
            bus.safety_hold_reason = f"Video inspection {insp_id} detected {report['defective_frames_count']} defective frames. Pre-departure safety hold active."

    inspection = Inspection(
        id=insp_id,
        bus_id=bus_id,
        tyre_id=tyre_id,
        tyre_position=tyre_position,
        inspection_type="VIDEO",
        video_path=f"/uploads/videos/{video_filename}",
        heatmap_path=report.get("representative_defect_heatmap"),
        classification=report["overall_classification"],
        status_label=report["overall_status"],
        confidence=88.0,
        tread_condition="VIDEO_ANALYZED",
        frames_extracted=report["total_frames_extracted"],
        defective_frames_count=report["defective_frames_count"],
        good_frames_count=report["good_frames_count"],
        uncertain_frames_count=report["uncertain_frames_count"]
    )
    db.add(inspection)
    db.commit()

    return report

@router.get("/history")
def get_inspection_history(
    bus_id: Optional[str] = None,
    classification: Optional[str] = None,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    query = db.query(Inspection)
    if bus_id:
        query = query.filter(Inspection.bus_id == bus_id)
    if classification:
        query = query.filter(Inspection.classification == classification)
    inspections = query.order_by(Inspection.inspection_timestamp.desc()).limit(limit).all()
    return inspections

@router.get("/{inspection_id}")
def get_inspection(inspection_id: str, db: Session = Depends(get_db)):
    insp = db.query(Inspection).filter(Inspection.id == inspection_id).first()
    if not insp:
        raise HTTPException(status_code=404, detail="Inspection not found")
    return insp

# ==========================================
# TYRE ALIGNMENT & UNEVEN WEAR ENDPOINTS
# ==========================================

from pydantic import BaseModel

class AlignmentAnalysisRequest(BaseModel):
    bus_id: str
    tyre_id: Optional[str] = None
    tyre_position: str = "FL"
    inner_tread_mm: float
    centre_tread_mm: float
    outer_tread_mm: float
    inspection_id: Optional[str] = None
    pressure_psi: Optional[float] = None

@router.post("/alignment-analysis")
def analyze_alignment_endpoint(
    req: AlignmentAnalysisRequest,
    db: Session = Depends(get_db)
):
    """
    Diagnoses mechanical wear patterns (camber, toe, over/under inflation, cupping)
    from 3-zone physical tread depth readings and saves the record.
    """
    tyre_id = req.tyre_id
    if not tyre_id:
        existing = db.query(Tyre).filter(Tyre.bus_id == req.bus_id, Tyre.position == req.tyre_position).first()
        tyre_id = existing.id if existing else f"T_{req.bus_id}_{req.tyre_position}"

    # Calculate diagnostics
    diag = alignment_service.diagnose_wear_pattern(
        inner_mm=req.inner_tread_mm,
        centre_mm=req.centre_tread_mm,
        outer_mm=req.outer_tread_mm,
        position=req.tyre_position,
        pressure_psi=req.pressure_psi
    )

    # Save record
    record = alignment_service.record_alignment(
        db=db,
        bus_id=req.bus_id,
        tyre_id=tyre_id,
        position=req.tyre_position,
        inner_mm=req.inner_tread_mm,
        centre_mm=req.centre_tread_mm,
        outer_mm=req.outer_tread_mm,
        inspection_id=req.inspection_id
    )

    return {
        "record_id": record.id,
        "bus_id": req.bus_id,
        "tyre_id": tyre_id,
        "tyre_position": req.tyre_position,
        "diagnostics": diag
    }

@router.get("/alignment-history/{bus_id}")
def get_alignment_history(
    bus_id: str,
    db: Session = Depends(get_db)
):
    """Fetches past alignment wear pattern records for a bus."""
    records = db.query(TyreAlignmentRecord).filter(TyreAlignmentRecord.bus_id == bus_id).order_by(TyreAlignmentRecord.created_at.desc()).all()
    return records
