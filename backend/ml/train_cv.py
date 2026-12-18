"""
Fleet Command AI - Computer Vision Model Training Pipeline
High-Performance Cached PyTorch implementation of TyreFastResNet.
"""
import os
import sys
import json
import time
import random
from datetime import datetime
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter
import numpy as np

import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    confusion_matrix, roc_auc_score
)

def set_seed(seed=42):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)

class BasicBlock(nn.Module):
    expansion = 1
    def __init__(self, in_planes, planes, stride=1):
        super().__init__()
        self.conv1 = nn.Conv2d(in_planes, planes, kernel_size=3, stride=stride, padding=1, bias=False)
        self.bn1 = nn.BatchNorm2d(planes)
        self.relu = nn.ReLU(inplace=True)
        self.conv2 = nn.Conv2d(planes, planes, kernel_size=3, stride=1, padding=1, bias=False)
        self.bn2 = nn.BatchNorm2d(planes)
        self.shortcut = nn.Sequential()
        if stride != 1 or in_planes != self.expansion * planes:
            self.shortcut = nn.Sequential(
                nn.Conv2d(in_planes, self.expansion * planes, kernel_size=1, stride=stride, bias=False),
                nn.BatchNorm2d(self.expansion * planes)
            )

    def forward(self, x):
        out = self.relu(self.bn1(self.conv1(x)))
        out = self.bn2(self.conv2(out))
        out += self.shortcut(x)
        out = self.relu(out)
        return out

class TyreFastResNet(nn.Module):
    """
    Lightweight Residual CNN optimized for fast, accurate CPU training & inference.
    Exposes layer3 for Grad-CAM attention heatmap extraction.
    """
    def __init__(self, num_classes=2):
        super().__init__()
        self.in_planes = 32
        self.conv1 = nn.Conv2d(3, 32, kernel_size=5, stride=2, padding=2, bias=False)
        self.bn1 = nn.BatchNorm2d(32)
        self.relu = nn.ReLU(inplace=True)
        self.maxpool = nn.MaxPool2d(kernel_size=3, stride=2, padding=1)
        
        self.layer1 = self._make_layer(32, 2, stride=1)
        self.layer2 = self._make_layer(64, 2, stride=2)
        self.layer3 = self._make_layer(128, 2, stride=2)  # Target for Grad-CAM
        
        self.avgpool = nn.AdaptiveAvgPool2d((1, 1))
        self.dropout = nn.Dropout(0.3)
        self.fc = nn.Linear(128, num_classes)

    def _make_layer(self, planes, num_blocks, stride):
        strides = [stride] + [1] * (num_blocks - 1)
        layers = []
        for s in strides:
            layers.append(BasicBlock(self.in_planes, planes, s))
            self.in_planes = planes * BasicBlock.expansion
        return nn.Sequential(*layers)

    def forward(self, x):
        x = self.relu(self.bn1(self.conv1(x)))
        x = self.maxpool(x)
        x = self.layer1(x)
        x = self.layer2(x)
        x = self.layer3(x)
        x = self.avgpool(x)
        x = torch.flatten(x, 1)
        x = self.dropout(x)
        x = self.fc(x)
        return x

