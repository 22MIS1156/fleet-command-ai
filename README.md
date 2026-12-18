# Fleet Command AI
## AI-Based Bus Tyre Failure Prediction, Live Optical Inspection, Route Risk Analysis & Automated Multi-Depot Operations Platform

🌐 **Live GitHub Pages Showcase**: https://22mis1156.github.io/fleet-command-ai/  
📦 **GitHub Repository**: https://github.com/22MIS1156/fleet-command-ai

> *Note on GitHub Pages*: GitHub Pages hosts the static React frontend preview (interactive showcase telemetry + OpenStreetMap route map + backend URL connector). For live PyTorch CV inference, XGBoost/LightGBM predictions, and SQLite persistence, run the FastAPI server locally (`uvicorn backend.app.main:app --port 8000`) or deploy the container using [Dockerfile](Dockerfile) / [render.yaml](render.yaml).

**Fleet Command AI** is a full-stack predictive tyre safety, computer vision inspection, vehicle behaviour analytics, and closed-loop multi-depot logistics platform built for commercial passenger bus fleets. It combines pure PyTorch deep learning (`TyreFastResNet`), an ensemble of 6 tabular predictive maintenance models (`XGBoost`, `LightGBM`, `Random Forest`), OpenCV calibrated optical tread measurement, zero-API-key OpenStreetMap corridor routing, and automated nearby depot replenishment to prevent highway tyre blowouts and eliminate avoidable breakdowns.

---

## 🎯 Problem Statement & Motivation

Heavy commercial buses operate at speeds of 60–90 km/h across 300–600 km/day under high passenger loads and extreme highway temperatures. Tyres degrade non-linearly from thermal carcass stress, wheel misalignment (camber/toe errors), road roughness shocks, under-inflation flex fatigue, and frequent harsh braking.

### Why Visual-Only Driver Checks Fail
- **Hidden Inner Dual Tyres:** On 6-tyre buses (`FL`, `FR`, `RL`, `RR`, `RLL`, `RRR`), inner rear tyres (`RLL`, `RRR`) sit deep inside the wheel well and are practically invisible without a service pit.
- **Unquantified Millimetre Decay:** Visual checks cannot track remaining tread depth in millimetres, inner-vs-outer shoulder asymmetry, or calculate whether a tyre has enough Remaining Useful Life (RUL) to survive a multi-trip festival schedule.
- **Zero Operational Context:** A static glance ignores ambient corridor heat, route roughness, passenger load, and upcoming trip distance.

**Fleet Command AI** closes the entire safety loop from optical camera scan -> ML risk prediction -> route feasibility verification -> automated nearby depot requisition -> physical installation & safety-hold release.

---

## 🌟 Core Capabilities & Architecture Modules

### 1. Computer Vision & Calibrated Tread Depth Inspection
- **Anyline-Style Live Camera Scanner (`LiveCameraPage.jsx`)**: Real-time `getUserMedia` optical scanning HUD with Laplacian blur detection, illumination quality telemetry, 3-zone groove segmentation (`Inner`, `Centre`, `Outer`), rolling measurement stabilisation, freeze-frame inspection, and live confidence overlays.
- **Calibrated Image & Physical Gauge Inspection (`ImageInspectionPage.jsx`)**: Upload tyre images for `TyreFastResNet` defect classification (`GOOD` / `DEFECTIVE` / `NEEDS MANUAL INSPECTION`) with **Grad-CAM** thermal attention overlays, optical metric reference calibration (`mm/px` scaling + groove shadow gradient estimation), and direct ML handoff to compute live RUL, burst risk, health class, and wear rate for the uploaded tyre.
- **Video Frame Stream Inspection (`VideoInspectionPage.jsx`)**: Sequential frame extraction from wheel-rotation inspection videos with temporal defect consensus reporting.
- **Physics-Grounded Calibration Rule**: Strictly avoids fabricating exact physical millimetres from uncalibrated 2D RGB images; requires a calibration target, fiducial reference, or physical depth gauge input and displays uneven wear & shoulder asymmetry indices.

