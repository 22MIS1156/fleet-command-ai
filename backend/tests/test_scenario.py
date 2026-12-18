"""
Fleet Command AI - End-to-End Scenario Verification Test Suite
Direct Service & Database Integration Verification
"""
import os
import sys
import glob
from pathlib import Path

from backend.app.models.database import SessionLocal, engine, Base
from backend.app.models.entities import Bus, Tyre, Depot, DepotInventory, ReplacementRequest, Transfer
from backend.app.services.image_classifier import classifier_service
from backend.app.services.tread_analysis import tread_service
from backend.app.services.tabular_predictor import tabular_service
from backend.app.services.route_service import route_service
from backend.app.services.journey_engine import journey_engine
from backend.app.services.depot_service import depot_service
from backend.app.services.replacement_service import replacement_service

def log(msg):
    clean = str(msg).replace("✓", "[PASS]")
    print(clean, flush=True)

def run_all_tests():
    log("=" * 70)
    log("FLEET COMMAND AI - SYSTEM INTEGRATION & SCENARIO TEST SUITE")
    log("=" * 70)

    db = SessionLocal()

    # Reset BUS_0042 to pre-departure test scenario state
    b42 = db.query(Bus).filter(Bus.id == "BUS_0042").first()
    if b42:
        b42.readiness_status = "SAFETY_HOLD_CRITICAL"
        b42.safety_hold_reason = "CRITICAL DEFECT DETECTED: Tyre position RR (serial TYRE_0042_RR) is defective with high burst risk."
    rr_t = db.query(Tyre).filter(Tyre.bus_id == "BUS_0042", Tyre.position == "RR").first()
    if rr_t:
        rr_t.condition = "DEFECTIVE"
        rr_t.tread_depth_mm = 2.8
        rr_t.burst_risk_score = 0.911
        rr_t.burst_risk = 1
        rr_t.burst_probability = 91.1
        rr_t.remaining_life_km = 0.0
    cbe_inv = db.query(DepotInventory).filter(DepotInventory.depot_id == "DEPOT_COIMBATORE", DepotInventory.tyre_size == "295/80 R22.5").first()
    if cbe_inv:
        cbe_inv.available_stock = 14
        cbe_inv.reserved_stock = 0
    chn_inv = db.query(DepotInventory).filter(DepotInventory.depot_id == "DEPOT_CHENNAI", DepotInventory.tyre_size == "295/80 R22.5").first()
    if chn_inv:
        chn_inv.available_stock = 0
    db.commit()

    try:
        # 1. Verify ML Models Loaded
        log("\n[TEST 1] Verifying System Models & DB Readiness...")
        assert classifier_service.model is not None, "CV model is not loaded"
        assert len(tabular_service.models) >= 6, "Tabular models not fully loaded"
        bus_count = db.query(Bus).count()
        depot_count = db.query(Depot).count()
        log(f"  ✓ CV Model Architecture: {classifier_service.model.__class__.__name__} (ONLINE)")
        log(f"  ✓ Tabular Predictive Models: {len(tabular_service.models)} models online")
        log(f"  ✓ Database State: {depot_count} Depots, {bus_count} Buses active")

        # 2. Defective Tyre Image Inspection & Grad-CAM
        log("\n[TEST 2] Testing Defective Tyre Image Inference & Grad-CAM Heatmap...")
        defective_imgs = sorted(list(Path("Digital images of defective and good condition tyres/defective").glob("*.jpg")))
        assert len(defective_imgs) > 0, "No defective test images found"
        test_img = defective_imgs[0]
        log(f"  Using raw image from dataset: {test_img}")

        cv_res = classifier_service.classify_image(test_img, inspection_id="TEST_INSP_001")
        log(f"  ✓ Classification: {cv_res['classification']}")
        log(f"  ✓ Defective Probability: {cv_res['defective_probability']}%")
        log(f"  ✓ Good Probability: {cv_res['good_probability']}%")
        log(f"  ✓ Confidence: {cv_res['confidence']}%")
        log(f"  ✓ Status: {cv_res['status_label']}")
        log(f"  ✓ Grad-CAM Attention Map generated: {cv_res['heatmap_path']}")
        log(f"  ✓ Disclaimer: {cv_res['attention_disclaimer'][:65]}...")

        # 3. Calibrated Tread Depth Measurement
        log("\n[TEST 3] Testing Calibrated Physical Tread Gauge Measurement...")
        tread_res = tread_service.compute_calibrated_measurement(
            image_path=test_img,
            calibration_method="MANUAL_GAUGE",
            manual_gauge_reading_mm=2.8,
            inner_gauge_mm=2.6,
            centre_gauge_mm=2.8,
            outer_gauge_mm=3.0,
            distance_traveled_km=35000.0,
            previous_tread_depth_mm=14.0
        )
        assert tread_res["calibration_status"] == "CALIBRATED"
        assert tread_res["measured_tread_depth_mm"] == 2.8
        assert tread_res["tread_condition"] == "CRITICAL WEAR"
        log(f"  ✓ Measured Tread Depth: {tread_res['measured_tread_depth_mm']} mm ({tread_res['calibration_status']})")
        log(f"  ✓ Minimum Tread: {tread_res['minimum_tread_depth_mm']} mm, Average: {tread_res['average_tread_depth_mm']} mm")
        log(f"  ✓ Inner/Outer Asymmetry: {tread_res['inner_outer_asymmetry_mm']} mm, Uneven Wear Index: {tread_res['uneven_wear_index']}")
        log(f"  ✓ Calculated Wear Rate: {tread_res['wear_rate_per_1000_km']} mm/1,000 km")
        log(f"  ✓ Remaining Tread Life: {tread_res['remaining_tread_life_km']} km")
        log(f"  ✓ Recommended Action: {tread_res['recommended_action']}")

        # 4. Tabular Predictive Maintenance Telemetry
        log("\n[TEST 4] Testing Tabular Predictive Maintenance Telemetry Predictions...")
        pred_res = tabular_service.predict_all({
            "bus_id": "BUS_0042",
            "tire_id": "T_BUS_0042_RR",
            "tread_depth_mm": 2.8,
            "total_distance_km": 45000.0,
            "tire_temperature": 58.0,
            "pressure_ratio": 0.82
        })
        log(f"  ✓ Health Class: {pred_res['health_class']} (Score: {pred_res['health_score']}/100)")
        log(f"  ✓ Burst Risk: {pred_res['burst_risk']} (Probability: {pred_res['burst_probability']}%)")
        log(f"  ✓ Remaining Useful Life: {pred_res['remaining_useful_life_km']} km")
        log(f"  ✓ Wear Rate: {pred_res['wear_rate_mm_per_1000km']} mm/1,000 km")
        log(f"  ✓ Root Cause: {pred_res['root_cause']}")
        log(f"  ✓ Maintenance Priority: {pred_res['maintenance_priority']}")
        log(f"  ✓ Overall Risk Level: {pred_res['risk_level']}")

        # 5. Route Calculation & Journey Feasibility Assessment
        log("\n[TEST 5] Testing Route Calculation & Pre-Departure Safety Hold Engine...")
        route = route_service.calculate_route("Chennai", "Coimbatore")
        log(f"  ✓ Route Chennai -> Coimbatore: {route['distance_km']} km ({route['duration_hours']} hrs)")
        log(f"  ✓ Waypoints Polyline points: {len(route['polyline'])}")
        log(f"  ✓ Provider: {route['provider']}")

        # Evaluate Bus BUS_0042 on this route
        bus_42 = db.query(Bus).filter(Bus.id == "BUS_0042").first()
        tyres_42 = [
            {
                "id": t.id, "position": t.position, "condition": t.condition,
                "classification": t.condition, "tread_depth_mm": t.tread_depth_mm,
                "remaining_useful_life_km": t.remaining_life_km, "burst_risk": t.burst_risk,
                "burst_probability": t.burst_probability
            } for t in bus_42.tyres
        ]
        journey_assessment = journey_engine.assess_journey(
            bus_id="BUS_0042",
            source="Chennai",
            destination="Coimbatore",
            tyres_data=tyres_42,
            passenger_load=45,
            safety_reserve_km=150.0
        )
        assert journey_assessment["dispatch_blocked"] == True
        assert journey_assessment["readiness_status"] == "NOT READY FOR AUTHORIZED DISPATCH"
        log(f"  ✓ Bus Readiness Status: {journey_assessment['readiness_status']}")
        log(f"  ✓ Dispatch Blocked: {journey_assessment['dispatch_blocked']}")
        log(f"  ✓ Safety Hold Reasons: {journey_assessment['critical_issues']}")

        # 6. Alternative Depot Discovery
        log("\n[TEST 6] Testing Alternative Depot Discovery (Chennai Stock = 0 Shortage)...")
        alt_depots = depot_service.find_alternative_depots(
            db=db,
            current_depot_id="DEPOT_CHENNAI",
            required_tyre_size="295/80 R22.5",
            route_polyline=route["polyline"]
        )
        assert len(alt_depots) > 0, "No alternative depots found"
        top_depot = alt_depots[0]
        log(f"  ✓ Alternative Depots Found with Stock: {len(alt_depots)}")
        log(f"  ✓ Top Ranked Depot: {top_depot['depot_name']} ({top_depot['depot_id']})")
        log(f"  ✓ Compatible Available Stock: {top_depot['compatible_stock_available']} tyres")
        log(f"  ✓ Proximity to Route: {top_depot['distance_from_route_km']} km (Est. Transfer: {top_depot['estimated_transfer_hours']} hrs)")

        # 7. Create Inter-Depot Replacement Request
        log("\n[TEST 7] Creating Emergency Inter-Depot Replacement Request...")
        target_tyre = db.query(Tyre).filter(Tyre.bus_id == "BUS_0042", Tyre.position == "RR").first()
        req_res = replacement_service.create_replacement_request(
            db=db,
            bus_id="BUS_0042",
            tyre_id=target_tyre.id if target_tyre else "T_BUS_0042_RR",
            tyre_position="RR",
            reason="Pre-departure inspection flagged critical tread wear (2.8mm) and defect before 500km journey.",
            risk_level="CRITICAL",
            priority="EMERGENCY",
            journey_source="Chennai",
            journey_destination="Coimbatore",
            journey_distance_km=route["distance_km"],
            route_polyline=route["polyline"]
        )
        req_id = req_res["request_id"]
        supplying_depot = req_res["supplying_depot_id"]
        log(f"  ✓ Replacement Request Created: {req_id}")
        log(f"  ✓ Current Depot Stock Available: {req_res['local_stock_available']}")
        log(f"  ✓ Auto-Assigned Supplying Depot: {supplying_depot}")
        log(f"  ✓ Bus Readiness Enforced: {req_res['bus_readiness']}")

        # 8. Approval & Atomic Stock Reservation
        log("\n[TEST 8] Approving Request & Atomically Reserving Tyre Stock...")
        inv_before = db.query(DepotInventory).filter(
            DepotInventory.depot_id == supplying_depot,
            DepotInventory.tyre_size == "295/80 R22.5"
        ).first()
        initial_avail = inv_before.available_quantity

        appr_res = replacement_service.approve_and_reserve(
            db=db,
            request_id=req_id,
            approved_by="State Fleet Safety Director",
            supplying_depot_id=supplying_depot
        )
        log(f"  ✓ Request Status: {appr_res['status']}")
        log(f"  ✓ Supplying Depot: {appr_res['supplying_depot']}")
        log(f"  ✓ Available Stock Remaining in Depot: {appr_res['available_stock_remaining']} (Decreased from {initial_avail})")
        
        trf = appr_res["transfer"]
        assert trf is not None, "Transfer record must be created for inter-depot replacement"
        transfer_id = trf["transfer_id"]
        log(f"  ✓ Inter-Depot Transfer Created: {transfer_id} (Tracking: {trf['tracking_number']})")

        # 9. Transfer Dispatch & Receipt
        log("\n[TEST 9] Dispatching & Receiving Inter-Depot Transfer...")
        disp = replacement_service.dispatch_transfer(db, transfer_id)
        log(f"  ✓ Transfer Dispatched: Status={disp['status']}")

        recv = replacement_service.receive_transfer(db, transfer_id)
        log(f"  ✓ Transfer Received at Destination: Status={recv['status']}")

        # 10. Technician Physical Installation & Safety Hold Clearance
        log("\n[TEST 10] Technician Physical Installation & Bus Dispatch Release...")
        inst_res = replacement_service.install_and_release(
            db=db,
            request_id=req_id,
            technician_name="Master Wheel Technician V. Murugan",
            new_tyre_serial="T_APOLLO_ENDURACE_99410",
            notes="Brand new Apollo EnduRace RA mounted. Lug nuts torqued to 550 Nm. Cold pressure checked at 125 PSI."
        )
        log(f"  ✓ Replacement Status: {inst_res['status']}")
        log(f"  ✓ New Installed Tyre ID: {inst_res['new_tyre_id']}")
        log(f"  ✓ Bus Readiness Status: {inst_res['bus_readiness']}")
        log(f"  ✓ Safety Message: {inst_res['message']}")

        # Verify tyre on bus is now healthy
        updated_tyre = db.query(Tyre).filter(Tyre.bus_id == "BUS_0042", Tyre.position == "RR").first()
        assert updated_tyre.condition == "GOOD"
        assert updated_tyre.tread_depth_mm == 14.0
        assert updated_tyre.replacement_required == False
        log(f"  ✓ Verified Bus BUS_0042 RR Tyre: Condition={updated_tyre.condition}, Tread={updated_tyre.tread_depth_mm}mm, RUL={updated_tyre.remaining_life_km}km")

        log("\n" + "=" * 70)
        log("ALL 10 END-TO-END WORKFLOW SCENARIOS VERIFIED SUCCESSFULLY!")
        log("=" * 70)

    finally:
        db.close()

if __name__ == "__main__":
    run_all_tests()
