"""
Fleet Command AI - Tyre Alignment & Uneven Wear Analysis Service
Analyzes 3-zone tread depth profiles (inner, centre, outer), detects specific
mechanical wear signatures, and generates alignment & suspension recommendations.
"""
from typing import Dict, Any, Optional
from datetime import datetime
from sqlalchemy.orm import Session

from backend.app.models.entities import TyreAlignmentRecord, Tyre, Bus

class AlignmentService:
    def __init__(self):
        # Commercial Bus Alignment Specifications (Nominal Axle Targets)
        self.specs = {
            "STEER_AXLE": {
                "camber_deg": "+0.5° to +0.8°",
                "toe_in_mm": "1.0 mm to 2.0 mm",
                "caster_deg": "+3.5° to +4.5°",
                "nominal_cold_psi": 125.0
            },
            "DRIVE_AXLE": {
                "camber_deg": "0.0° (neutral)",
                "toe_mm": "0.0 mm to 1.0 mm",
                "nominal_cold_psi": 120.0
            }
        }

    def diagnose_wear_pattern(
        self,
        inner_mm: float,
        centre_mm: float,
        outer_mm: float,
        position: str = "FL",
        pressure_psi: Optional[float] = None
    ) -> Dict[str, Any]:
        """
        Diagnoses specific mechanical wear patterns from 3-zone measurements.
        """
        inner = float(inner_mm)
        centre = float(centre_mm)
        outer = float(outer_mm)
        min_depth = min(inner, centre, outer)
        avg_depth = (inner + centre + outer) / 3.0
        asymmetry = abs(inner - outer)
        
        # Uneven wear index (standard deviation of ribs relative to mean)
        variance = ((inner - avg_depth)**2 + (centre - avg_depth)**2 + (outer - avg_depth)**2) / 3.0
        uneven_index = (variance ** 0.5) / (avg_depth if avg_depth > 0 else 1.0) * 10.0

        is_steer = position in ["FL", "FR"]
        spec = self.specs["STEER_AXLE"] if is_steer else self.specs["DRIVE_AXLE"]

        # 1. Centre Wear Pattern (Over-inflation)
        if centre < (inner - 1.5) and centre < (outer - 1.5):
            pattern = "CENTRE_OVERINFLATION_WEAR"
            severity = "HIGH" if (inner - centre) > 2.5 else "MODERATE"
            root_cause = "Chronic over-inflation: High pressure causes tyre crown to bulge, concentrating load on centre ribs."
            camber_rec = "Nominal"
            toe_rec = "Nominal"
            pressure_rec = f"Reduce cold inflation pressure to {spec['nominal_cold_psi']} PSI. Calibrate depot pressure gauge."
            suspension_rec = "Inspect wheel rim width for rim pinching."

        # 2. Both Shoulders Wear (Under-inflation or overload)
        elif centre > (inner + 1.2) and centre > (outer + 1.2):
            pattern = "BOTH_SHOULDERS_UNDERINFLATION_WEAR"
            severity = "HIGH" if (centre - min_depth) > 2.5 else "MODERATE"
            root_cause = "Chronic under-inflation or axle overloading: Tyre shoulders carry excessive vehicle weight, causing premature edge degradation."
            camber_rec = "Nominal"
            toe_rec = "Nominal"
            pressure_rec = f"Increase cold inflation pressure to {spec['nominal_cold_psi']} PSI. Verify axle load does not exceed legal GVW."
            suspension_rec = "Check axle load distribution and leaf spring / air bag sagging."

        # 3. Inner Shoulder Wear (Negative Camber or Excessive Toe-Out)
        elif (inner < (outer - 1.5)) and (inner < centre):
            pattern = "INNER_SHOULDER_WEAR"
            severity = "HIGH" if asymmetry > 2.5 else "MODERATE"
            root_cause = "Excessive Negative Camber or Toe-Out: Wheel tilts inward at top or points outward during rolling, scrubbing inner shoulder."
            camber_rec = f"Check and correct camber angle. Target: {spec['camber_deg']} (Current camber is too negative)."
            toe_rec = f"Inspect tie-rod ends for toe-out deflection. Target toe-in: {spec.get('toe_in_mm', '1-2 mm')}."
            pressure_rec = f"Verify pressure is maintained at {spec['nominal_cold_psi']} PSI."
            suspension_rec = "Inspect kingpins, wheel bearings, and tie rod ball joints for mechanical play."

        # 4. Outer Shoulder Wear (Excessive Positive Camber or Excessive Toe-In)
        elif (outer < (inner - 1.5)) and (outer < centre):
            pattern = "OUTER_SHOULDER_WEAR"
            severity = "HIGH" if asymmetry > 2.5 else "MODERATE"
            root_cause = "Excessive Positive Camber or Toe-In: Wheel tilts outward or toes inward excessively, accelerating outer shoulder abrasion."
            camber_rec = f"Correct positive camber error. Target: {spec['camber_deg']}."
            toe_rec = f"Adjust tie-rod sleeve to reduce excessive toe-in to {spec.get('toe_in_mm', '1-2 mm')}."
            pressure_rec = f"Verify pressure at {spec['nominal_cold_psi']} PSI."
            suspension_rec = "Check front axle beam for bowing or bent steering knuckles."

        # 5. High Asymmetry / Diagonal Cupping
        elif asymmetry > 2.0 or uneven_index > 4.5:
            pattern = "CUPPING_SUSPENSION_FAULT"
            severity = "HIGH"
            root_cause = "Dynamic wheel bounce: Worn shock absorbers, loose wheel bearings, or severe dynamic unbalance causing localized tread cupping."
            camber_rec = "Verify on computerized 3D laser alignment rack."
            toe_rec = "Verify dynamic scrub radius."
            pressure_rec = "Maintain nominal pressure."
            suspension_rec = "URGENT: Replace shock absorbers and perform dynamic computerized wheel balancing."

        else:
            pattern = "NORMAL_UNIFORM_WEAR"
            severity = "LOW"
            root_cause = "Contact patch is evenly distributed across all circumferential tread ribs."
            camber_rec = "Camber within nominal specification."
            toe_rec = "Toe angle within nominal specification."
            pressure_rec = "Maintain periodic pressure audits."
            suspension_rec = "No suspension abnormalities detected."

        return {
            "wear_pattern": pattern,
            "severity": severity,
            "min_tread_depth_mm": round(min_depth, 2),
            "average_tread_depth_mm": round(avg_depth, 2),
            "inner_outer_asymmetry_mm": round(asymmetry, 2),
            "uneven_wear_index": round(uneven_index, 2),
            "inner_mm": inner,
            "centre_mm": centre,
            "outer_mm": outer,
            "probable_root_cause": root_cause,
            "camber_recommendation": camber_rec,
            "toe_recommendation": toe_rec,
            "pressure_recommendation": pressure_rec,
            "suspension_recommendation": suspension_rec,
            "axle_type": "Steer Axle (Front)" if is_steer else "Drive / Tag Axle (Rear)",
            "nominal_specs": spec
        }

    def record_alignment(
        self,
        db: Session,
        bus_id: str,
        tyre_id: str,
        position: str,
        inner_mm: float,
        centre_mm: float,
        outer_mm: float,
        inspection_id: Optional[str] = None
    ) -> TyreAlignmentRecord:
        """Saves diagnosed alignment and wear record to database."""
        diag = self.diagnose_wear_pattern(inner_mm, centre_mm, outer_mm, position)
        
        record_id = f"ALIGN_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{position}"
        record = TyreAlignmentRecord(
            id=record_id,
            bus_id=bus_id,
            tyre_id=tyre_id,
            inspection_id=inspection_id,
            tyre_position=position,
            inner_tread_mm=inner_mm,
            centre_tread_mm=centre_mm,
            outer_tread_mm=outer_mm,
            inner_outer_asymmetry_mm=diag["inner_outer_asymmetry_mm"],
            uneven_wear_index=diag["uneven_wear_index"],
            wear_pattern=diag["wear_pattern"],
            severity=diag["severity"],
            probable_root_cause=diag["probable_root_cause"],
            camber_recommendation=diag["camber_recommendation"],
            toe_recommendation=diag["toe_recommendation"],
            pressure_recommendation=diag["pressure_recommendation"],
            suspension_recommendation=diag["suspension_recommendation"]
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return record

alignment_service = AlignmentService()
