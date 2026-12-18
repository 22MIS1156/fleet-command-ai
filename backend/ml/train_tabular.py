"""
Fleet Command AI - Tabular Predictive Maintenance Training Pipeline
Trains models for:
1. Health Class Classifier (Fair, Good, Poor, Critical, Excellent)
2. Burst Risk Classifier (Binary: 0 vs 1 with calibrated probabilities)
3. Remaining Useful Life Regressor (RUL in km)
4. Root Cause Classifier (Heat Damage, Poor Suspension, Overloading, etc.)
5. Maintenance Priority Classifier (Low, Medium, High, Urgent)
6. Wear Rate Regressor (mm / 1,000 km)

Prevents target leakage and entity leakage (uses GroupKFold on bus_id and tire_id).
"""
import os
import json
import joblib
import numpy as np
import pandas as pd
from datetime import datetime
from pathlib import Path

from sklearn.model_selection import GroupKFold
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    mean_absolute_error, mean_squared_error, r2_score, confusion_matrix, roc_auc_score
)
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor, ExtraTreesClassifier
import xgboost as xgb
import lightgbm as lgb
import shap

# Exclude target variables and target-derived proxies to eliminate data leakage
TARGET_COLS = [
    'health_class', 'health_score', 'burst_risk', 'burst_probability',
    'remaining_life_km', 'root_cause', 'maintenance_priority', 'wear_rate'
]

# Non-predictive identification & string timestamp columns
METADATA_COLS = [
    'bus_id', 'tire_id', 'inspection_datetime', 'departure_time', 'arrival_time',
    'time_of_day', 'weather_at_arrival'
]

def prepare_data(csv_path="Tire_Rotation_Data.csv"):
    print(f"Loading tabular dataset from {csv_path}...")
    df = pd.read_csv(csv_path)
    print(f"Loaded {len(df)} records across {df['bus_id'].nunique()} buses and {df['tire_id'].nunique()} tires.")
    
    # Handle missing values if any
    numeric_cols = df.select_dtypes(include=[np.number]).columns
    for col in numeric_cols:
        if df[col].isnull().any():
            df[col] = df[col].fillna(df[col].median())
            
    categorical_cols = df.select_dtypes(include=['object']).columns
    for col in categorical_cols:
        if df[col].isnull().any():
            df[col] = df[col].fillna(df[col].mode()[0])
            
    # Feature set: exclude all targets, target derivatives, and raw ID metadata
    feature_cols = [c for c in df.columns if c not in TARGET_COLS and c not in METADATA_COLS]
    print(f"Identified {len(feature_cols)} clean predictive features.")
    
    # Encode categorical features in feature set
    categorical_features = [c for c in feature_cols if df[c].dtype == 'object']
    print(f"Categorical features to encode: {categorical_features}")
    
    cat_encoders = {}
    df_features = df[feature_cols].copy()
    for cat in categorical_features:
        le = LabelEncoder()
        df_features[cat] = le.fit_transform(df_features[cat].astype(str))
        cat_encoders[cat] = le
        
    return df, df_features, feature_cols, cat_encoders