### 2. Predictive Maintenance & Vehicle Meta-Pattern Intelligence
- **Vehicle Behaviour Pattern Analyzer (`VehicleIntelligencePage.jsx`)**: Evaluates 30-day operational telemetry (daily distance, average speed, harsh braking count, aggressive turning, route roughness index, ambient temp, pressure, passenger load, and observed wear rate) into 5 operating profiles:
  - `HIGHWAY_CRUISER`
  - `CITY_STOP_AND_GO`
  - `SEVERE_ROUGH_ROAD`
  - `HIGH_THERMAL_STRESS`
  - `ACCELERATED_WEAR`
- **Meta-Pattern Correlator**: Detects compounded cross-factor failure risks against fleet baselines (e.g., *High Ambient Temp + Heavy Passenger Load -> Thermal Blowout Risk*; *Rough Road + Harsh Braking -> Shoulder Scrub Fatigue*; *High Speed + Low Pressure -> Sidewall Flex Fatigue*).
- **Daily-Usage Time-to-Failure Forecasting**: Computes exact **Days to 3.0 mm Critical Tread** and **Days to RUL Expiration** based on observed wear rate and simulated daily mileage, categorizing tyres into 6 operational action tiers (`IMMEDIATE ACTION`, `BEFORE NEXT JOURNEY`, `WITHIN 24 HOURS`, `WITHIN 7 DAYS`, `ROUTINE INSPECTION`, `NO CURRENT MAINTENANCE REQUIRED`).

### 3. Pre-Departure Safety Gate & Festival Multi-Trip Planner
- **Single-Trip & Multi-Trip Feasibility (`JourneyFeasibilityPage.jsx`)**: Supports 4-tyre (`FL`, `FR`, `RL`, `RR`) and 6-tyre (`FL`, `FR`, `RL`, `RR`, `RLL`, `RRR`) configurations. Calculates cumulative distance across multiple round trips and operating days (e.g., `Chennai -> Madurai` 460 km x 2 x 3 round trips = 2,760 km + safety reserve) before recommending depot inventory tyres for each wheel position.
- **Festival Fleet Dashboard**: Evaluates multiple buses with distinct seasonal schedules (Pongal, Diwali, peak holiday services) to identify tyre shortages, inspection holds, and dispatch readiness across hubs.

### 4. Zero-API-Key Map Engine & Road Hazard Corridor Analysis
- **Interactive OpenStreetMap & Leaflet Engine (`RoutePlanningPage.jsx`)**: Uses zero-API-key OpenStreetMap Standard tiles plus CartoDB Light, Voyager, and Dark Tactical style switchers, with automatic `fitBounds` & container size invalidation.
- **Corridor Hazard & Breakdown Redirection**: Visualizes accident blackspots, pothole clusters, construction zones, active depots, recommended replacement hubs (pulsing green highlight + dashed intercept route), and roadside incident reporting with safe-stop guidance.

### 5. Automated Multi-Depot Replacement System
- **Composite Trigger Evaluation**: Automatically evaluates 7 safety rules (tread depth < 3.0 mm, burst probability >= 40%, health Critical/Poor, defective CV classification, insufficient RUL for route, Urgent/High priority, active dispatch hold).
- **Nearby Compatible Depot Discovery**: Computes Haversine distance and estimated inter-depot logistics transit hours (50 km/h) across 6 regional hubs (`Chennai`, `Salem`, `Trichy`, `Coimbatore`, `Madurai`, `Bengaluru`), filtering strictly by mechanically compatible tyre size/type and positive stock availability.
- **Duplicate Request Prevention & Human Approval Gate**: Idempotently blocks duplicate requisitions for unresolved events while preserving authorised human approval before stock reservation, transfer dispatch, and technician installation.

### 6. Grounded Google Gemini AI Assistant
- **Contextual Mechanical Diagnostics (`AIAssistantDrawer.jsx`)**: Integrates Google Gemini (`gemini-flash-latest`) with automatic grounded fallback to explain Grad-CAM attention regions, ML risk predictions, and wheel alignment recommendations.

---