def preprocess_cached_pil(img, is_training=False):
    """Apply domain-safe augmentations on 160x160 PIL image and return normalized tensor."""
    if is_training:
        if random.random() > 0.5:
            img = img.transpose(Image.FLIP_LEFT_RIGHT)
        if random.random() > 0.5:
            angle = random.uniform(-15, 15)
            img = img.rotate(angle, resample=Image.BILINEAR)
        if random.random() > 0.5:
            factor = random.uniform(0.85, 1.15)
            img = ImageEnhance.Brightness(img).enhance(factor)
        if random.random() > 0.5:
            factor = random.uniform(0.85, 1.15)
            img = ImageEnhance.Contrast(img).enhance(factor)
            
    arr = np.array(img, dtype=np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    arr = (arr - mean) / std
    return torch.from_numpy(arr.transpose(2, 0, 1))

class CachedMemoryTyreDataset(Dataset):
    def __init__(self, cached_images, labels, is_training=False):
        self.cached_images = cached_images
        self.labels = labels
        self.is_training = is_training

    def __len__(self):
        return len(self.cached_images)

    def __getitem__(self, idx):
        img = self.cached_images[idx]
        tensor = preprocess_cached_pil(img, is_training=self.is_training)
        label = self.labels[idx]
        return tensor, label

def preload_images_to_memory(records, base_dir, target_size=(160, 160)):
    print(f"Preloading and resizing {len(records)} images to {target_size} in RAM...", flush=True)
    cached = []
    labels = []
    base_path = Path(base_dir)
    for idx, r in enumerate(records):
        p = base_path / r["relative_path"]
        try:
            with Image.open(p) as raw:
                img = raw.convert('RGB').resize(target_size, Image.BILINEAR)
                cached.append(img)
                labels.append(torch.tensor(r["label"], dtype=torch.long))
        except Exception as e:
            print(f"Error loading {p}: {e}", flush=True)
            cached.append(Image.new('RGB', target_size, (128, 128, 128)))
            labels.append(torch.tensor(r["label"], dtype=torch.long))
        if (idx + 1) % 500 == 0 or (idx + 1) == len(records):
            print(f"  Processed {idx + 1}/{len(records)} images", flush=True)
    return cached, labels

def train_and_evaluate(
    split_manifest_path="backend/data/image_splits.json",
    base_dir=".",
    output_model_dir="backend/trained_models/cv_model",
    output_report_path="backend/reports/cv_model_evaluation.json",
    epochs=12,
    batch_size=32,
    lr=6e-4
):
    set_seed(42)
    device = torch.device("cpu")
    print(f"Using compute device: {device}", flush=True)
    
    with open(split_manifest_path, 'r', encoding='utf-8') as f:
        manifest = json.load(f)
        
    train_records = manifest["train"]
    val_records = manifest["val"]
    test_records = manifest["test"]
    
    # Preload all sets into memory once
    t0 = time.time()
    train_imgs, train_lbls = preload_images_to_memory(train_records, base_dir)
    val_imgs, val_lbls = preload_images_to_memory(val_records, base_dir)
    test_imgs, test_lbls = preload_images_to_memory(test_records, base_dir)
    print(f"All images preloaded in {time.time() - t0:.2f}s!", flush=True)
    
    train_dataset = CachedMemoryTyreDataset(train_imgs, train_lbls, is_training=True)
    val_dataset = CachedMemoryTyreDataset(val_imgs, val_lbls, is_training=False)
    test_dataset = CachedMemoryTyreDataset(test_imgs, test_lbls, is_training=False)
    
    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True, num_workers=0)
    val_loader = DataLoader(val_dataset, batch_size=batch_size, shuffle=False, num_workers=0)
    test_loader = DataLoader(test_dataset, batch_size=batch_size, shuffle=False, num_workers=0)
    
    # Class weights for loss
    train_labels_list = [r["label"] for r in train_records]
    class_counts = [train_labels_list.count(0), train_labels_list.count(1)]
    total_samples = len(train_labels_list)
    class_weights = [total_samples / (2.0 * max(1, c)) for c in class_counts]
    weight_tensor = torch.tensor(class_weights, dtype=torch.float32).to(device)
    print(f"Class weights (Good=0, Defective=1): {class_weights}", flush=True)
    
    model = TyreFastResNet(num_classes=2).to(device)
    criterion = nn.CrossEntropyLoss(weight=weight_tensor)
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs, eta_min=1e-5)
    
    best_val_f1 = 0.0
    best_epoch = 0
    history = []
    
    os.makedirs(output_model_dir, exist_ok=True)
    best_model_path = os.path.join(output_model_dir, "best_tyre_model.pt")
    
    print("\n--- Commencing Fast Training Loop ---", flush=True)
    start_train_t = time.time()
    
    for epoch in range(1, epochs + 1):
        ep_t0 = time.time()
        model.train()
        running_loss = 0.0
        train_preds, train_targets = [], []
        
        for images, labels in train_loader:
            optimizer.zero_grad()
            outputs = model(images)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()
            
            running_loss += loss.item() * images.size(0)
            preds = torch.argmax(outputs, dim=1)
            train_preds.extend(preds.numpy())
            train_targets.extend(labels.numpy())
            
        scheduler.step()
        
        train_loss = running_loss / len(train_dataset)
        train_acc = accuracy_score(train_targets, train_preds)
        train_f1 = f1_score(train_targets, train_preds, zero_division=0)
        
        # Validation
        model.eval()
        val_loss_total = 0.0
        val_preds, val_targets = [], []
        with torch.no_grad():
            for images, labels in val_loader:
                outputs = model(images)
                loss = criterion(outputs, labels)
                val_loss_total += loss.item() * images.size(0)
                preds = torch.argmax(outputs, dim=1)
                val_preds.extend(preds.numpy())
                val_targets.extend(labels.numpy())
                
        val_loss = val_loss_total / len(val_dataset)
        val_acc = accuracy_score(val_targets, val_preds)
        val_precision = precision_score(val_targets, val_preds, zero_division=0)
        val_recall = recall_score(val_targets, val_preds, zero_division=0)
        val_f1 = f1_score(val_targets, val_preds, zero_division=0)
        
        epoch_dur = time.time() - ep_t0
        print(f"Epoch [{epoch:02d}/{epochs:02d}] ({epoch_dur:.1f}s) "
              f"Train Loss: {train_loss:.4f} Acc: {train_acc*100:.1f}% | "
              f"Val Loss: {val_loss:.4f} Acc: {val_acc*100:.1f}% F1: {val_f1:.4f} Recall: {val_recall*100:.1f}%", flush=True)
              
        history.append({
            "epoch": epoch,
            "train_loss": round(train_loss, 4),
            "train_acc": round(train_acc, 4),
            "train_f1": round(train_f1, 4),
            "val_loss": round(val_loss, 4),
            "val_acc": round(val_acc, 4),
            "val_precision": round(val_precision, 4),
            "val_recall": round(val_recall, 4),
            "val_f1": round(val_f1, 4),
            "lr": round(optimizer.param_groups[0]['lr'], 6)
        })
        
        if val_f1 > best_val_f1:
            best_val_f1 = val_f1
            best_epoch = epoch
            torch.save({
                'epoch': epoch,
                'model_state_dict': model.state_dict(),
                'val_f1': val_f1,
                'val_acc': val_acc,
                'class_to_idx': manifest["class_to_idx"],
                'architecture': 'TyreFastResNet',
                'input_size': [3, 160, 160],
                'timestamp': datetime.utcnow().isoformat()
            }, best_model_path)
            print(f"  >>> Best model saved at epoch {epoch} (Val F1: {val_f1:.4f})", flush=True)
            
    total_train_time = round(time.time() - start_train_t, 2)
    print(f"\nTraining completed in {total_train_time}s. Best epoch: {best_epoch} (Val F1: {best_val_f1:.4f})", flush=True)
    
    # Test set evaluation
    print("\n--- Evaluating Best Model on Test Set ---", flush=True)
    checkpoint = torch.load(best_model_path, map_location=device, weights_only=False)
    model.load_state_dict(checkpoint['model_state_dict'])
    model.eval()
    
    test_preds, test_targets, test_probs = [], [], []
    with torch.no_grad():
        for images, labels in test_loader:
            outputs = model(images)
            probs = torch.softmax(outputs, dim=1)
            preds = torch.argmax(outputs, dim=1)
            test_preds.extend(preds.numpy())
            test_targets.extend(labels.numpy())
            test_probs.extend(probs[:, 1].numpy())
            
    test_acc = accuracy_score(test_targets, test_preds)
    test_precision = precision_score(test_targets, test_preds, zero_division=0)
    test_recall = recall_score(test_targets, test_preds, zero_division=0)
    test_f1 = f1_score(test_targets, test_preds, zero_division=0)
    test_auc = roc_auc_score(test_targets, test_probs)
    cm = confusion_matrix(test_targets, test_preds)
    
    print("\nTest Evaluation Results:", flush=True)
    print(f"Accuracy:  {test_acc * 100:.2f}%", flush=True)
    print(f"Precision: {test_precision * 100:.2f}%", flush=True)
    print(f"Recall:    {test_recall * 100:.2f}%", flush=True)
    print(f"F1-Score:  {test_f1:.4f}", flush=True)
    print(f"ROC-AUC:   {test_auc:.4f}", flush=True)
    print(f"Confusion Matrix (Rows=True, Cols=Pred):\n{cm}", flush=True)
    
    report = {
        "model_name": "TyreFastResNet",
        "model_version": "1.0.0",
        "architecture": "FastResNet-PyTorch",
        "input_shape": [3, 160, 160],
        "training_timestamp": datetime.utcnow().isoformat(),
        "training_duration_seconds": total_train_time,
        "best_epoch": best_epoch,
        "classes": ["good", "defective"],
        "class_mapping": {"0": "good", "1": "defective"},
        "test_metrics": {
            "accuracy": round(float(test_acc), 4),
            "precision": round(float(test_precision), 4),
            "recall": round(float(test_recall), 4),
            "f1_score": round(float(test_f1), 4),
            "roc_auc": round(float(test_auc), 4),
            "confusion_matrix": {
                "true_negative": int(cm[0, 0]),
                "false_positive": int(cm[0, 1]),
                "false_negative": int(cm[1, 0]),
                "true_positive": int(cm[1, 1])
            }
        },
        "history": history,
        "checkpoint_path": str(best_model_path).replace('\\', '/')
    }
    
    with open(output_report_path, 'w', encoding='utf-8') as f:
        json.dump(report, f, indent=2)
    print(f"Saved evaluation report to {output_report_path}", flush=True)
    return report

if __name__ == "__main__":
    train_and_evaluate(epochs=12, batch_size=32, lr=6e-4)
