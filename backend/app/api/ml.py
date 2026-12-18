"""
Fleet Command AI - Machine Learning Model Management & Metrics Router
"""
import os
import json
import subprocess
from pathlib import Path
from fastapi import APIRouter, BackgroundTasks, HTTPException
from backend.app.core.config import settings

router = APIRouter(prefix="/ml", tags=["Machine Learning Operations"])

TRAINING_JOBS = {
    "cv_training": {"status": "IDLE", "started_at": None, "completed_at": None, "error": None},
    "tabular_training": {"status": "IDLE", "started_at": None, "completed_at": None, "error": None}
}

@router.get("/model-status")
def get_model_status():
    cv_exists = settings.CV_MODEL_PATH.exists()
    tab_meta = settings.TABULAR_MODELS_DIR / "pipeline_metadata.joblib"
    
    return {
        "computer_vision_model": {
            "name": "TyreFastResNet",
            "framework": "PyTorch (CPU/CUDA)",
            "status": "ONLINE" if cv_exists else "NOT_TRAINED",
            "checkpoint_path": str(settings.CV_MODEL_PATH),
            "supports_gradcam": True,
            "classes": ["GOOD", "DEFECTIVE"],
            "training_job": TRAINING_JOBS["cv_training"]
        },
        "tabular_models": {
            "algorithms": ["XGBoost", "LightGBM", "Random Forest"],
            "status": "ONLINE" if tab_meta.exists() else "NOT_TRAINED",
            "models_count": 6,
            "targets": ["Health Class", "Burst Risk", "RUL (km)", "Root Cause", "Maintenance Priority", "Wear Rate"],
            "training_job": TRAINING_JOBS["tabular_training"]
        }
    }

@router.get("/evaluation")
def get_evaluation_reports():
    cv_report_path = settings.REPORTS_DIR / "cv_model_evaluation.json"
    tab_report_path = settings.REPORTS_DIR / "tabular_models_evaluation.json"
    
    cv_report = {}
    tab_report = {}
    
    if cv_report_path.exists():
        with open(cv_report_path, "r", encoding="utf-8") as f:
            cv_report = json.load(f)
            
    if tab_report_path.exists():
        with open(tab_report_path, "r", encoding="utf-8") as f:
            tab_report = json.load(f)
            
    return {
        "computer_vision": cv_report,
        "tabular_predictive_maintenance": tab_report
    }

@router.get("/dataset-audit")
def get_dataset_audit():
    audit_path = settings.REPORTS_DIR / "image_dataset_audit.json"
    if not audit_path.exists():
        raise HTTPException(status_code=404, detail="Dataset audit report not found.")
    with open(audit_path, "r", encoding="utf-8") as f:
        return json.load(f)
