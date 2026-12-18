"""
Fleet Command AI - Journey Feasibility & Safety Assessment Engine
Evaluates bus readiness before departure against planned route distance,
tyre conditions across all positions, safety reserves, and ambient risks.
"""
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from backend.app.core.config import settings
from backend.app.services.route_service import route_service, haversine_distance_km
from backend.app.models.entities import Bus, Tyre, Depot, DepotInventory

class JourneyFeasibilityEngine:
    def __init__(self):
        self.default_safety_reserve_km = settings.DEFAULT_SAFETY_RESERVE_KM # 150 km
        self.critical_tread_mm = settings.CRITICAL_TREAD_DEPTH_MM # 3.0 mm
        self.warning_tread_mm = settings.WARNING_TREAD_DEPTH_MM # 5.0 mm

    def assess_journey(
        self,
        bus_id: str,
        source: str,
        destination: str,
        tyres_data: List[Dict[str, Any]],
        passenger_load: int = 40,
        weather: str = "Sunny",
        ambient_temp_c: float = 34.0,
        road_type: str = "National Highway",
        road_roughness_index: float = 2.4,
        safety_reserve_km: float = None
    ) -> Dict[str, Any]:
        """
        Assesses journey feasibility and enforces strict pre-departure safety holds.
        """
        reserve_km = safety_reserve_km if safety_reserve_km is not None else self.default_safety_reserve_km
        route_info = route_service.calculate_route(source, destination)
        route_distance_km = float(route_info["distance_km"])
        duration_hours = float(route_info["duration_hours"])

        tyre_assessments = []
        critical_issues = []
        warning_issues = []
        worst_risk_level = "LOW"
        bus_blocked = False

        for tyre in tyres_data:
            pos = tyre.get("position", "FL")
            t_id = tyre.get("id", f"T_{bus_id}_{pos}")
            rul_km = float(tyre.get("remaining_useful_life_km", 25000.0))
            tread_mm = float(tyre.get("tread_depth_mm", 8.0))
            burst_risk = int(tyre.get("burst_risk", 0))
            burst_prob = float(tyre.get("burst_probability", 5.0))
            cv_class = tyre.get("classification", "GOOD")
            condition = tyre.get("condition", "GOOD")

            # Feasibility calculation
            required_distance = route_distance_km + reserve_km
            remaining_after_journey = round(rul_km - required_distance, 1)

            t_status = "SAFE"
            reasons = []

            # 1. Defective CV Classification or Critical Burst Risk
            if cv_class == "DEFECTIVE" or condition == "DEFECTIVE":
                t_status = "CRITICAL DEFECT"
                bus_blocked = True
                reasons.append(f"Visual inspection flagged DEFECTIVE on position {pos}")
                critical_issues.append(f"Position {pos} ({t_id}): Visual inspection indicates severe structural damage.")

            if burst_risk == 1 or burst_prob >= 40.0:
                t_status = "BURST RISK HAZARD"
                bus_blocked = True
                reasons.append(f"ML burst risk prediction is {burst_prob}% (threshold: 40%)")
                critical_issues.append(f"Position {pos} ({t_id}): High probability of thermal burst.")

            # 2. Critical Tread Depth
            if tread_mm <= self.critical_tread_mm:
                t_status = "CRITICAL TREAD WEAR"
                bus_blocked = True
                reasons.append(f"Tread depth {tread_mm}mm is below legal safety minimum ({self.critical_tread_mm}mm)")
                critical_issues.append(f"Position {pos} ({t_id}): Tread depth below safety threshold.")

            # 3. Insufficient RUL for planned journey + safety reserve
            if remaining_after_journey < 0:
                t_status = "INSUFFICIENT RUL"
                bus_blocked = True
                reasons.append(f"Predicted RUL ({rul_km}km) is less than trip distance ({route_distance_km}km) + reserve ({reserve_km}km)")
                critical_issues.append(f"Position {pos} ({t_id}): Tyre life will expire during journey (Deficit: {abs(remaining_after_journey)}km).")

            # 4. Warnings
            elif tread_mm <= self.warning_tread_mm:
                if t_status == "SAFE":
                    t_status = "WARNING (WEAR)"
                warning_issues.append(f"Position {pos}: Tread depth {tread_mm}mm approaching minimum threshold.")

            tyre_assessments.append({
                "tyre_id": t_id,
                "position": pos,
                "classification": cv_class,
                "tread_depth_mm": tread_mm,
                "remaining_useful_life_km": rul_km,
                "required_journey_distance_km": route_distance_km,
                "safety_reserve_km": reserve_km,
                "remaining_life_after_journey_km": remaining_after_journey,
                "burst_risk": burst_risk,
                "burst_probability": burst_prob,
                "assessment_status": t_status,
                "issues": reasons,
                "replacement_required": (t_status in ["CRITICAL DEFECT", "BURST RISK HAZARD", "CRITICAL TREAD WEAR", "INSUFFICIENT RUL"])
            })

        # Calculate Overall Bus Readiness
        if bus_blocked:
            readiness_status = "NOT READY FOR AUTHORIZED DISPATCH"
            recommendation = "DISPATCH BLOCKED: Critical tyre defects or insufficient useful life detected. Immediate replacement required before release."
            worst_risk_level = "CRITICAL"
        elif len(warning_issues) > 0:
            readiness_status = "READY AFTER INSPECTION"
            recommendation = "DISPATCH CONDITIONAL: Bus may proceed only after an authorized technician conducts an in-person physical inspection."
            worst_risk_level = "HIGH"
        else:
            readiness_status = "READY FOR AUTHORIZED DISPATCH"
            recommendation = "All 6 tyres meet roadworthiness requirements. Ready for authorized technician release."
            worst_risk_level = "LOW"

        # Environmental & Road Stress Score (0 to 100)
        temp_factor = min(35.0, max(0.0, (ambient_temp_c - 25.0) * 2.0))
        roughness_factor = min(35.0, road_roughness_index * 8.0)
        load_factor = min(30.0, (passenger_load / 55.0) * 25.0)
        route_stress_score = round(temp_factor + roughness_factor + load_factor, 1)

        return {
            "bus_id": bus_id,
            "source": source,
            "destination": destination,
            "route_distance_km": route_distance_km,
            "estimated_duration_hours": duration_hours,
            "route_polyline": route_info["polyline"],
            "route_provider": route_info["provider"],
            "safety_reserve_km": reserve_km,
            "readiness_status": readiness_status,
            "overall_risk_level": worst_risk_level,
            "route_stress_score": route_stress_score,
            "dispatch_blocked": bus_blocked,
            "critical_issues": critical_issues,
            "warning_issues": warning_issues,
            "recommendation": recommendation,
            "tyre_assessments": tyre_assessments
        }

    def calculate_multi_trip_distance(
        self,
        source: str,
        destination: str,
        round_trips: int = 1,
        one_way_trips: int = 0,
        operating_days: int = 1,
        additional_km: float = 0.0
    ) -> Dict[str, Any]:
        """
        Calculates accurate highway multi-trip journey distances, return distance,
        estimated durations, and cumulative operational kilometer requirements.
        """
        route_info = route_service.calculate_route(source, destination)
        one_way_km = float(route_info.get("distance_km", 460.0))
        return_km = one_way_km
        one_way_duration_h = float(route_info.get("duration_hours", 7.5))

        total_trips_count = (round_trips * 2) + one_way_trips
        total_planned_km = round((one_way_km * 2 * round_trips) + (one_way_km * one_way_trips) + additional_km, 1)
        total_driving_hours = round((one_way_duration_h * 2 * round_trips) + (one_way_duration_h * one_way_trips), 1)

        return {
            "source": source,
            "destination": destination,
            "one_way_distance_km": round(one_way_km, 1),
            "return_distance_km": round(return_km, 1),
            "estimated_one_way_hours": round(one_way_duration_h, 1),
            "round_trips_count": round_trips,
            "one_way_trips_count": one_way_trips,
            "total_trips_count": total_trips_count,
            "operating_days": operating_days,
            "additional_depot_km": round(additional_km, 1),
            "total_planned_distance_km": total_planned_km,
            "total_estimated_driving_hours": total_driving_hours,
            "route_provider": route_info.get("provider", "OpenStreetMap / Leaflet Engine")
        }

    def recommend_tyres_for_multi_trip(
        self,
        db: Session,
        bus_id: str,
        source: str = "Chennai",
        destination: str = "Madurai",
        round_trips: int = 3,
        one_way_trips: int = 0,
        operating_days: int = 3,
        additional_km: float = 0.0,
        safety_reserve_km: float = 300.0,
        tyre_config: str = "6-tyre" # "4-tyre" or "6-tyre"
    ) -> Dict[str, Any]:
        """
        Intelligent journey planning allocation engine.
        Retrieves actual tyres from the depot database, compares individual tyre RUL
        against cumulative multi-trip distance, applies anti-rollover steer rules,
        enforces rear dual-wheel pairing matching, and recommends optimal allocations.
        """
        # 1. Calculate multi-trip distance
        dist_meta = self.calculate_multi_trip_distance(
            source=source,
            destination=destination,
            round_trips=round_trips,
            one_way_trips=one_way_trips,
            operating_days=operating_days,
            additional_km=additional_km
        )
        total_planned_km = dist_meta["total_planned_distance_km"]
        required_life_km = total_planned_km + safety_reserve_km

        # 2. Fetch Bus and Depot
        bus = db.query(Bus).filter(Bus.id == bus_id).first()
        if not bus:
            bus_type = "Volvo AC"
            current_depot_id = "DEPOT_CHENNAI"
        else:
            bus_type = bus.bus_type
            current_depot_id = bus.current_depot_id or "DEPOT_CHENNAI"

        # 3. Target tyre positions based on configuration
        if tyre_config == "4-tyre":
            target_positions = ["FL", "FR", "RL", "RR"]
        else:
            target_positions = ["FL", "FR", "RLI", "RLO", "RRI", "RRO"]

        # 4. Fetch currently installed tyres on this bus
        installed_tyres = db.query(Tyre).filter(Tyre.bus_id == bus_id).all()
        installed_map = {t.position: t for t in installed_tyres}

        # 5. Fetch available depot inventory (stock items at current depot)
        local_inventory = db.query(DepotInventory).filter(
            DepotInventory.depot_id == current_depot_id,
            DepotInventory.available_quantity > 0
        ).all()

        # Find nearby alternative depots in case of local stock shortage
        all_depots = db.query(Depot).all()
        current_depot = db.query(Depot).filter(Depot.id == current_depot_id).first()
        nearby_depots = []
        if current_depot:
            for dep in all_depots:
                if dep.id != current_depot_id:
                    d_km = haversine_distance_km(current_depot.latitude, current_depot.longitude, dep.latitude, dep.longitude)
                    # Check available stock at nearby depot
                    alt_stock = db.query(DepotInventory).filter(
                        DepotInventory.depot_id == dep.id,
                        DepotInventory.available_quantity > 0
                    ).all()
                    tot_alt_avail = sum(s.available_quantity for s in alt_stock)
                    nearby_depots.append({
                        "depot_id": dep.id,
                        "depot_name": dep.name,
                        "distance_km": round(d_km, 1),
                        "available_tyres_count": tot_alt_avail
                    })
            nearby_depots.sort(key=lambda x: x["distance_km"])

        # 6. Evaluate Each Position
        position_allocations = []
        critical_holds = []
        replacement_needed_count = 0
        weakest_margin_km = float('inf')
        weakest_tyre_info = None

        # Track inventory consumption
        consumed_stock_count = 0
        total_local_available_stock = sum(inv.available_quantity for inv in local_inventory)

        for pos in target_positions:
            is_steer_axle = pos in ["FL", "FR"]
            installed = installed_map.get(pos)

            # Check suitability of currently installed tyre
            current_suitable = False
            unsuitable_reasons = []

            if installed:
                rul = float(installed.remaining_life_km or 0.0)
                tread_depth = float(installed.tread_depth_mm or 0.0)
                burst_prob = float(installed.burst_probability or 0.0)
                is_defective = (installed.condition == "DEFECTIVE") or (installed.burst_risk == 1)

                if is_defective:
                    unsuitable_reasons.append("Structural defects / elevated burst risk detected on casing.")
                if tread_depth < self.critical_tread_mm:
                    unsuitable_reasons.append(f"Tread depth ({tread_depth} mm) below critical legal limit (3.0 mm).")
                if rul < required_life_km:
                    unsuitable_reasons.append(f"Insufficient RUL ({rul} km vs required {round(required_life_km)} km).")
                if is_steer_axle and (tread_depth < 6.0 or burst_prob > 15.0):
                    unsuitable_reasons.append("Steer axle (FL/FR) safety policy requires tread >= 6.0 mm & burst risk < 15%.")

                current_suitable = (len(unsuitable_reasons) == 0)
            else:
                unsuitable_reasons.append("No tyre currently installed at this wheel position.")

            # Allocation decision for this position
            if current_suitable and installed:
                rem_margin = round(installed.remaining_life_km - total_planned_km, 1)
                alloc = {
                    "position": pos,
                    "axle_type": "Steer Axle" if is_steer_axle else "Drive Axle",
                    "status": "APPROVED",
                    "action_required": "KEEP_INSTALLED",
                    "recommended_tyre_id": installed.id,
                    "brand": installed.brand or "Apollo",
                    "model": installed.model or "EnduRace RA",
                    "size": installed.size or "295/80 R22.5",
                    "current_tread_depth_mm": installed.tread_depth_mm,
                    "estimated_rul_km": installed.remaining_life_km,
                    "remaining_safety_margin_km": rem_margin,
                    "burst_probability": installed.burst_probability,
                    "health_score": installed.health_score,
                    "justification": f"Installed tyre clears full {round(total_planned_km)} km journey with {rem_margin} km surplus reserve. Anti-rollover steer requirements satisfied."
                }
                if rem_margin < weakest_margin_km:
                    weakest_margin_km = rem_margin
                    weakest_tyre_info = alloc
            else:
                replacement_needed_count += 1
                # Try to assign from local depot inventory
                stock_item = None
                for inv in local_inventory:
                    if inv.available_quantity > 0:
                        stock_item = inv
                        break

                if stock_item and total_local_available_stock > consumed_stock_count:
                    consumed_stock_count += 1
                    est_stock_rul = 55000.0 if is_steer_axle else 48000.0
                    rem_margin = round(est_stock_rul - total_planned_km, 1)
                    alloc = {
                        "position": pos,
                        "axle_type": "Steer Axle" if is_steer_axle else "Drive Axle",
                        "status": "REPLACEMENT_RECOMMENDED",
                        "action_required": "INSTALL_FROM_DEPOT_STOCK",
                        "recommended_tyre_id": f"STOCK_{current_depot_id}_{stock_item.tyre_brand[:3].upper()}_{pos}",
                        "brand": stock_item.tyre_brand,
                        "model": stock_item.tyre_model,
                        "size": stock_item.tyre_size,
                        "current_tread_depth_mm": 13.5,
                        "estimated_rul_km": est_stock_rul,
                        "remaining_safety_margin_km": rem_margin,
                        "burst_probability": 1.2,
                        "health_score": 98.0,
                        "justification": f"Current tyre unfit ({'; '.join(unsuitable_reasons)}). Replaced with new {stock_item.tyre_brand} {stock_item.tyre_model} from {current_depot_id} inventory."
                    }
                else:
                    # Local stock shortage -> suggest nearby depot transfer
                    best_alt_depot = nearby_depots[0] if nearby_depots else {"depot_name": "Regional Hub", "distance_km": 45.0}
                    alloc = {
                        "position": pos,
                        "axle_type": "Steer Axle" if is_steer_axle else "Drive Axle",
                        "status": "STOCK_SHORTAGE_HOLD",
                        "action_required": "INTER_DEPOT_TRANSFER_REQUIRED",
                        "recommended_tyre_id": f"REQ_TRANSFER_{pos}",
                        "brand": "Standard Fleet Radial",
                        "model": "295/80 R22.5",
                        "size": "295/80 R22.5",
                        "current_tread_depth_mm": None,
                        "estimated_rul_km": 0.0,
                        "remaining_safety_margin_km": -total_planned_km,
                        "burst_probability": None,
                        "health_score": None,
                        "justification": f"Current tyre unfit ({'; '.join(unsuitable_reasons)}). Local stock depleted. Request expedited transfer from {best_alt_depot['depot_name']} ({best_alt_depot['distance_km']} km away)."
                    }
                    critical_holds.append(f"Position {pos}: Stock unavailable at {current_depot_id}. Transfer required from {best_alt_depot['depot_name']}.")

            position_allocations.append(alloc)

        # 7. Check Dual-Wheel Pairing Compatibility for 6-Tyre Configurations
        dual_wheel_checks = []
        if tyre_config == "6-tyre":
            # Check Left Dual (RLI and RLO)
            alloc_rli = next((a for a in position_allocations if a["position"] == "RLI"), None)
            alloc_rlo = next((a for a in position_allocations if a["position"] == "RLO"), None)
            if alloc_rli and alloc_rlo and alloc_rli["current_tread_depth_mm"] and alloc_rlo["current_tread_depth_mm"]:
                diff_left = round(abs(alloc_rli["current_tread_depth_mm"] - alloc_rlo["current_tread_depth_mm"]), 2)
                pair_ok = diff_left <= 1.5
                dual_wheel_checks.append({
                    "dual_pair": "Rear Left Dual (RLI + RLO)",
                    "inner_depth_mm": alloc_rli["current_tread_depth_mm"],
                    "outer_depth_mm": alloc_rlo["current_tread_depth_mm"],
                    "depth_difference_mm": diff_left,
                    "pairing_status": "MATCHED" if pair_ok else "DIAMETER_MISMATCH_WARNING",
                    "recommendation": "Optimal load distribution across paired wheels." if pair_ok else f"Difference ({diff_left} mm) exceeds 1.5 mm tolerance. Rotate paired tyres to prevent larger tyre thermal overload."
                })

            # Check Right Dual (RRI and RRO)
            alloc_rri = next((a for a in position_allocations if a["position"] == "RRI"), None)
            alloc_rro = next((a for a in position_allocations if a["position"] == "RRO"), None)
            if alloc_rri and alloc_rro and alloc_rri["current_tread_depth_mm"] and alloc_rro["current_tread_depth_mm"]:
                diff_right = round(abs(alloc_rri["current_tread_depth_mm"] - alloc_rro["current_tread_depth_mm"]), 2)
                pair_ok = diff_right <= 1.5
                dual_wheel_checks.append({
                    "dual_pair": "Rear Right Dual (RRI + RRO)",
                    "inner_depth_mm": alloc_rri["current_tread_depth_mm"],
                    "outer_depth_mm": alloc_rro["current_tread_depth_mm"],
                    "depth_difference_mm": diff_right,
                    "pairing_status": "MATCHED" if pair_ok else "DIAMETER_MISMATCH_WARNING",
                    "recommendation": "Optimal load distribution across paired wheels." if pair_ok else f"Difference ({diff_right} mm) exceeds 1.5 mm tolerance. Rotate paired tyres to prevent larger tyre thermal overload."
                })

        # 8. Determine Overall Feasibility Verdict
        if len(critical_holds) > 0:
            overall_status = "DISPATCH HOLD"
            summary_message = f"DISPATCH BLOCKED: {'; '.join(critical_holds)}"
            is_ready = False
        elif replacement_needed_count > 0:
            overall_status = "TYRE REPLACEMENT REQUIRED"
            summary_message = f"{replacement_needed_count} tyre(s) require replacement from depot inventory before commencing the {round(total_planned_km)} km schedule."
            is_ready = False
        elif any(c["pairing_status"] != "MATCHED" for c in dual_wheel_checks):
            overall_status = "SUITABLE AFTER INSPECTION"
            summary_message = f"Tyres have sufficient RUL for {round(total_planned_km)} km, but dual-wheel pairing diameter mismatch requires workshop verification."
            is_ready = True
        else:
            overall_status = "SUITABLE FOR AUTHORISED DISPATCH REVIEW"
            summary_message = f"All tyre positions clear the complete {dist_meta['total_trips_count']}-trip schedule ({round(total_planned_km)} km) with robust safety reserves."
            is_ready = True

        return {
            "bus_id": bus_id,
            "bus_type": bus_type,
            "current_depot_id": current_depot_id,
            "tyre_configuration": tyre_config,
            "multi_trip_distance_meta": dist_meta,
            "safety_reserve_km": safety_reserve_km,
            "required_life_km": required_life_km,
            "overall_feasibility_status": overall_status,
            "is_authorized_ready": is_ready,
            "summary_recommendation": summary_message,
            "weakest_tyre_assessment": weakest_tyre_info,
            "position_allocations": position_allocations,
            "dual_wheel_pairing_analysis": dual_wheel_checks,
            "depot_stock_summary": {
                "depot_id": current_depot_id,
                "local_available_stock_count": total_local_available_stock,
                "replacement_consumed_count": consumed_stock_count,
                "remaining_depot_stock": max(0, total_local_available_stock - consumed_stock_count),
                "nearby_alternative_depots": nearby_depots[:3]
            }
        }

    def plan_festival_fleet(
        self,
        db: Session,
        festival_name: str = "Pongal Festival Special Operations",
        start_date: str = "2026-01-14",
        end_date: str = "2026-01-18",
        bus_schedules: List[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Part 3: Festival Period Multi-Bus Planning & Fleet Readiness Dashboard.
        Evaluates variable multi-trip distances per bus, computes overall fleet tyre
        demand, local depot stock balance, and coordinates inter-depot stock transfers.
        """
        if not bus_schedules:
            # Default representative festival fleet schedule
            bus_schedules = [
                {"bus_id": "BUS_0001", "source": "Chennai", "destination": "Madurai", "round_trips": 3, "additional_km": 50},
                {"bus_id": "BUS_0002", "source": "Chennai", "destination": "Coimbatore", "round_trips": 4, "additional_km": 80},
                {"bus_id": "BUS_0003", "source": "Coimbatore", "destination": "Salem", "round_trips": 5, "additional_km": 40},
                {"bus_id": "BUS_0042", "source": "Chennai", "destination": "Madurai", "round_trips": 2, "additional_km": 0}
            ]

        total_buses = len(bus_schedules)
        total_fleet_km = 0.0
        total_planned_trips = 0
        ready_buses = 0
        buses_needing_replacement = 0
        buses_on_hold = 0
        total_tyres_needed = 0

        bus_evaluations = []

        for b_item in bus_schedules:
            b_id = b_item.get("bus_id", "BUS_0001")
            src = b_item.get("source", "Chennai")
            dst = b_item.get("destination", "Madurai")
            r_trips = int(b_item.get("round_trips", 2))
            add_km = float(b_item.get("additional_km", 0.0))

            res = self.recommend_tyres_for_multi_trip(
                db=db,
                bus_id=b_id,
                source=src,
                destination=dst,
                round_trips=r_trips,
                additional_km=add_km,
                safety_reserve_km=250.0,
                tyre_config="6-tyre"
            )

            b_km = res["multi_trip_distance_meta"]["total_planned_distance_km"]
            total_fleet_km += b_km
            total_planned_trips += res["multi_trip_distance_meta"]["total_trips_count"]

            repl_count = sum(1 for a in res["position_allocations"] if a["action_required"] != "KEEP_INSTALLED")
            total_tyres_needed += repl_count

            if res["overall_feasibility_status"] == "SUITABLE FOR AUTHORISED DISPATCH REVIEW":
                ready_buses += 1
            elif res["overall_feasibility_status"] == "DISPATCH HOLD":
                buses_on_hold += 1
            else:
                buses_needing_replacement += 1

            bus_evaluations.append({
                "bus_id": b_id,
                "bus_type": res["bus_type"],
                "depot_id": res["current_depot_id"],
                "route": f"{src} ⇄ {dst}",
                "round_trips": r_trips,
                "total_km": b_km,
                "feasibility_status": res["overall_feasibility_status"],
                "tyres_requiring_replacement": repl_count,
                "weakest_margin_km": res["weakest_tyre_assessment"]["remaining_safety_margin_km"] if res["weakest_tyre_assessment"] else None,
                "recommendation_summary": res["summary_recommendation"]
            })

        # Check total depot stock
        total_depot_stock = db.query(DepotInventory).filter(DepotInventory.available_quantity > 0).all()
        stock_by_depot = {}
        for s in total_depot_stock:
            stock_by_depot[s.depot_id] = stock_by_depot.get(s.depot_id, 0) + s.available_quantity

        total_available_stock = sum(stock_by_depot.values())
        inventory_shortage = max(0, total_tyres_needed - total_available_stock)

        return {
            "festival_name": festival_name,
            "period": f"{start_date} to {end_date}",
            "fleet_kpis": {
                "total_buses_assigned": total_buses,
                "total_planned_trips": total_planned_trips,
                "total_planned_fleet_km": round(total_fleet_km, 1),
                "ready_for_dispatch_buses": ready_buses,
                "buses_requiring_tyre_replacement": buses_needing_replacement,
                "buses_on_safety_hold": buses_on_hold,
                "total_tyres_needed": total_tyres_needed,
                "total_available_depot_stock": total_available_stock,
                "inventory_shortage_count": inventory_shortage,
                "fleet_readiness_percentage": round((ready_buses / max(1, total_buses)) * 100.0, 1)
            },
            "depot_stock_distribution": stock_by_depot,
            "bus_schedules_and_allocations": bus_evaluations
        }

journey_engine = JourneyFeasibilityEngine()
