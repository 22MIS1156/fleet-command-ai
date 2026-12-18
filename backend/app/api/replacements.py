"""
Fleet Command AI - Replacement Requests Router
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.models.database import get_db
from backend.app.models.entities import ReplacementRequest, Bus, Tyre
from backend.app.services.replacement_service import replacement_service

router = APIRouter(prefix="/replacements", tags=["Replacement Requests"])

class CreateReplacementPayload(BaseModel):
    bus_id: str
    tyre_id: str
    tyre_position: str
    reason: str
    risk_level: Optional[str] = "CRITICAL"
    priority: Optional[str] = "EMERGENCY"
    journey_source: Optional[str] = "Chennai"
    journey_destination: Optional[str] = "Coimbatore"
    journey_distance_km: Optional[float] = 500.0
    requested_by: Optional[str] = "Fleet Safety Engine"

class ApprovePayload(BaseModel):
    approved_by: str = "Depot Operations Manager"
    supplying_depot_id: Optional[str] = None

class RejectPayload(BaseModel):
    rejected_by: str = "Depot Operations Manager"
    rejection_reason: str

class InstallPayload(BaseModel):
    technician_name: str = "Authorized Wheel Technician"
    new_tyre_serial: str
    notes: Optional[str] = "New radial tyre mounted, torque torqued to 550 Nm, inflation checked at 120 PSI."

@router.post("/request")
def create_request(payload: CreateReplacementPayload, db: Session = Depends(get_db)):
    return replacement_service.create_replacement_request(
        db=db,
        bus_id=payload.bus_id,
        tyre_id=payload.tyre_id,
        tyre_position=payload.tyre_position,
        reason=payload.reason,
        risk_level=payload.risk_level,
        priority=payload.priority,
        journey_source=payload.journey_source,
        journey_destination=payload.journey_destination,
        journey_distance_km=payload.journey_distance_km,
        requested_by=payload.requested_by
    )

@router.get("")
def list_replacement_requests(
    status: Optional[str] = None,
    priority: Optional[str] = None,
    bus_id: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(ReplacementRequest)
    if status:
        query = query.filter(ReplacementRequest.status == status)
    if priority:
        query = query.filter(ReplacementRequest.priority == priority)
    if bus_id:
        query = query.filter(ReplacementRequest.bus_id == bus_id)
    requests = query.order_by(ReplacementRequest.created_at.desc()).all()
    return requests

@router.get("/{request_id}")
def get_replacement_request(request_id: str, db: Session = Depends(get_db)):
    req = db.query(ReplacementRequest).filter(ReplacementRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Replacement request not found.")
    return req

@router.post("/{request_id}/approve")
def approve_request(request_id: str, payload: ApprovePayload, db: Session = Depends(get_db)):
    try:
        return replacement_service.approve_and_reserve(
            db=db,
            request_id=request_id,
            approved_by=payload.approved_by,
            supplying_depot_id=payload.supplying_depot_id
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/{request_id}/reject")
def reject_request(request_id: str, payload: RejectPayload, db: Session = Depends(get_db)):
    req = db.query(ReplacementRequest).filter(ReplacementRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found.")
    req.status = "REJECTED"
    req.approved_by = payload.rejected_by
    req.rejection_reason = payload.rejection_reason
    db.commit()
    return {"request_id": req.id, "status": "REJECTED", "reason": payload.rejection_reason}

@router.post("/{request_id}/install")
def install_tyre(request_id: str, payload: InstallPayload, db: Session = Depends(get_db)):
    try:
        return replacement_service.install_and_release(
            db=db,
            request_id=request_id,
            technician_name=payload.technician_name,
            new_tyre_serial=payload.new_tyre_serial,
            notes=payload.notes
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