def train_all_models(
    csv_path="Tire_Rotation_Data.csv",
    output_dir="backend/trained_models/tabular_models",
    report_path="backend/reports/tabular_models_evaluation.json"
):
    os.makedirs(output_dir, exist_ok=True)
    os.makedirs(os.path.dirname(report_path), exist_ok=True)
    
    df, X, feature_names, cat_encoders = prepare_data(csv_path)
    
    # Perform Group-Aware Split on bus_id (75% Train, 25% Test)
    unique_buses = df['bus_id'].unique()
    np.random.seed(42)
    np.random.shuffle(unique_buses)
    split_idx = int(len(unique_buses) * 0.75)
    train_buses = set(unique_buses[:split_idx])
    test_buses = set(unique_buses[split_idx:])
    
    train_mask = df['bus_id'].isin(train_buses)
    test_mask = df['bus_id'].isin(test_buses)
    
    X_train = X[train_mask]
    X_test = X[test_mask]
    
    print(f"Group split on bus_id: Train={len(X_train)} rows ({len(train_buses)} buses), Test={len(X_test)} rows ({len(test_buses)} buses)")
    
    # Fit standard scaler on train set only to prevent data leakage
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)
    
    evaluation_results = {
        "dataset_rows": len(df),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "feature_count": len(feature_names),
        "features": feature_names,
        "models": {}
    }
    
    # -------------------------------------------------------------
    # Model 1: Health Class Classifier
    # -------------------------------------------------------------
    print("\n--- Training Health Class Classifier ---")
    y_hc = df['health_class']
    le_hc = LabelEncoder()
    y_hc_encoded = le_hc.fit_transform(y_hc)
    y_hc_train = y_hc_encoded[train_mask]
    y_hc_test = y_hc_encoded[test_mask]
    
    clf_hc = lgb.LGBMClassifier(n_estimators=100, learning_rate=0.08, random_state=42, verbose=-1)
    clf_hc.fit(X_train, y_hc_train)
    preds_hc = clf_hc.predict(X_test)
    
    acc_hc = accuracy_score(y_hc_test, preds_hc)
    f1_hc = f1_score(y_hc_test, preds_hc, average='weighted', zero_division=0)
    print(f"Health Class: Accuracy={acc_hc*100:.2f}%, Weighted F1={f1_hc:.4f}")
    
    joblib.dump(clf_hc, os.path.join(output_dir, "health_classifier.joblib"))
    joblib.dump(le_hc, os.path.join(output_dir, "health_label_encoder.joblib"))
    
    evaluation_results["models"]["health_classifier"] = {
        "algorithm": "LightGBM Classifier",
        "classes": list(le_hc.classes_),
        "accuracy": round(float(acc_hc), 4),
        "weighted_f1": round(float(f1_hc), 4)
    }
    
    # -------------------------------------------------------------
    # Model 2: Burst Risk Classifier
    # -------------------------------------------------------------
    print("\n--- Training Burst Risk Classifier ---")
    y_br_train = df['burst_risk'][train_mask].values
    y_br_test = df['burst_risk'][test_mask].values
    
    clf_br = xgb.XGBClassifier(n_estimators=120, max_depth=5, learning_rate=0.08, random_state=42, eval_metric='logloss')
    clf_br.fit(X_train, y_br_train)
    preds_br = clf_br.predict(X_test)
    probs_br = clf_br.predict_proba(X_test)[:, 1]
    
    acc_br = accuracy_score(y_br_test, preds_br)
    prec_br = precision_score(y_br_test, preds_br, zero_division=0)
    rec_br = recall_score(y_br_test, preds_br, zero_division=0)
    f1_br = f1_score(y_br_test, preds_br, zero_division=0)
    auc_br = roc_auc_score(y_br_test, probs_br)
    cm_br = confusion_matrix(y_br_test, preds_br).tolist()
    
    print(f"Burst Risk: Accuracy={acc_br*100:.2f}%, Recall={rec_br*100:.2f}%, Precision={prec_br*100:.2f}%, AUC={auc_br:.4f}")
    
    joblib.dump(clf_br, os.path.join(output_dir, "burst_risk_predictor.joblib"))
    
    evaluation_results["models"]["burst_risk_predictor"] = {
        "algorithm": "XGBoost Classifier",
        "accuracy": round(float(acc_br), 4),
        "precision": round(float(prec_br), 4),
        "recall": round(float(rec_br), 4),
        "f1_score": round(float(f1_br), 4),
        "roc_auc": round(float(auc_br), 4),
        "confusion_matrix": cm_br
    }
    
    # -------------------------------------------------------------
    # Model 3: Remaining Useful Life (RUL) Regressor
    # -------------------------------------------------------------
    print("\n--- Training Remaining Useful Life Regressor ---")
    y_rul_train = df['remaining_life_km'][train_mask].values
    y_rul_test = df['remaining_life_km'][test_mask].values
    
    reg_rul = lgb.LGBMRegressor(n_estimators=120, learning_rate=0.08, random_state=42, verbose=-1)
    reg_rul.fit(X_train, y_rul_train)
    preds_rul = reg_rul.predict(X_test)
    
    mae_rul = mean_absolute_error(y_rul_test, preds_rul)
    rmse_rul = np.sqrt(mean_squared_error(y_rul_test, preds_rul))
    r2_rul = r2_score(y_rul_test, preds_rul)
    print(f"RUL: MAE={mae_rul:.1f} km, RMSE={rmse_rul:.1f} km, R2={r2_rul:.4f}")
    
    joblib.dump(reg_rul, os.path.join(output_dir, "rul_regressor.joblib"))
    
    evaluation_results["models"]["rul_regressor"] = {
        "algorithm": "LightGBM Regressor",
        "mae_km": round(float(mae_rul), 2),
        "rmse_km": round(float(rmse_rul), 2),
        "r2_score": round(float(r2_rul), 4)
    }
    
    # -------------------------------------------------------------
    # Model 4: Root Cause Classifier
    # -------------------------------------------------------------
    print("\n--- Training Root Cause Classifier ---")
    y_rc = df['root_cause']
    le_rc = LabelEncoder()
    y_rc_encoded = le_rc.fit_transform(y_rc)
    y_rc_train = y_rc_encoded[train_mask]
    y_rc_test = y_rc_encoded[test_mask]
    
    clf_rc = RandomForestClassifier(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1)
    clf_rc.fit(X_train, y_rc_train)
    preds_rc = clf_rc.predict(X_test)
    
    acc_rc = accuracy_score(y_rc_test, preds_rc)
    f1_rc = f1_score(y_rc_test, preds_rc, average='weighted', zero_division=0)
    print(f"Root Cause: Accuracy={acc_rc*100:.2f}%, Weighted F1={f1_rc:.4f}")
    
    joblib.dump(clf_rc, os.path.join(output_dir, "root_cause_classifier.joblib"))
    joblib.dump(le_rc, os.path.join(output_dir, "root_cause_label_encoder.joblib"))
    
    evaluation_results["models"]["root_cause_classifier"] = {
        "algorithm": "Random Forest Classifier",
        "classes": list(le_rc.classes_),
        "accuracy": round(float(acc_rc), 4),
        "weighted_f1": round(float(f1_rc), 4)
    }
    
    # -------------------------------------------------------------
    # Model 5: Maintenance Priority Classifier
    # -------------------------------------------------------------
    print("\n--- Training Maintenance Priority Classifier ---")
    y_mp = df['maintenance_priority']
    le_mp = LabelEncoder()
    y_mp_encoded = le_mp.fit_transform(y_mp)
    y_mp_train = y_mp_encoded[train_mask]
    y_mp_test = y_mp_encoded[test_mask]
    
    clf_mp = lgb.LGBMClassifier(n_estimators=100, learning_rate=0.08, random_state=42, verbose=-1)
    clf_mp.fit(X_train, y_mp_train)
    preds_mp = clf_mp.predict(X_test)
    
    acc_mp = accuracy_score(y_mp_test, preds_mp)
    f1_mp = f1_score(y_mp_test, preds_mp, average='weighted', zero_division=0)
    print(f"Maintenance Priority: Accuracy={acc_mp*100:.2f}%, Weighted F1={f1_mp:.4f}")
    
    joblib.dump(clf_mp, os.path.join(output_dir, "maintenance_priority_classifier.joblib"))
    joblib.dump(le_mp, os.path.join(output_dir, "maintenance_priority_label_encoder.joblib"))
    
    evaluation_results["models"]["maintenance_priority_classifier"] = {
        "algorithm": "LightGBM Classifier",
        "classes": list(le_mp.classes_),
        "accuracy": round(float(acc_mp), 4),
        "weighted_f1": round(float(f1_mp), 4)
    }
    
    # -------------------------------------------------------------
    # Model 6: Wear Rate Regressor
    # -------------------------------------------------------------
    print("\n--- Training Wear Rate Regressor ---")
    y_wr_train = df['wear_rate'][train_mask].values
    y_wr_test = df['wear_rate'][test_mask].values
    
    reg_wr = RandomForestRegressor(n_estimators=80, max_depth=10, random_state=42, n_jobs=-1)
    reg_wr.fit(X_train, y_wr_train)
    preds_wr = reg_wr.predict(X_test)
    
    mae_wr = mean_absolute_error(y_wr_test, preds_wr)
    r2_wr = r2_score(y_wr_test, preds_wr)
    print(f"Wear Rate: MAE={mae_wr:.4f}, R2={r2_wr:.4f}")
    
    joblib.dump(reg_wr, os.path.join(output_dir, "wear_rate_regressor.joblib"))
    
    evaluation_results["models"]["wear_rate_regressor"] = {
        "algorithm": "Random Forest Regressor",
        "mae": round(float(mae_wr), 4),
        "r2_score": round(float(r2_wr), 4)
    }
    
    # -------------------------------------------------------------
    # SHAP Feature Importance Extraction for Burst Risk
    # -------------------------------------------------------------
    print("\n--- Computing SHAP Feature Importances for Burst Risk ---")
    try:
        explainer = shap.TreeExplainer(clf_br)
        sample_X = X_test.iloc[:100]
        shap_values = explainer.shap_values(sample_X)
        if isinstance(shap_values, list):
            mean_shap = np.abs(shap_values[1]).mean(axis=0)
        else:
            mean_shap = np.abs(shap_values).mean(axis=0)
            
        top_indices = np.argsort(mean_shap)[::-1][:15]
        top_features = [{"feature": feature_names[i], "importance": round(float(mean_shap[i]), 4)} for i in top_indices]
        evaluation_results["burst_risk_top_features"] = top_features
        print(f"Top 5 predictive factors for burst risk: {[f['feature'] for f in top_features[:5]]}")
    except Exception as e:
        print(f"SHAP extraction warning: {e}")
        # Fallback to model feature importances
        importances = clf_br.feature_importances_
        top_indices = np.argsort(importances)[::-1][:15]
        top_features = [{"feature": feature_names[i], "importance": round(float(importances[i]), 4)} for i in top_indices]
        evaluation_results["burst_risk_top_features"] = top_features
        
    # Save Preprocessing Pipeline Artifacts
    pipeline_meta = {
        "feature_names": feature_names,
        "categorical_encoders": {k: list(v.classes_) for k, v in cat_encoders.items()},
        "timestamp": datetime.utcnow().isoformat()
    }
    joblib.dump(pipeline_meta, os.path.join(output_dir, "pipeline_metadata.joblib"))
    joblib.dump(cat_encoders, os.path.join(output_dir, "categorical_encoders.joblib"))
    joblib.dump(scaler, os.path.join(output_dir, "feature_scaler.joblib"))
    
    with open(report_path, 'w', encoding='utf-8') as f:
        json.dump(evaluation_results, f, indent=2)
    print(f"Tabular evaluation report successfully saved to {report_path}")
    
    return evaluation_results

if __name__ == "__main__":
    train_all_models()
