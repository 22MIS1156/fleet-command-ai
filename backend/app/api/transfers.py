"""
Fleet Command AI - Inter-Depot Transfers Router
"""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.models.database import get_db
from backend.app.models.entities import Transfer
from backend.app.services.replacement_service import replacement_service

router = APIRouter(prefix="/transfers", tags=["Inter-Depot Transfers"])

@router.get("")
def list_transfers(status: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(Transfer)
    if status:
        query = query.filter(Transfer.status == status)
    return query.order_by(Transfer.created_at.desc()).all()

@router.post("/{transfer_id}/dispatch")
def dispatch_transfer(transfer_id: str, db: Session = Depends(get_db)):
    try:
        return replacement_service.dispatch_transfer(db, transfer_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.post("/{transfer_id}/receive")
def receive_transfer(transfer_id: str, db: Session = Depends(get_db)):
    try:
        return replacement_service.receive_transfer(db, transfer_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
