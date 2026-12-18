"""
Fleet Command AI - Tabular Telemetry Prediction Service
Performs real-time inference using trained XGBoost, LightGBM, and Random Forest models.
"""
import os
import joblib
import numpy as np
import pandas as pd
from pathlib import Path
from backend.app.core.config import settings

class TabularPredictorService:
    _instance = None
    
    def __init__(self):
        self.models_dir = settings.TABULAR_MODELS_DIR
        self.models = {}
        self.encoders = {}
        self.feature_names = []
        self._load_artifacts()

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = TabularPredictorService()
        return cls._instance

    def _load_artifacts(self):
        try:
            meta_path = self.models_dir / "pipeline_metadata.joblib"
            if meta_path.exists():
                meta = joblib.load(meta_path)
                self.feature_names = meta.get("feature_names", [])

            enc_path = self.models_dir / "categorical_encoders.joblib"
            if enc_path.exists():
                self.encoders = joblib.load(enc_path)

            for model_name in [
                "health_classifier", "burst_risk_predictor", "rul_regressor",
                "root_cause_classifier", "maintenance_priority_classifier", "wear_rate_regressor"
            ]:
                p = self.models_dir / f"{model_name}.joblib"
                if p.exists():
                    self.models[model_name] = joblib.load(p)

            for enc_name in ["health_label_encoder", "root_cause_label_encoder", "maintenance_priority_label_encoder"]:
                p = self.models_dir / f"{enc_name}.joblib"
                if p.exists():
                    self.models[enc_name] = joblib.load(p)

            print(f"Tabular ML artifacts successfully loaded. {len(self.models)} models ready.")
        except Exception as e:
            print(f"Error loading tabular ML models: {e}")

    def _build_feature_row(self, input_data: dict) -> pd.DataFrame:
        """Aligns input dict with training features, encoding categoricals and imputing defaults."""
        row = {}
        for feat in self.feature_names:
            val = input_data.get(feat, None)
            if feat in self.encoders:
                # Categorical
                encoder = self.encoders[feat]
                val_str = str(val) if val is not None else str(encoder.classes_[0])
                if val_str in encoder.classes_:
                    encoded_val = encoder.transform([val_str])[0]
                else:
                    encoded_val = 0
                row[feat] = encoded_val
            else:
                # Numerical with robust commercial vehicle fleet defaults
                if val is not None:
                    try:
                        row[feat] = float(val)
                    except:
                        row[feat] = 0.0
                else:
                    # Realistic baseline telemetry defaults
                    defaults = {
                        "bus_age_months": 24, "tire_age_months": 8, "total_distance_km": 25000.0,
                        "tread_depth_mm": 10.0, "pressure_ratio": 1.0, "tire_temperature": 45.0,
                        "temperature_ratio": 1.0, "patch_count": 0, "largest_patch_size_mm": 0.0,
                        "suspension_health": 85.0, "alignment_error": 0.2, "balancing_score": 90.0,
                        "passenger_load": 40.0, "vehicle_speed": 65.0, "avg_daily_distance": 350.0,
                        "harsh_braking_score": 12.0, "aggressive_turning_score": 10.0,
                        "road_roughness_index": 2.5, "rainfall_mm": 0.0, "ambient_temp": 32.0,
                        "vibration_level": 1.2, "air_leakage_rate": 0.05, "fuel_efficiency": 4.5,
                        "last_rotation_distance": 12000.0, "days_since_rotation": 45,
                        "days_since_maintenance": 15, "rotations_done": 2, "avg_brakes_per_trip": 45,
                        "braking_intensity_score": 15.0, "pressure_stability_index": 95.0,
                        "heat_stress_score": 25.0, "patch_severity_score": 0.0,
                        "suspension_impact_score": 15.0, "driver_stress_index": 20.0,
                        "road_severity_index": 25.0, "tire_fatigue_index": 28.0,
                        "load_stress_ratio": 1.0, "speed_stress_index": 30.0,
                        "braking_stress_index": 22.0, "rotation_required": 0,
                        "safe_passenger_capacity": 55, "trip_distance_km": 350.0,
                        "trip_duration_hours": 6.5
                    }
                    row[feat] = defaults.get(feat, 0.0)

        return pd.DataFrame([row])

    def predict_all(self, telemetry: dict) -> dict:
        """
        Runs comprehensive multi-target predictive maintenance inference on a tyre's telemetry.
        """
        if not self.models:
            self._load_artifacts()

        df_row = self._build_feature_row(telemetry)

        # 1. Burst Risk & Probability
        clf_br = self.models.get("burst_risk_predictor")
        if clf_br:
            burst_risk = int(clf_br.predict(df_row)[0])
            burst_prob = float(clf_br.predict_proba(df_row)[0][1])
        else:
            burst_risk = 0
            burst_prob = 0.05

        # 2. Remaining Useful Life (RUL)
        reg_rul = self.models.get("rul_regressor")
        if reg_rul:
            pred_rul = max(0.0, float(reg_rul.predict(df_row)[0]))
        else:
            tread = float(telemetry.get("tread_depth_mm", 10.0))
            pred_rul = max(0.0, (tread - 3.0) * 4500.0)

        # 3. Health Class
        clf_hc = self.models.get("health_classifier")
        le_hc = self.models.get("health_label_encoder")
        if clf_hc and le_hc:
            pred_idx = int(clf_hc.predict(df_row)[0])
            health_class = str(le_hc.inverse_transform([pred_idx])[0])
            probs = clf_hc.predict_proba(df_row)[0]
            # Health score approximation (0 to 100)
            score_map = {"Critical": 20.0, "Poor": 45.0, "Fair": 70.0, "Good": 88.0, "Excellent": 98.0}
            health_score = score_map.get(health_class, 75.0)
        else:
            health_class = "Good"
            health_score = 85.0

        # 4. Root Cause
        clf_rc = self.models.get("root_cause_classifier")
        le_rc = self.models.get("root_cause_label_encoder")
        if clf_rc and le_rc:
            rc_idx = int(clf_rc.predict(df_row)[0])
            root_cause = str(le_rc.inverse_transform([rc_idx])[0])
        else:
            root_cause = "Heat Damage"

        # 5. Maintenance Priority
        clf_mp = self.models.get("maintenance_priority_classifier")
        le_mp = self.models.get("maintenance_priority_label_encoder")
        if clf_mp and le_mp:
            mp_idx = int(clf_mp.predict(df_row)[0])
            maint_priority = str(le_mp.inverse_transform([mp_idx])[0])
        else:
            maint_priority = "Medium"

        # 6. Wear Rate (mm / 1,000 km)
        reg_wr = self.models.get("wear_rate_regressor")
        if reg_wr:
            wear_rate = max(0.05, round(float(reg_wr.predict(df_row)[0]), 4))
        else:
            wear_rate = 0.18

        # Risk Level Categorization
        if burst_risk == 1 or burst_prob >= 0.40 or health_class == "Critical" or maint_priority == "Urgent":
            risk_level = "CRITICAL"
        elif health_class == "Poor" or burst_prob >= 0.20 or maint_priority == "High":
            risk_level = "HIGH RISK"
        elif health_class == "Fair" or burst_prob >= 0.10:
            risk_level = "WARNING"
        else:
            risk_level = "GOOD"

        return {
            "health_class": health_class,
            "health_score": round(health_score, 1),
            "burst_risk": burst_risk,
            "burst_probability": round(burst_prob * 100.0, 1),
            "remaining_useful_life_km": round(pred_rul, 1),
            "wear_rate_mm_per_1000km": wear_rate,
            "root_cause": root_cause,
            "maintenance_priority": maint_priority,
            "risk_level": risk_level
        }

tabular_service = TabularPredictorService.get_instance()
