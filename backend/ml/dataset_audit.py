"""
Fleet Command AI - Image Dataset Audit and Stratified Split Generation
"""
import os
import json
import hashlib
from pathlib import Path
from PIL import Image
import numpy as np

def compute_image_hash(image_path):
    """Compute MD5 hash of raw image bytes to identify identical files."""
    hasher = hashlib.md5()
    with open(image_path, 'rb') as f:
        buf = f.read(65536)
        while len(buf) > 0:
            hasher.update(buf)
            buf = f.read(65536)
    return hasher.hexdigest()

def audit_and_split_dataset(dataset_dir, output_split_path, output_report_path, seed=42):
    np.random.seed(seed)
    dataset_path = Path(dataset_dir)
    
    classes = ['defective', 'good']
    records = []
    seen_hashes = {}
    duplicate_count = 0
    invalid_count = 0
    
    print(f"Auditing image dataset at: {dataset_path.resolve()}")
    
    for cls in classes:
        cls_dir = dataset_path / cls
        if not cls_dir.exists():
            print(f"Warning: Class directory {cls_dir} does not exist!")
            continue
            
        files = sorted(list(cls_dir.glob("*.*")))
        print(f"Found {len(files)} files in class '{cls}'")
        
        for fpath in files:
            ext = fpath.suffix.lower()
            if ext not in ['.jpg', '.jpeg', '.png', '.webp']:
                invalid_count += 1
                continue
                
            try:
                file_size_kb = fpath.stat().st_size / 1024.0
                file_hash = compute_image_hash(fpath)
                
                if file_hash in seen_hashes:
                    duplicate_count += 1
                    # Record duplicate info but don't drop unless exact collision in same split
                seen_hashes[file_hash] = str(fpath)
                
                with Image.open(fpath) as img:
                    width, height = img.size
                    channels = len(img.getbands())
                    
                records.append({
                    "relative_path": str(fpath.relative_to(dataset_path.parent)).replace('\\', '/'),
                    "filename": fpath.name,
                    "class": cls,
                    "label": 1 if cls == 'defective' else 0,
                    "width": width,
                    "height": height,
                    "aspect_ratio": round(width / max(1, height), 3),
                    "channels": channels,
                    "size_kb": round(file_size_kb, 2),
                    "hash": file_hash
                })
            except Exception as e:
                print(f"Corrupted or unreadable image {fpath.name}: {e}")
                invalid_count += 1

    total_images = len(records)
    print(f"Total valid images verified: {total_images}")
    print(f"Duplicate content instances: {duplicate_count}")
    print(f"Invalid / corrupted images: {invalid_count}")
    
    # Stratified Split (70% Train, 15% Validation, 15% Test)
    defective_records = [r for r in records if r["class"] == "defective"]
    good_records = [r for r in records if r["class"] == "good"]
    
    np.random.shuffle(defective_records)
    np.random.shuffle(good_records)
    
    def split_list(items, train_pct=0.70, val_pct=0.15):
        n = len(items)
        n_train = int(n * train_pct)
        n_val = int(n * val_pct)
        train = items[:n_train]
        val = items[n_train:n_train + n_val]
        test = items[n_train + n_val:]
        return train, val, test
        
    def_train, def_val, def_test = split_list(defective_records)
    good_train, good_val, good_test = split_list(good_records)
    
    train_set = def_train + good_train
    val_set = def_val + good_val
    test_set = def_test + good_test
    
    np.random.shuffle(train_set)
    np.random.shuffle(val_set)
    np.random.shuffle(test_set)
    
    splits_payload = {
        "dataset_dir": str(dataset_path).replace('\\', '/'),
        "classes": classes,
        "class_to_idx": {"good": 0, "defective": 1},
        "total_images": total_images,
        "train_count": len(train_set),
        "val_count": len(val_set),
        "test_count": len(test_set),
        "train": train_set,
        "val": val_set,
        "test": test_set
    }
    
    os.makedirs(os.path.dirname(output_split_path), exist_ok=True)
    with open(output_split_path, 'w', encoding='utf-8') as f:
        json.dump(splits_payload, f, indent=2)
    print(f"Saved split manifest to: {output_split_path}")
    
    widths = [r["width"] for r in records]
    heights = [r["height"] for r in records]
    
    audit_report = {
        "total_images": total_images,
        "class_counts": {
            "defective": len(defective_records),
            "good": len(good_records)
        },
        "class_proportions": {
            "defective": round(len(defective_records) / total_images, 4),
            "good": round(len(good_records) / total_images, 4)
        },
        "split_counts": {
            "train": {
                "total": len(train_set),
                "defective": len(def_train),
                "good": len(good_train)
            },
            "val": {
                "total": len(val_set),
                "defective": len(def_val),
                "good": len(good_val)
            },
            "test": {
                "total": len(test_set),
                "defective": len(def_test),
                "good": len(good_test)
            }
        },
        "dimensions": {
            "min_width": min(widths),
            "max_width": max(widths),
            "avg_width": round(float(np.mean(widths)), 1),
            "min_height": min(heights),
            "max_height": max(heights),
            "avg_height": round(float(np.mean(heights)), 1),
        },
        "duplicate_count": duplicate_count,
        "invalid_count": invalid_count,
        "status": "VALIDATED"
    }
    
    os.makedirs(os.path.dirname(output_report_path), exist_ok=True)
    with open(output_report_path, 'w', encoding='utf-8') as f:
        json.dump(audit_report, f, indent=2)
    print(f"Saved audit report to: {output_report_path}")
    return audit_report

if __name__ == "__main__":
    dataset_dir = "Digital images of defective and good condition tyres"
    output_split_path = "backend/data/image_splits.json"
    output_report_path = "backend/reports/image_dataset_audit.json"
    audit_and_split_dataset(dataset_dir, output_split_path, output_report_path)
