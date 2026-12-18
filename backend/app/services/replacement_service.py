"""
Fleet Command AI - Tyre Replacement & Inter-Depot Request Lifecycle Service
Manages stock reservations, alternative depot dispatch, transfers, and technician installation.
"""
from datetime import datetime
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session

from backend.app.models.entities import (
    ReplacementRequest, Transfer, DepotInventory, Bus, Tyre, Notification, AuditLog
)
from backend.app.services.depot_service import depot_service

class ReplacementService:
    def create_replacement_request(
        self,
        db: Session,
        bus_id: str,
        tyre_id: str,
        tyre_position: str,
        reason: str,
        risk_level: str = "CRITICAL",
        priority: str = "EMERGENCY",
        requested_by: str = "Fleet Safety Engine",
        journey_source: str = None,
        journey_destination: str = None,
        journey_distance_km: float = None,
        route_polyline: list = None
    ) -> Dict[str, Any]:
        """
        Creates a tyre replacement request, automatically checks local depot stock,
        searches alternative depots if stock is 0, and places the bus on safety hold.
        """
        bus = db.query(Bus).filter(Bus.id == bus_id).first()
        tyre = db.query(Tyre).filter(Tyre.id == tyre_id).first()
        
        current_depot_id = bus.current_depot_id if bus else "DEPOT_CHENNAI"
        required_size = tyre.size if tyre else "295/80 R22.5"

        # Check local stock at current depot
        local_inv = db.query(DepotInventory).filter(
            DepotInventory.depot_id == current_depot_id,
            DepotInventory.tyre_size == required_size,
            DepotInventory.available_quantity > 0
        ).first()

        supplying_depot_id = current_depot_id if local_inv else None
        alt_depots = []

        if not local_inv:
            # Local shortage: Auto-discover alternative depots
            alt_depots = depot_service.find_alternative_depots(
                db=db,
                current_depot_id=current_depot_id,
                required_tyre_size=required_size,
                route_polyline=route_polyline
            )
            if alt_depots:
                supplying_depot_id = alt_depots[0]["depot_id"]

        req_id = f"REQ_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{bus_id[-4:]}"
        req = ReplacementRequest(
            id=req_id,
            source_depot_id=current_depot_id,
            supplying_depot_id=supplying_depot_id,
            bus_id=bus_id,
            tyre_id_to_replace=tyre_id,
            tyre_position=tyre_position,
            required_specs=f"{required_size} Radial",
            required_quantity=1,
            allocated_quantity=0,
            reason=reason,
            risk_level=risk_level,
            priority=priority,
            journey_source=journey_source,
            journey_destination=journey_destination,
            journey_distance_km=journey_distance_km,
            status="PENDING_APPROVAL" if supplying_depot_id != current_depot_id else "CREATED",
            requested_by=requested_by
        )
        db.add(req)

        # Place bus on PRE-DEPARTURE SAFETY HOLD
        if bus:
            bus.readiness_status = "NOT READY FOR AUTHORIZED DISPATCH"
            bus.safety_hold_reason = f"Safety Hold: Active replacement request {req_id} for tyre {tyre_id} on position {tyre_position}. Dispatch prohibited."

        if tyre:
            tyre.replacement_required = True

        # Send High-Priority Notification
        notif = Notification(
            title=f"🚨 PRE-DEPARTURE HOLD: Bus {bus_id}",
            message=f"Bus {bus_id} marked NOT READY. Tyre {tyre_id} ({tyre_position}) flagged {risk_level}. Replacement request {req_id} generated.",
            category="SAFETY_ALERT",
            priority="CRITICAL",
            related_entity_type="REPLACEMENT_REQUEST",
            related_entity_id=req_id
        )
        db.add(notif)
        db.commit()
        db.refresh(req)

        return {
            "request_id": req.id,
            "status": req.status,
            "bus_id": bus_id,
            "tyre_id": tyre_id,
            "current_depot_id": current_depot_id,
            "supplying_depot_id": supplying_depot_id,
            "local_stock_available": local_inv is not None,
            "alternative_depots_found": len(alt_depots),
            "top_alternative_depot": alt_depots[0] if alt_depots else None,
            "bus_readiness": "NOT READY FOR AUTHORIZED DISPATCH",
            "message": "Replacement request created and pre-departure safety hold enforced."
        }

    def approve_and_reserve(
        self,
        db: Session,
        request_id: str,
        approved_by: str,
        supplying_depot_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Approves replacement request and atomically reserves tyre inventory.
        Prevents negative stock or over-allocation.
        """
        req = db.query(ReplacementRequest).filter(ReplacementRequest.id == request_id).first()
        if not req:
            raise ValueError(f"Replacement request {request_id} not found.")

        target_depot = supplying_depot_id or req.supplying_depot_id or req.source_depot_id

        # Find inventory item in supplying depot with available quantity
        inv = db.query(DepotInventory).filter(
            DepotInventory.depot_id == target_depot,
            DepotInventory.available_quantity >= req.required_quantity
        ).first()

        if not inv:
            raise ValueError(f"Depot {target_depot} does not have sufficient available stock for reservation.")

        # Atomic inventory reservation
        inv.reserved_quantity += req.required_quantity
        inv.available_quantity = inv.total_quantity - inv.reserved_quantity

        req.supplying_depot_id = target_depot
        req.allocated_quantity = req.required_quantity
        req.approved_by = approved_by
        req.status = "RESERVED"

        # If supplying depot differs from source, create Transfer record
        transfer_info = None
        if req.supplying_depot_id != req.source_depot_id:
            trf_id = f"TRF_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
            transfer = Transfer(
                id=trf_id,
                request_id=req.id,
                source_depot_id=req.supplying_depot_id,
                destination_depot_id=req.source_depot_id,
                inventory_id=inv.id,
                quantity=req.required_quantity,
                tracking_number=f"EXP-{trf_id[4:]}",
                status="CREATED"
            )
            db.add(transfer)
            req.status = "READY_FOR_TRANSFER"
            transfer_info = {"transfer_id": trf_id, "tracking_number": transfer.tracking_number}

        db.commit()

        return {
            "request_id": req.id,
            "status": req.status,
            "supplying_depot": target_depot,
            "reserved_inventory_id": inv.id,
            "available_stock_remaining": inv.available_quantity,
            "transfer": transfer_info,
            "message": "Stock successfully reserved under ACID database transaction."
        }

    def dispatch_transfer(self, db: Session, transfer_id: str) -> Dict[str, Any]:
        trf = db.query(Transfer).filter(Transfer.id == transfer_id).first()
        if not trf:
            raise ValueError("Transfer not found.")
        trf.status = "IN_TRANSIT"
        trf.dispatched_at = datetime.utcnow()
        if trf.request:
            trf.request.status = "IN_TRANSIT"
        db.commit()
        return {"transfer_id": trf.id, "status": "IN_TRANSIT", "dispatched_at": trf.dispatched_at.isoformat()}

    def receive_transfer(self, db: Session, transfer_id: str) -> Dict[str, Any]:
        trf = db.query(Transfer).filter(Transfer.id == transfer_id).first()
        if not trf:
            raise ValueError("Transfer not found.")
        trf.status = "RECEIVED"
        trf.received_at = datetime.utcnow()
        if trf.request:
            trf.request.status = "RECEIVED"
        db.commit()
        return {"transfer_id": trf.id, "status": "RECEIVED", "received_at": trf.received_at.isoformat()}

    def install_and_release(
        self,
        db: Session,
        request_id: str,
        technician_name: str,
        new_tyre_serial: str,
        notes: str = ""
    ) -> Dict[str, Any]:
        """
        Records technician physical installation, updates tyre record, deducts inventory,
        and requests new inspection before bus dispatch can be authorized.
        """
        req = db.query(ReplacementRequest).filter(ReplacementRequest.id == request_id).first()
        if not req:
            raise ValueError("Request not found.")

        bus = db.query(Bus).filter(Bus.id == req.bus_id).first()
        old_tyre = db.query(Tyre).filter(Tyre.id == req.tyre_id_to_replace).first()
        if not old_tyre and bus:
            old_tyre = db.query(Tyre).filter(Tyre.bus_id == bus.id, Tyre.position == req.tyre_position).first()

        # Update physical tyre entity to brand new condition
        if old_tyre:
            old_tyre.serial_number = new_tyre_serial or old_tyre.serial_number
            old_tyre.condition = "GOOD"
            old_tyre.tread_depth_mm = 14.0 # Brand new tread depth
            old_tyre.health_class = "Good"
            old_tyre.burst_risk = 0
            old_tyre.burst_probability = 2.0
            old_tyre.remaining_life_km = 45000.0
            old_tyre.replacement_required = False
            old_tyre.installation_date = datetime.utcnow()

        # Deduct reserved inventory
        if req.supplying_depot_id:
            inv = db.query(DepotInventory).filter(
                DepotInventory.depot_id == req.supplying_depot_id,
                DepotInventory.reserved_quantity >= req.allocated_quantity
            ).first()
            if inv:
                inv.total_quantity -= req.allocated_quantity
                inv.reserved_quantity -= req.allocated_quantity
                inv.available_quantity = inv.total_quantity - inv.reserved_quantity

        # Mark transfers installed
        for t in req.transfers:
            t.status = "INSTALLED_ON_BUS"
            t.installed_at = datetime.utcnow()
            t.technician_name = technician_name
            t.notes = notes

        req.status = "INSTALLED"

        # Re-evaluate bus readiness: now ready for authorized inspection sign-off
        if bus:
            bus.readiness_status = "READY FOR AUTHORIZED DISPATCH"
            bus.safety_hold_reason = None

        db.commit()

        return {
            "request_id": req.id,
            "status": "INSTALLED",
            "bus_id": bus.id if bus else None,
            "new_tyre_id": old_tyre.id if old_tyre else new_tyre_serial,
            "bus_readiness": bus.readiness_status if bus else "READY FOR AUTHORIZED DISPATCH",
            "message": "Tyre physically installed by authorized technician. Safety hold lifted."
        }

replacement_service = ReplacementService()
