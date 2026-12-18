"""
Fleet Command AI - Automated Nearby Depot Replacement Service
Provides composite safety trigger evaluation, intelligent nearby depot discovery,
mechanically compatible inventory filtering, duplicate request prevention,
and end-to-end multi-depot replacement workflow execution.
"""
from datetime import datetime
from typing import Dict, Any, List, Optional, Tuple
from sqlalchemy.orm import Session

from backend.app.models.entities import (
    Bus, Tyre, Depot, DepotInventory, ReplacementRequest, Transfer,
    Notification, AuditLog, Inspection
)
from backend.app.services.route_service import haversine_distance_km

class AutomatedDepotService:
    # Configurable safety trigger thresholds
    CRITICAL_TREAD_DEPTH_MM = 3.0
    WARNING_TREAD_DEPTH_MM = 4.5
    CRITICAL_BURST_PROBABILITY = 0.40
    CRITICAL_RUL_KM = 1200.0
    AVERAGE_LOGISTICS_SPEED_KMH = 50.0

    def evaluate_tyre_triggers(
        self,
        db: Session,
        tyre: Tyre,
        bus: Bus,
        journey_distance_km: Optional[float] = None,
        safety_reserve_km: float = 150.0
    ) -> Dict[str, Any]:
        """
        Evaluates a tyre against composite safety trigger conditions:
        1. Insufficient RUL for planned journey or below absolute minimum.
        2. High burst risk (> 40% probability or burst_risk == 1).
        3. Critical or Poor health class / health score < 40.
        4. Defective tyre classification from Computer Vision inspection.
        5. Tread depth below legal replacement limit (< 3.0 mm).
        6. Urgent or High maintenance priority.
        7. Pre-departure safety hold / dispatch hold.
        """
        triggers = []
        risk_score = 0.0

        # 1. Calibrated tread depth check
        tread = tyre.tread_depth_mm if tyre.tread_depth_mm is not None else 12.0
        if tread < self.CRITICAL_TREAD_DEPTH_MM:
            triggers.append({
                "rule": "CRITICAL_TREAD_DEPTH",
                "severity": "CRITICAL",
                "value": f"{tread:.1f} mm",
                "threshold": f"< {self.CRITICAL_TREAD_DEPTH_MM} mm",
                "description": f"Tread depth ({tread:.1f} mm) is below statutory safety minimum (3.0 mm). Immediate blowout and hydroplaning risk."
            })
            risk_score += 35.0
        elif tread < self.WARNING_TREAD_DEPTH_MM:
            triggers.append({
                "rule": "WARNING_TREAD_DEPTH",
                "severity": "HIGH",
                "value": f"{tread:.1f} mm",
                "threshold": f"< {self.WARNING_TREAD_DEPTH_MM} mm",
                "description": f"Tread depth ({tread:.1f} mm) approaching legal limit. Rapid wear acceleration under load."
            })
            risk_score += 15.0

        # 2. Burst risk check
        burst_prob = tyre.burst_probability if tyre.burst_probability is not None else 0.0
        burst_flag = tyre.burst_risk if tyre.burst_risk is not None else 0
        if burst_prob >= self.CRITICAL_BURST_PROBABILITY or burst_flag == 1:
            triggers.append({
                "rule": "CRITICAL_BURST_RISK",
                "severity": "CRITICAL",
                "value": f"{burst_prob * 100:.1f}%",
                "threshold": f">= {self.CRITICAL_BURST_PROBABILITY * 100:.0f}%",
                "description": f"XGBoost model predicts elevated burst probability ({burst_prob * 100:.1f}%) under highway thermal operating cycles."
            })
            risk_score += 30.0

        # 3. Health status check
        health_class = tyre.health_class or "Good"
        health_score = tyre.health_score if tyre.health_score is not None else 80.0
        if health_class in ["Critical", "Poor"] or health_score < 40.0:
            triggers.append({
                "rule": "HEALTH_DEGRADATION",
                "severity": "CRITICAL" if health_class == "Critical" else "HIGH",
                "value": f"{health_class} ({health_score:.1f}/100)",
                "threshold": "Critical / Poor / Score < 40",
                "description": f"Tyre health degraded to {health_class} with overall health rating {health_score:.1f}/100."
            })
            risk_score += 25.0

        # 4. Computer Vision inspection classification
        cond = (tyre.condition or "GOOD").upper()
        # Query latest inspection record if available
        latest_insp = db.query(Inspection).filter(
            Inspection.tyre_id == tyre.id
        ).order_by(Inspection.inspection_timestamp.desc()).first()
        
        is_cv_defective = (cond == "DEFECTIVE") or (latest_insp and latest_insp.classification == "DEFECTIVE")
        if is_cv_defective:
            triggers.append({
                "rule": "DEFECTIVE_CV_CLASSIFICATION",
                "severity": "CRITICAL",
                "value": "DEFECTIVE",
                "threshold": "Visible Structural Defect",
                "description": "Deep learning vision classifier detected serious visible defect (bead crack, cord exposure, sidewall bulge, or tread rupture)."
            })
            risk_score += 35.0

        # 5. RUL vs Journey requirements check
        rul_km = tyre.remaining_life_km if tyre.remaining_life_km is not None else 25000.0
        required_distance = (journey_distance_km or 0.0) + safety_reserve_km
        if journey_distance_km and rul_km < required_distance:
            triggers.append({
                "rule": "INSUFFICIENT_RUL_FOR_JOURNEY",
                "severity": "CRITICAL",
                "value": f"{rul_km:,.0f} km remaining",
                "threshold": f"Trip requires {required_distance:,.0f} km ({journey_distance_km:.0f} km + {safety_reserve_km:.0f} km reserve)",
                "description": f"Tyre RUL ({rul_km:,.0f} km) is insufficient for planned journey ({required_distance:,.0f} km required with safety reserve)."
            })
            risk_score += 30.0
        elif rul_km < self.CRITICAL_RUL_KM:
            triggers.append({
                "rule": "CRITICAL_RUL_THRESHOLD",
                "severity": "HIGH",
                "value": f"{rul_km:,.0f} km remaining",
                "threshold": f"< {self.CRITICAL_RUL_KM:,.0f} km",
                "description": f"Tyre has only {rul_km:,.0f} km remaining life regardless of journey."
            })
            risk_score += 20.0

        # 6. Maintenance priority check
        maint_priority = tyre.maintenance_priority or "Low"
        if maint_priority in ["Urgent", "High"]:
            triggers.append({
                "rule": "HIGH_MAINTENANCE_PRIORITY",
                "severity": "HIGH" if maint_priority == "Urgent" else "MEDIUM",
                "value": maint_priority,
                "threshold": "Urgent / High",
                "description": f"LightGBM maintenance scheduler tagged tyre priority as {maint_priority}."
            })
            risk_score += 15.0

        # 7. Bus safety hold status
        if bus and bus.readiness_status in ["NOT READY (SAFETY HOLD)", "NOT READY FOR AUTHORIZED DISPATCH"]:
            triggers.append({
                "rule": "JOURNEY_SAFETY_HOLD",
                "severity": "HIGH",
                "value": bus.readiness_status,
                "threshold": "Safety Hold Active",
                "description": f"Bus {bus.id} is currently under Pre-Departure Safety Hold."
            })
            risk_score += 10.0

        # Determine overall replacement requirement and priority
        is_replacement_required = len(triggers) > 0 and (
            any(t["severity"] == "CRITICAL" for t in triggers) or
            len(triggers) >= 2 or
            tread < self.CRITICAL_TREAD_DEPTH_MM or
            burst_prob >= self.CRITICAL_BURST_PROBABILITY
        )

        composite_risk_score = min(100.0, risk_score)
        if any(t["severity"] == "CRITICAL" for t in triggers) or composite_risk_score >= 60.0:
            alert_priority = "CRITICAL"
        elif composite_risk_score >= 35.0:
            alert_priority = "HIGH"
        elif composite_risk_score >= 15.0:
            alert_priority = "MEDIUM"
        else:
            alert_priority = "LOW"

        summary_reason = "; ".join([t["description"] for t in triggers]) if triggers else "Normal wear within operational limits."

        return {
            "is_replacement_required": is_replacement_required,
            "triggers_met": triggers,
            "triggers_count": len(triggers),
            "composite_risk_score": round(composite_risk_score, 1),
            "alert_priority": alert_priority,
            "summary_reason": summary_reason,
            "current_metrics": {
                "tread_depth_mm": tread,
                "burst_probability": burst_prob,
                "health_class": health_class,
                "health_score": health_score,
                "remaining_life_km": rul_km,
                "maintenance_priority": maint_priority,
                "condition": cond
            }
        }

    def discover_nearby_compatible_depots(
        self,
        db: Session,
        current_depot_id: Optional[str],
        required_tyre_size: str,
        required_tyre_type: Optional[str] = None,
        wheel_position: Optional[str] = None,
        bus_latitude: Optional[float] = None,
        bus_longitude: Optional[float] = None,
        search_radius_km: float = 600.0
    ) -> Dict[str, Any]:
        """
        Discovers all state depots within search radius, checks available compatible stock,
        and ranks depots by proximity, stock availability, and transfer feasibility.
        """
        # Determine origin coordinates
        origin_lat = bus_latitude
        origin_lng = bus_longitude
        source_depot = None

        if current_depot_id:
            source_depot = db.query(Depot).filter(Depot.id == current_depot_id).first()
            if source_depot and (origin_lat is None or origin_lng is None):
                origin_lat = source_depot.latitude
                origin_lng = source_depot.longitude

        if origin_lat is None or origin_lng is None:
            # Fallback to Chennai Central
            origin_lat = 13.0827
            origin_lng = 80.2707

        all_depots = db.query(Depot).filter(Depot.operating_status == "ACTIVE").all()
        ranked_depots = []
        total_compatible_units_statewide = 0

        for dep in all_depots:
            dist_km = haversine_distance_km(origin_lat, origin_lng, dep.latitude, dep.longitude)
            is_local = (dep.id == current_depot_id) or (dist_km < 5.0)

            # Query matching inventory
            inv_query = db.query(DepotInventory).filter(
                DepotInventory.depot_id == dep.id,
                DepotInventory.tyre_size == required_tyre_size,
                DepotInventory.available_quantity > 0
            )

            if required_tyre_type:
                inv_query = inv_query.filter(DepotInventory.tyre_type.ilike(f"%{required_tyre_type}%"))

            matching_inv = inv_query.all()
            available_qty = sum(inv.available_quantity for inv in matching_inv)
            total_compatible_units_statewide += available_qty

            est_transfer_hours = 0.0 if is_local else round(max(0.5, dist_km / self.AVERAGE_LOGISTICS_SPEED_KMH), 1)

            # Rationale explanation
            if is_local:
                if available_qty > 0:
                    rationale = f"Current depot has {available_qty} matching {required_tyre_size} tyres in stock. Immediate on-site installation feasible (0 km transfer)."
                else:
                    rationale = f"Current depot has 0 units of {required_tyre_size} available. Inter-depot stock transfer required."
            else:
                if available_qty > 0:
                    rationale = f"{dep.name} is {dist_km:.1f} km away with {available_qty} compatible tyres in stock. Estimated road transfer time: {est_transfer_hours} hrs."
                else:
                    rationale = f"{dep.name} is {dist_km:.1f} km away but has 0 units of {required_tyre_size}."

            ranked_depots.append({
                "depot_id": dep.id,
                "depot_name": dep.name,
                "address": dep.address,
                "latitude": dep.latitude,
                "longitude": dep.longitude,
                "contact_number": dep.contact_number,
                "manager_name": dep.manager_name,
                "is_local_depot": is_local,
                "distance_km": round(dist_km, 1),
                "estimated_transfer_hours": est_transfer_hours,
                "compatible_stock_available": available_qty,
                "inventory_items": [
                    {
                        "inventory_id": inv.id,
                        "brand": inv.tyre_brand,
                        "model": inv.tyre_model,
                        "size": inv.tyre_size,
                        "type": inv.tyre_type,
                        "condition": inv.condition,
                        "available_quantity": inv.available_quantity
                    } for inv in matching_inv
                ],
                "rationale": rationale,
                "is_transfer_feasible": (available_qty > 0) and (dist_km <= search_radius_km)
            })

        # Sorting: Depots with stock first, then local depot, then closest distance
        def sort_key(d):
            has_stock = 1 if d["compatible_stock_available"] > 0 else 0
            is_local = 1 if d["is_local_depot"] else 0
            # Higher has_stock (-has_stock), then higher is_local (-is_local), then lower distance
            return (-has_stock, -is_local, d["distance_km"])

        ranked_depots.sort(key=sort_key)

        # Assign ranks
        for idx, d in enumerate(ranked_depots, 1):
            d["recommendation_rank"] = idx

        # Identify top recommendation
        top_recommended = None
        compatible_with_stock = [d for d in ranked_depots if d["compatible_stock_available"] > 0]
        if compatible_with_stock:
            top_recommended = compatible_with_stock[0]

        has_fleet_shortage = (total_compatible_units_statewide == 0)

        return {
            "source_depot_id": current_depot_id,
            "required_tyre_size": required_tyre_size,
            "origin_coordinates": {"latitude": origin_lat, "longitude": origin_lng},
            "top_recommended_depot": top_recommended,
            "all_depots_ranked": ranked_depots,
            "compatible_depots_count": len(compatible_with_stock),
            "total_compatible_stock_statewide": total_compatible_units_statewide,
            "fleet_shortage_detected": has_fleet_shortage,
            "shortage_advisory": (
                "CRITICAL FLEET SHORTAGE: No mechanically compatible tyres in stock across any state depot. Pre-departure dispatch hold strictly enforced."
                if has_fleet_shortage else None
            )
        }

    def check_active_replacement_request(
        self,
        db: Session,
        bus_id: str,
        tyre_id: str
    ) -> Optional[ReplacementRequest]:
        """
        Prevents duplicate requests: Checks if an active or pending replacement request
        already exists for this bus and tyre.
        """
        active_statuses = [
            "CREATED", "PENDING_APPROVAL", "APPROVED", "RESERVED",
            "READY_FOR_TRANSFER", "IN_TRANSIT", "RECEIVED",
            "ALLOCATED_TO_BUS", "REPLACEMENT_IN_PROGRESS"
        ]
        return db.query(ReplacementRequest).filter(
            ReplacementRequest.bus_id == bus_id,
            ReplacementRequest.tyre_id_to_replace == tyre_id,
            ReplacementRequest.status.in_(active_statuses)
        ).first()

    def auto_evaluate_and_create_request(
        self,
        db: Session,
        bus_id: str,
        tyre_id: str,
        requested_by: str = "Automated Fleet Safety Engine",
        journey_source: Optional[str] = None,
        journey_destination: Optional[str] = None,
        journey_distance_km: Optional[float] = None
    ) -> Dict[str, Any]:
        """
        Complete end-to-end automated replacement execution:
        1. Evaluates composite triggers.
        2. If replacement is needed, checks for duplicate active requests.
        3. Discovers nearest compatible depots with stock.
        4. Auto-generates replacement request, updates bus readiness to NOT READY,
           flags tyre replacement required, and sends high-priority notification.
        """
        bus = db.query(Bus).filter(Bus.id == bus_id).first()
        tyre = db.query(Tyre).filter(Tyre.id == tyre_id).first()

        if not tyre:
            raise ValueError(f"Tyre {tyre_id} not found.")

        # 1. Evaluate triggers
        trigger_eval = self.evaluate_tyre_triggers(
            db=db,
            tyre=tyre,
            bus=bus,
            journey_distance_km=journey_distance_km
        )

        if not trigger_eval["is_replacement_required"]:
            return {
                "replacement_required": False,
                "message": "Tyre condition is within acceptable safety parameters. No replacement required.",
                "evaluation": trigger_eval
            }

        # 2. Check for duplicate active request
        existing_req = self.check_active_replacement_request(db, bus_id, tyre_id)
        if existing_req:
            return {
                "replacement_required": True,
                "is_duplicate": True,
                "existing_request_id": existing_req.id,
                "status": existing_req.status,
                "message": f"Active replacement request {existing_req.id} is already in progress for tyre {tyre_id} ({existing_req.tyre_position}).",
                "evaluation": trigger_eval
            }

        # 3. Discover nearby compatible depots
        current_depot_id = bus.current_depot_id if bus else "DEPOT_CHENNAI"
        required_size = tyre.size or "295/80 R22.5"
        depot_eval = self.discover_nearby_compatible_depots(
            db=db,
            current_depot_id=current_depot_id,
            required_tyre_size=required_size
        )

        top_depot = depot_eval["top_recommended_depot"]
        supplying_depot_id = top_depot["depot_id"] if top_depot else None
        dist_to_depot = top_depot["distance_km"] if top_depot else 0.0
        est_transfer_hrs = top_depot["estimated_transfer_hours"] if top_depot else 0.0

        # Initial request status:
        # If local depot has stock -> CREATED
        # If alternative depot has stock -> PENDING_APPROVAL
        # If no depot has stock -> FLEET_SHORTAGE_HOLD
        if depot_eval["fleet_shortage_detected"]:
            req_status = "FLEET_SHORTAGE_HOLD"
        elif top_depot and top_depot["is_local_depot"]:
            req_status = "CREATED"
        else:
            req_status = "PENDING_APPROVAL"

        # 4. Generate ReplacementRequest record
        req_id = f"REQ_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{bus_id[-4:]}_{tyre.position}"
        req = ReplacementRequest(
            id=req_id,
            source_depot_id=current_depot_id,
            supplying_depot_id=supplying_depot_id,
            bus_id=bus_id,
            tyre_id_to_replace=tyre_id,
            tyre_position=tyre.position,
            required_specs=f"{required_size} Radial",
            required_quantity=1,
            allocated_quantity=0,
            reason=trigger_eval["summary_reason"],
            risk_level=trigger_eval["alert_priority"],
            priority="EMERGENCY" if trigger_eval["alert_priority"] == "CRITICAL" else "HIGH",
            journey_source=journey_source or "Chennai",
            journey_destination=journey_destination or "Coimbatore",
            journey_distance_km=journey_distance_km or 500.0,
            status=req_status,
            trigger_conditions=trigger_eval["triggers_met"],
            recommended_depot_distance_km=dist_to_depot,
            estimated_transfer_hours=est_transfer_hrs,
            requested_by=requested_by
        )
        db.add(req)

        # 5. Place Bus on Safety Hold & Flag Tyre
        if bus:
            bus.readiness_status = "NOT READY FOR AUTHORIZED DISPATCH"
            bus.safety_hold_reason = f"Safety Hold: Active replacement request {req_id} for tyre {tyre_id} ({tyre.position}). {trigger_eval['summary_reason']}"

        tyre.replacement_required = True

        # 6. Generate Notification & Audit Log
        alert_title = f"🚨 {trigger_eval['alert_priority']} ALERT: Tyre Replacement Requisition {req_id}"
        alert_msg = (
            f"Bus {bus_id} ({tyre.position}) placed on Pre-Departure Hold. "
            f"Reason: {trigger_eval['summary_reason']}. "
            f"Recommended Depot: {top_depot['depot_name'] if top_depot else 'NONE (CRITICAL SHORTAGE)'} "
            f"({dist_to_depot} km, Est. {est_transfer_hrs} hrs)."
        )
        notif = Notification(
            title=alert_title,
            message=alert_msg,
            category="STOCK_SHORTAGE" if depot_eval["fleet_shortage_detected"] else "REPLACEMENT_REQUEST",
            priority=trigger_eval["alert_priority"],
            related_entity_type="REPLACEMENT_REQUEST",
            related_entity_id=req_id
        )
        db.add(notif)

        audit = AuditLog(
            action="AUTO_REPLACEMENT_REQUEST_CREATED",
            performed_by=requested_by,
            entity_type="REPLACEMENT_REQUEST",
            entity_id=req_id,
            details={
                "bus_id": bus_id,
                "tyre_id": tyre_id,
                "triggers_count": trigger_eval["triggers_count"],
                "supplying_depot_id": supplying_depot_id,
                "initial_status": req_status
            }
        )
        db.add(audit)
        db.commit()
        db.refresh(req)

        return {
            "replacement_required": True,
            "is_duplicate": False,
            "request_id": req.id,
            "status": req.status,
            "bus_id": bus_id,
            "tyre_id": tyre_id,
            "tyre_position": tyre.position,
            "risk_level": req.risk_level,
            "priority": req.priority,
            "reason": req.reason,
            "recommended_depot": top_depot,
            "all_compatible_depots": depot_eval["all_depots_ranked"][:4],
            "fleet_shortage_detected": depot_eval["fleet_shortage_detected"],
            "bus_readiness": bus.readiness_status if bus else "NOT READY FOR AUTHORIZED DISPATCH",
            "message": f"Automated replacement request {req.id} created successfully and bus placed on pre-departure hold."
        }

automated_depot_service = AutomatedDepotService()
