"""
Fleet Command AI - Depot Management Router
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.models.database import get_db
from backend.app.models.entities import Depot, DepotInventory
from backend.app.services.depot_service import depot_service

router = APIRouter(prefix="/depots", tags=["Depot Management"])

class DepotCreate(BaseModel):
    id: str
    name: str
    address: str
    latitude: float
    longitude: float
    contact_number: str
    manager_name: str
    operating_status: Optional[str] = "ACTIVE"
    storage_capacity: Optional[int] = 500

@router.get("")
def list_depots(active_only: bool = False, db: Session = Depends(get_db)):
    depots = depot_service.get_all_depots(db, active_only=active_only)
    res = []
    for d in depots:
        total_inv = sum(i.total_quantity for i in d.inventories)
        avail_inv = sum(i.available_quantity for i in d.inventories)
        res.append({
            "id": d.id,
            "name": d.name,
            "address": d.address,
            "latitude": d.latitude,
            "longitude": d.longitude,
            "contact_number": d.contact_number,
            "manager_name": d.manager_name,
            "operating_status": d.operating_status,
            "storage_capacity": d.storage_capacity,
            "total_inventory": total_inv,
            "available_inventory": avail_inv,
            "bus_count": len(d.buses)
        })
    return res

@router.post("")
def create_depot(payload: DepotCreate, db: Session = Depends(get_db)):
    existing = db.query(Depot).filter(Depot.id == payload.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Depot ID already exists.")
    depot = Depot(**payload.model_dump())
    db.add(depot)
    db.commit()
    db.refresh(depot)
    return depot

@router.get("/near-route")
def get_depots_near_route(
    current_depot_id: str = Query(...),
    tyre_size: str = Query("295/80 R22.5"),
    db: Session = Depends(get_db)
):
    """Finds alternative depots with compatible live stock ranked by proximity."""
    return depot_service.find_alternative_depots(
        db=db,
        current_depot_id=current_depot_id,
        required_tyre_size=tyre_size
    )

@router.get("/{depot_id}")
def get_depot(depot_id: str, db: Session = Depends(get_db)):
    d = depot_service.get_depot_by_id(db, depot_id)
    if not d:
        raise HTTPException(status_code=404, detail="Depot not found.")
    return {
        "id": d.id,
        "name": d.name,
        "address": d.address,
        "latitude": d.latitude,
        "longitude": d.longitude,
        "contact_number": d.contact_number,
        "manager_name": d.manager_name,
        "operating_status": d.operating_status,
        "storage_capacity": d.storage_capacity,
        "inventories": [
            {
                "id": i.id,
                "brand": i.tyre_brand,
                "model": i.tyre_model,
                "size": i.tyre_size,
                "type": i.tyre_type,
                "condition": i.condition,
                "total_quantity": i.total_quantity,
                "reserved_quantity": i.reserved_quantity,
                "available_quantity": i.available_quantity,
                "min_stock_level": i.min_stock_level,
                "status": i.status
            } for i in d.inventories
        ]
    }
