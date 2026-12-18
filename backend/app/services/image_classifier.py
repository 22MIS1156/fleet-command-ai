"""
Fleet Command AI - Computer Vision Inference Service
Loads locally trained TyreFastResNet and performs tyre safety classification.
STRICTLY LOCAL INFERENCE: Zero external APIs, zero Roboflow dependencies.
"""
import os
import torch
from pathlib import Path
from PIL import Image
import numpy as np
from datetime import datetime

from backend.app.core.config import settings
from backend.ml.train_cv import TyreFastResNet, preprocess_cached_pil
from backend.app.services.gradcam import create_gradcam_overlay

class TyreClassifierService:
    _instance = None
    
    def __init__(self):
        self.device = torch.device("cpu")
        self.model = None
        self.version = "1.0.0"
        self.class_mapping = {0: "GOOD", 1: "DEFECTIVE"}
        self._load_model()

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = TyreClassifierService()
        return cls._instance

    def _load_model(self):
        model_path = settings.CV_MODEL_PATH
        if not model_path.exists():
            print(f"Warning: CV Model checkpoint not found at {model_path}. Will initialize fresh architecture.")
            self.model = TyreFastResNet(num_classes=2).to(self.device)
            self.model.eval()
            return

        print(f"Loading local tyre classification model from {model_path}...")
        try:
            checkpoint = torch.load(model_path, map_location=self.device, weights_only=False)
            self.model = TyreFastResNet(num_classes=2).to(self.device)
            self.model.load_state_dict(checkpoint["model_state_dict"])
            self.model.eval()
            self.version = checkpoint.get("model_version", "1.0.0")
            print("Tyre classification model loaded successfully.")
        except Exception as e:
            print(f"Error loading model weights: {e}. Falling back to initialized model.")
            self.model = TyreFastResNet(num_classes=2).to(self.device)
            self.model.eval()

    def classify_image(self, image_path: Path, inspection_id: str):
        """
        Classifies tyre image into GOOD or DEFECTIVE with calibrated probabilities and Grad-CAM.
        """
        if not image_path.exists():
            raise FileNotFoundError(f"Image not found at {image_path}")

        try:
            with Image.open(image_path) as raw:
                img = raw.convert('RGB').resize((160, 160), Image.BILINEAR)
                tensor = preprocess_cached_pil(img, is_training=False).unsqueeze(0).to(self.device)
        except Exception as e:
            return {
                "classification": "UNREADABLE",
                "good_probability": 0.0,
                "defective_probability": 0.0,
                "confidence": 0.0,
                "status_label": "IMAGE_CORRUPTED",
                "error": str(e)
            }

        with torch.no_grad():
            logits = self.model(tensor)
            probs = torch.softmax(logits, dim=1).squeeze().numpy()

        good_prob = float(probs[0])
        defective_prob = float(probs[1])
        predicted_idx = int(np.argmax(probs))
        raw_confidence = float(np.max(probs))

        # Check confidence threshold for manual review safety
        if raw_confidence < settings.CONFIDENCE_THRESHOLD_MANUAL_REVIEW:
            classification = "NEEDS MANUAL INSPECTION"
            status_label = "MANUAL_REVIEW_REQUIRED"
        else:
            classification = self.class_mapping[predicted_idx]
            status_label = "CRITICAL_DEFECT_DETECTED" if classification == "DEFECTIVE" else "SAFE_CONDITION"

        # Generate Grad-CAM attention heatmap for explainability
        heatmap_rel_path = None
        try:
            heatmap_filename = f"{inspection_id}_gradcam.jpg"
            heatmap_full_path = settings.HEATMAP_DIR / heatmap_filename
            saved_path = create_gradcam_overlay(
                image_path=image_path,
                model=self.model,
                output_path=heatmap_full_path,
                target_class=1 if defective_prob > 0.3 else 0
            )
            if saved_path:
                heatmap_rel_path = f"/uploads/heatmaps/{heatmap_filename}"
        except Exception as e:
            print(f"Warning: Grad-CAM generation skipped: {e}")

        return {
            "classification": classification,
            "good_probability": round(good_prob * 100.0, 1),
            "defective_probability": round(defective_prob * 100.0, 1),
            "confidence": round(raw_confidence * 100.0, 1),
            "model_version": self.version,
            "status_label": status_label,
            "inspection_timestamp": datetime.utcnow().isoformat(),
            "heatmap_path": heatmap_rel_path,
            "attention_disclaimer": "Grad-CAM displays model attention regions for explainability; it is not a calibrated defect bounding box."
        }

classifier_service = TyreClassifierService.get_instance()