## 🏗️ System Architecture

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                 Frontend SPA (React 18 + Vite 5 + Tailwind CSS)              │
│       22 Pages • Recharts Telemetry • React-Leaflet OSM • Live Camera HUD    │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │ REST API / JSON (/api/*)
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                  Backend Server (FastAPI + Python 3.12 + Uvicorn)            │
│                      15 API Routers • OpenAPI Swagger UI (/docs)             │
├──────────────────────────────┬───────────────────────────┬───────────────────┤
│   Computer Vision Engine     │   Tabular ML Suite (6)    │ Logistics & Rules │
│ • PyTorch TyreFastResNet     │ • XGBoost Burst Risk      │ • Safety Gate     │
│ • Backward-Hook Grad-CAM     │ • LightGBM RUL & Health   │ • Depot Discovery │
│ • OpenCV 3-Zone Tread Engine │ • Random Forest Wear/Cause│ • Meta-Patterns   │
└──────────────────────────────┴───────────────────────────┴───────────────────┘
                                       │
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                  SQLAlchemy ORM (SQLite fleet_command.db)                    │
│     16 Tables: Buses, Tyres, Depots, Inventories, Requisitions, Transfers,   │
│   Inspections, RoadHazards, VehicleDailySummaries, MetaPatternAnalyses, Logs │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 📊 Machine Learning Models & Empirical Benchmarks

### 1. Computer Vision Defect Classifier (`TyreFastResNet`)
- **Model File**: `backend/trained_models/cv_model/best_tyre_model.pt`
- **Architecture**: Custom PyTorch Deep Residual CNN (`3 x 160 x 160` RGB input, 2 classes: `good`, `defective`) with backward-hook Grad-CAM explainability.
- **Dataset**: 1,856 audited images (1,028 Defective, 828 Good) split 70% Train / 15% Validation / 15% Independent Test (`backend/data/image_splits.json`). *(Raw 2.78 GB training image archive is excluded from Git due to GitHub repository size constraints; pre-trained weights are included directly in the repository.)*
- **Independent Test Metrics (280 unseen images)**:
  - **Accuracy**: `86.43%`
  - **Precision**: `88.24%`
  - **Recall**: `87.10%`
  - **F1-Score**: `0.8766`
  - **ROC-AUC**: `0.9447`
  - **Confusion Matrix**: `107 TN | 18 FP | 20 FN | 135 TP`

### 2. Tabular Predictive Maintenance Suite (30,000 Records, 51 Features)
Trained on `Tire_Rotation_Data.csv` and `Bus_Details.csv` across 1,200 buses using GroupKFold partitioning on `bus_id` (22,322 train / 7,678 test rows; saved in `backend/trained_models/tabular_models/*.joblib`):

| Model Task | Algorithm | Key Performance Metrics |
| :--- | :--- | :--- |
| **Burst Risk Prediction** | XGBoost Classifier | Accuracy: `96.31%` • ROC-AUC: `0.9924` • Recall: `89.73%` • F1: `0.9020` |
| **Remaining Useful Life (RUL)** | LightGBM Regressor | MAE: `4,149.64 km` • RMSE: `5,203.93 km` • R²: `0.8571` |
| **Wear Rate Estimation** | Random Forest Regressor | MAE: `0.0032 mm/1000km` • R²: `0.9939` |
| **Failure Root Cause (10 classes)** | Random Forest Classifier | Accuracy: `93.44%` • Weighted F1: `0.9287` |
| **Maintenance Priority (4 classes)** | LightGBM Classifier | Accuracy: `85.99%` • Weighted F1: `0.8610` |
| **Tyre Health Status (5 classes)** | LightGBM Classifier | Accuracy: `79.43%` • Weighted F1: `0.7924` |

---

## 🛠️ Tech Stack

- **Backend**: Python 3.12, FastAPI, Uvicorn, SQLAlchemy ORM, Pydantic v2, PyJWT
- **Frontend**: React 18, Vite 5, Tailwind CSS, Lucide Icons, Recharts, React-Leaflet + OpenStreetMap / CartoDB
- **Computer Vision & ML**: PyTorch, Torchvision, OpenCV, Scikit-Learn, XGBoost, LightGBM, SHAP, Joblib
- **AI Reasoning**: Google Gemini API (`gemini-flash-latest`)
- **Containerization & Cloud Deploy**: Docker (multi-stage build), Render (`render.yaml`), Railway/Heroku (`Procfile`), GitHub Actions CI

---

## 📁 Directory Structure

```
Tyre_fleet/
├── backend/
│   ├── app/
│   │   ├── api/                 # 15 FastAPI API router modules (/api/*)
│   │   ├── core/                # Settings & environment configuration
│   │   ├── models/              # SQLAlchemy ORM models (16 tables) & auto-seeder
│   │   ├── schemas/             # Pydantic validation schemas
│   │   ├── services/            # CV, Grad-CAM, Tread, Routing, Depots, Meta-Pattern services
│   │   └── main.py              # FastAPI entrypoint & static React SPA server
│   ├── data/                    # Stratified CV split manifests
│   ├── ml/                      # Model training & audit scripts (train_cv.py, train_tabular.py)
│   ├── reports/                 # JSON evaluation benchmarks
│   ├── tests/                   # End-to-end scenario & advanced module verification suites
│   └── trained_models/          # Pre-trained PyTorch (.pt) & Joblib tabular weights
├── frontend/
│   ├── src/
│   │   ├── components/          # Sidebar, Navbar, AIAssistantDrawer
│   │   ├── pages/               # 22 interactive pages
│   │   ├── services/api.js      # REST API client
│   │   └── App.jsx              # Application layout & routing
│   ├── dist/                    # Pre-built production bundle
│   └── package.json
├── Bus_Details.csv              # 1,200 fleet bus master records
├── Tire_Rotation_Data.csv       # 30,000 tyre telemetry records
├── Project_Report_AI_Tyre_Tread_System.docx  # Complete academic/engineering project report
├── figures/                     # Architecture & evaluation figures
├── Dockerfile                   # Multi-stage production container build
├── render.yaml                  # Render one-click Blueprint deployment config
├── Procfile                     # PaaS web process definition
├── requirements.txt             # Python dependencies
├── .env.example                 # Environment variables template
└── README.md
```

---

## 🚀 Quickstart (Local Development & Production Run)

### 1. Prerequisites
- Python 3.10+ (tested on Python 3.12)
- Node.js 18+ and npm

### 2. Configure Environment Variables
```bash
cp .env.example .env
# Optional: set GEMINI_API_KEY in .env for live cloud Gemini explanations
```

### 3. Install Backend Dependencies & Launch Unified Server
On startup, FastAPI automatically creates the SQLite schema, seeds the 6 depots, 50 buses (with 300 tyres), user roles, and serves both the `/api` endpoints and the compiled React SPA at port `8000`:

```bash
pip install -r requirements.txt
uvicorn backend.app.main:app --host 0.0.0.0 --port 8000
```
- **Application UI**: `http://localhost:8000`
- **API Swagger Docs**: `http://localhost:8000/docs`
- **Health Endpoint**: `http://localhost:8000/health`

### 4. Frontend Development Mode (Optional Hot Reload)
```bash
cd frontend
npm install
npm run dev
```
And build for production anytime with:
```bash
npm --prefix frontend run build
```

---

## 🐳 Production Deployment (Docker / Render / Railway)

### Option A: Docker Container
```bash
docker build -t fleet-command-ai .
docker run -p 8000:8000 -e GEMINI_API_KEY=your_key_here fleet-command-ai
```

### Option B: Render (Blueprint)
1. Push or fork this repository on GitHub.
2. In Render Dashboard, select **New -> Blueprint** and connect the repository (`render.yaml` is automatically detected).
3. Optionally supply `GEMINI_API_KEY` in the environment prompt and deploy. The `/health` check verifies both API startup and ML model loading.

### Option C: Railway / Procfile PaaS
Connect the GitHub repository on Railway; `Procfile` (`web: uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8000}`) starts the unified backend + frontend service automatically.

---

## 🧪 Verification & Test Suites

Run both automated verification suites:

```bash
# 1. Core 10-scenario end-to-end fleet lifecycle verification
python backend/tests/test_scenario.py

# 2. Advanced depot automation, map tiles, vehicle pattern & meta-pattern suite (8 tests)
python backend/tests/verify_advanced_modules.py
```

---

## 🛡️ Operational Disclaimer
Fleet Command AI is designed as a decision-support and predictive maintenance platform. All safety-critical dispatch authorizations, stock reservations, and mechanical wheel installations require final sign-off from authorised fleet maintenance personnel using calibrated inspection tools.
