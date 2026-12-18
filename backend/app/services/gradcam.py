"""
Fleet Command AI - Grad-CAM Visual Attention Explainability Service
Generates attention maps highlighting image regions most influential to the model's classification.
NOTE: As required by safety guidelines, these are clearly labeled as model attention visualizations,
not guaranteed ground-truth defect boundaries.
"""
import os
import cv2
import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image

class GradCAMExplainer:
    def __init__(self, model, target_layer):
        self.model = model
        self.target_layer = target_layer
        self.gradients = None
        self.activations = None
        
        # Register hooks
        self.target_layer.register_forward_hook(self._forward_hook)
        self.target_layer.register_full_backward_hook(self._backward_hook)

    def _forward_hook(self, module, input, output):
        self.activations = output.detach()

    def _backward_hook(self, module, grad_input, grad_output):
        self.gradients = grad_output[0].detach()

    def generate_heatmap(self, input_tensor, target_class=None):
        self.model.eval()
        self.model.zero_grad()
        
        output = self.model(input_tensor)
        if target_class is None:
            target_class = torch.argmax(output, dim=1).item()
            
        score = output[0, target_class]
        score.backward()
        
        # Global Average Pooling of gradients across spatial dimensions
        weights = torch.mean(self.gradients, dim=(2, 3), keepdim=True)
        # Weighted combination of activation maps
        cam = torch.sum(weights * self.activations, dim=1, keepdim=True)
        # ReLU to consider only features that contribute positively to the target class
        cam = F.relu(cam)
        cam = cam.squeeze().cpu().numpy()
        
        # Normalize to [0, 1]
        if np.max(cam) - np.min(cam) > 1e-8:
            cam = (cam - np.min(cam)) / (np.max(cam) - np.min(cam))
        else:
            cam = np.zeros_like(cam)
            
        return cam, target_class

def create_gradcam_overlay(image_path, model, output_path, target_class=1, input_size=(160, 160)):
    """
    Generate and save a visual Grad-CAM heatmap overlaid on the original tyre photograph.
    """
    orig_img = cv2.imread(str(image_path))
    if orig_img is None:
        return None
    orig_h, orig_w = orig_img.shape[:2]
    
    # Preprocess for model
    pil_img = Image.open(image_path).convert('RGB').resize(input_size, Image.BILINEAR)
    arr = np.array(pil_img, dtype=np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    arr = (arr - mean) / std
    tensor = torch.from_numpy(arr.transpose(2, 0, 1)).unsqueeze(0)
    
    explainer = GradCAMExplainer(model, model.layer3)
    cam, _ = explainer.generate_heatmap(tensor, target_class=target_class)
    
    # Resize CAM to original dimensions
    cam_resized = cv2.resize(cam, (orig_w, orig_h))
    heatmap_colored = cv2.applyColorMap(np.uint8(255 * cam_resized), cv2.COLORMAP_JET)
    
    # Alpha blend: 60% original image, 40% heatmap
    overlay = cv2.addWeighted(orig_img, 0.65, heatmap_colored, 0.35, 0)
    
    # Add clear watermark notice
    cv2.putText(
        overlay,
        "AI Model Attention Map (Explainability Only - Not Bounding Box)",
        (15, 30),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.55,
        (255, 255, 255),
        2,
        cv2.LINE_AA
    )
    cv2.putText(
        overlay,
        "AI Model Attention Map (Explainability Only - Not Bounding Box)",
        (15, 30),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.55,
        (0, 0, 220),
        1,
        cv2.LINE_AA
    )
    
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    cv2.imwrite(str(output_path), overlay)
    return str(output_path)
