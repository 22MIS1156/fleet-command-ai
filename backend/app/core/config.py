"""
Fleet Command AI - Core Application Settings & Configuration
"""
import os
from pathlib import Path
from pydantic_settings import BaseSettings

BASE_DIR = Path(__file__).resolve().parent.parent.parent

class Settings(BaseSettings):
    PROJECT_NAME: str = "Fleet Command AI"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "fleet-command-ai-super-secret-production-key-2026")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7 # 7 days
    ALGORITHM: str = "HS256"
    
    # Database: Use local SQLite database file for fleet management
    FLEET_DB_URL: str = f"sqlite:///{BASE_DIR.as_posix()}/fleet_command.db"

    @property
    def DATABASE_URL(self) -> str:
        return os.getenv("FLEET_DATABASE_URL", self.FLEET_DB_URL)
    
    # Upload and Model Paths
    BASE_DIR: Path = BASE_DIR
    UPLOAD_DIR: Path = BASE_DIR / "uploads"
    INSPECTION_UPLOAD_DIR: Path = BASE_DIR / "uploads" / "inspections"
    VIDEO_UPLOAD_DIR: Path = BASE_DIR / "uploads" / "videos"
    HEATMAP_DIR: Path = BASE_DIR / "uploads" / "heatmaps"
    CV_MODEL_PATH: Path = BASE_DIR / "trained_models" / "cv_model" / "best_tyre_model.pt"
    TABULAR_MODELS_DIR: Path = BASE_DIR / "trained_models" / "tabular_models"
    REPORTS_DIR: Path = BASE_DIR / "reports"
    
    # Gemini AI Integration Settings (Loaded from environment / .env)
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-flash-latest")

    # Inference Confidence Settings
    CONFIDENCE_THRESHOLD_MANUAL_REVIEW: float = 0.65  # Confidence below this triggers NEEDS MANUAL INSPECTION
    CRITICAL_BURST_PROBABILITY_THRESHOLD: float = 0.40
    CRITICAL_TREAD_DEPTH_MM: float = 3.0
    WARNING_TREAD_DEPTH_MM: float = 5.0
    DEFAULT_SAFETY_RESERVE_KM: float = 150.0

    class Config:
        case_sensitive = True
        extra = "ignore"
        env_file = ".env"

settings = Settings()

# Ensure directories exist
os.makedirs(settings.INSPECTION_UPLOAD_DIR, exist_ok=True)
os.makedirs(settings.VIDEO_UPLOAD_DIR, exist_ok=True)
os.makedirs(settings.HEATMAP_DIR, exist_ok=True)
os.makedirs(settings.REPORTS_DIR, exist_ok=True)
