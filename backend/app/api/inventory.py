"""
Fleet Command AI - Depot Inventory Management Router
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.models.database import get_db
from backend.app.models.entities import DepotInventory, Depot

router = APIRouter(prefix="/inventory", tags=["Depot Inventory"])

class InventoryCreate(BaseModel):
    id: str
    depot_id: str
    tyre_brand: str = "Apollo"
    tyre_model: str = "EnduRace RA"
    tyre_size: str = "295/80 R22.5"
    tyre_type: str = "Tubeless Radial"
    bus_compatibility: str = "Volvo AC, City Bus"
    position_compatibility: str = "All Positions"
    condition: str = "NEW"
    total_quantity: int = 10
    min_stock_level: int = 3

class InventoryUpdate(BaseModel):
    total_quantity: Optional[int] = None
    min_stock_level: Optional[int] = None
    condition: Optional[str] = None
    tyre_model: Optional[str] = None

@router.get("/depots/{depot_id}")
def get_depot_inventory(depot_id: str, db: Session = Depends(get_db)):
    items = db.query(DepotInventory).filter(DepotInventory.depot_id == depot_id).all()
    return items

@router.get("/availability")
def get_fleet_inventory_overview(db: Session = Depends(get_db)):
    items = db.query(DepotInventory).all()
    total_stock = sum(i.total_quantity for i in items)
    reserved_stock = sum(i.reserved_quantity for i in items)
    available_stock = sum(i.available_quantity for i in items)
    low_stock_alerts = [
        {
            "depot_id": i.depot_id,
            "brand": i.tyre_brand,
            "size": i.tyre_size,
            "available": i.available_quantity,
            "min_level": i.min_stock_level
        }
        for i in items if i.available_quantity <= i.min_stock_level
    ]
    return {
        "total_tyres": total_stock,
        "reserved_tyres": reserved_stock,
        "available_tyres": available_stock,
        "low_stock_alerts_count": len(low_stock_alerts),
        "low_stock_items": low_stock_alerts
    }

@router.post("")
def add_inventory_item(payload: InventoryCreate, db: Session = Depends(get_db)):
    existing = db.query(DepotInventory).filter(DepotInventory.id == payload.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Inventory ID already exists.")
    item = DepotInventory(
        **payload.model_dump(),
        reserved_quantity=0,
        available_quantity=payload.total_quantity,
        status="IN_STOCK" if payload.total_quantity > payload.min_stock_level else "LOW_STOCK"
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item

@router.put("/{inventory_id}")
def update_inventory_item(inventory_id: str, payload: InventoryUpdate, db: Session = Depends(get_db)):
    item = db.query(DepotInventory).filter(DepotInventory.id == inventory_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Inventory item not found.")
    if payload.total_quantity is not None:
        item.total_quantity = payload.total_quantity
        item.available_quantity = max(0, item.total_quantity - item.reserved_quantity)
        item.status = "OUT_OF_STOCK" if item.available_quantity == 0 else (
            "LOW_STOCK" if item.available_quantity <= item.min_stock_level else "IN_STOCK"
        )
    if payload.min_stock_level is not None:
        item.min_stock_level = payload.min_stock_level
    if payload.condition is not None:
        item.condition = payload.condition
    if payload.tyre_model is not None:
        item.tyre_model = payload.tyre_model
    db.commit()
    return item
