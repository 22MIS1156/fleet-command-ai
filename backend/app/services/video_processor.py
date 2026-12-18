"""
Fleet Command AI - Video Tyre Inspection & Frame Sampling Service
Extracts frames using OpenCV, performs throttled inference, and aggregates safety risk.
"""
import os
import cv2
from pathlib import Path
from datetime import datetime

from backend.app.core.config import settings
from backend.app.services.image_classifier import classifier_service
from backend.app.services.tread_analysis import tread_service

class VideoInspectionService:
    def __init__(self):
        self.supported_extensions = ['.mp4', '.avi', '.mov', '.webm', '.mkv']
        self.default_sampling_interval = 15 # Sample 1 frame every 15 frames (~0.5s at 30fps)

    def process_video(
        self,
        video_path: Path,
        inspection_id: str,
        frame_interval: int = 15,
        max_frames: int = 30
    ):
        if not video_path.exists():
            raise FileNotFoundError(f"Video file not found at {video_path}")

        cap = cv2.VideoCapture(str(video_path))
        if not cap.isOpened():
            return {
                "error": "Failed to open video file. Format may be unsupported or corrupted.",
                "status": "FAILED"
            }

        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        total_video_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        duration_sec = round(total_video_frames / max(1.0, fps), 1)

        frames_analyzed = []
        frame_idx = 0
        extracted_count = 0
        defective_count = 0
        good_count = 0
        uncertain_count = 0
        max_defect_confidence = 0.0
        representative_defect_frame_path = None
        representative_heatmap_path = None

        frame_output_dir = settings.INSPECTION_UPLOAD_DIR / f"{inspection_id}_frames"
        os.makedirs(frame_output_dir, exist_ok=True)

        while cap.isOpened() and len(frames_analyzed) < max_frames:
            ret, frame = cap.read()
            if not ret:
                break

            if frame_idx % frame_interval == 0:
                extracted_count += 1
                frame_filename = f"frame_{frame_idx:05d}.jpg"
                saved_frame_path = frame_output_dir / frame_filename
                cv2.imwrite(str(saved_frame_path), frame)

                # Run classification on sampled frame
                sub_id = f"{inspection_id}_f{frame_idx}"
                result = classifier_service.classify_image(saved_frame_path, inspection_id=sub_id)
                tread_result = tread_service.analyze_groove_texture(saved_frame_path)

                cls = result["classification"]
                def_prob = result["defective_probability"]

                if cls == "DEFECTIVE":
                    defective_count += 1
                    if def_prob > max_defect_confidence:
                        max_defect_confidence = def_prob
                        representative_defect_frame_path = str(saved_frame_path)
                        representative_heatmap_path = result.get("heatmap_path")
                elif cls == "GOOD":
                    good_count += 1
                else:
                    uncertain_count += 1

                frames_analyzed.append({
                    "frame_index": frame_idx,
                    "timestamp_sec": round(frame_idx / fps, 2),
                    "classification": cls,
                    "defective_prob": def_prob,
                    "tread_condition": tread_result["tread_condition"],
                    "frame_url": f"/uploads/inspections/{inspection_id}_frames/{frame_filename}",
                    "heatmap_url": result.get("heatmap_path")
                })

            frame_idx += 1

        cap.release()

        # Fleet safety rule: Any confirmed defective frame flags the inspection for human review
        if defective_count > 0:
            overall_status = "CRITICAL DEFECT DETECTED"
            overall_classification = "DEFECTIVE"
            recommendation = f"{defective_count} of {extracted_count} sampled video frames show severe tyre damage. Manual physical verification and tyre hold required."
        elif uncertain_count > (extracted_count * 0.3):
            overall_status = "UNCERTAIN - MANUAL INSPECTION REQUIRED"
            overall_classification = "NEEDS MANUAL INSPECTION"
            recommendation = "Video frames showed partial obstruction or low lighting. In-person inspection required."
        else:
            overall_status = "VERIFIED SAFE"
            overall_classification = "GOOD"
            recommendation = "All sampled video frames indicate sound tyre tread and sidewall condition."

        return {
            "inspection_id": inspection_id,
            "video_duration_seconds": duration_sec,
            "total_frames_in_video": total_video_frames,
            "total_frames_extracted": extracted_count,
            "good_frames_count": good_count,
            "defective_frames_count": defective_count,
            "uncertain_frames_count": uncertain_count,
            "overall_classification": overall_classification,
            "overall_status": overall_status,
            "recommendation": recommendation,
            "representative_defect_heatmap": representative_heatmap_path,
            "frames": frames_analyzed
        }

video_service = VideoInspectionService()
