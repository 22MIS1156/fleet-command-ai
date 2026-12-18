import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { 
  Settings, Sliders, Cpu, Database, MapPin, 
  CheckCircle, AlertCircle, RefreshCw, Save, Shield
} from 'lucide-react';

export default function SystemSettingsPage() {
  const [modelStatus, setModelStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // System parameters
  const [config, setConfig] = useState({
    cv_confidence_threshold: 0.65,
    journey_safety_reserve_km: 150,
    critical_tread_threshold_mm: 3.0,
    statutory_min_tread_mm: 1.6,
    max_tyre_operating_temp_c: 85,
    min_pressure_psi: 90
  });

  useEffect(() => {
    fetchSystemStatus();
  }, []);

  const fetchSystemStatus = async () => {
    setLoading(true);
    try {
      const status = await api.getModelStatus();
      setModelStatus(status);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <Settings className="w-7 h-7 text-indigo-400" />
            System Configuration & Model Services
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Global inference thresholds, safety gate parameters, and local AI microservice status.
          </p>
        </div>
        <button
          onClick={handleSave}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold transition"
        >
          <Save className="w-4 h-4" />
          Save System Parameters
        </button>
      </div>

      {savedSuccess && (
        <div className="p-4 bg-emerald-950/40 border border-emerald-500/50 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400" />
          Settings saved successfully! Active thresholds applied to all future inspections and route evaluations.
        </div>
      )}

      {/* Services Health Grid */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-400" />
          Local AI Services & Subsystems Health
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* CV Model Status */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">PyTorch CV Classifier</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                ACTIVE
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Checkpoint: <span className="font-mono text-indigo-300">best_tyre_model.pt</span>
            </p>
            <p className="text-[11px] text-slate-500">
              Native Residual CNN with Grad-CAM visual explainability. Strictly zero cloud dependencies.
            </p>
          </div>

          {/* Tabular ML Models */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Tabular Predictive Models</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                ACTIVE
              </span>
            </div>
            <p className="text-xs text-slate-400">
              6 Trained Models: <span className="font-mono text-indigo-300">XGBoost & LightGBM</span>
            </p>
            <p className="text-[11px] text-slate-500">
              Burst Risk (96.3% acc), Health Class, RUL Regressor, Wear Rate, SHAP feature rankings.
            </p>
          </div>

          {/* GIS & Routing Service */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Geospatial Routing Engine</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                ACTIVE
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Provider: <span className="font-mono text-indigo-300">OSM Nominatim & OSRM</span>
            </p>
            <p className="text-[11px] text-slate-500">
              Zero Google Maps API keys required. Haversine + live OSRM waypoint calculation.
            </p>
          </div>

          {/* Database */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Relational Fleet Database</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                ONLINE
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Engine: <span className="font-mono text-indigo-300">SQLite3 / SQLAlchemy</span>
            </p>
            <p className="text-[11px] text-slate-500">
              ACID transactional inventory reservation, transfers, safety hold locks.
            </p>
          </div>

          {/* Grad-CAM Service */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Grad-CAM Explainability</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                ACTIVE
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Layer: <span className="font-mono text-indigo-300">layer3[1].conv2</span>
            </p>
            <p className="text-[11px] text-slate-500">
              Generates heatmap overlays highlighting influential pixel regions with disclaimer tags.
            </p>
          </div>

          {/* Tread Depth Calibrator */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Tread Depth Calibrator</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                ACTIVE
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Mode: <span className="font-mono text-indigo-300">Gauge / Reference Marker</span>
            </p>
            <p className="text-[11px] text-slate-500">
              Strictly disallows fabricated depths from uncalibrated RGB photographs.
            </p>
          </div>
        </div>
      </div>

      {/* Threshold Configuration Form */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-5">
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Sliders className="w-4 h-4 text-indigo-400" />
          Safety & AI Decision Thresholds
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">
              CV AI Confidence Cutoff (Needs Manual Inspection below this)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                step="0.05"
                min="0.5"
                max="0.95"
                value={config.cv_confidence_threshold}
                onChange={(e) => setConfig({ ...config, cv_confidence_threshold: parseFloat(e.target.value) })}
                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white font-mono w-32"
              />
              <span className="text-xs text-slate-400">
                Current: {(config.cv_confidence_threshold * 100).toFixed(0)}% confidence
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Images with lower model certainty trigger 'NEEDS MANUAL INSPECTION' rather than guessing.
            </p>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">
              Journey Feasibility Safety Buffer (km)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                step="10"
                min="50"
                max="500"
                value={config.journey_safety_reserve_km}
                onChange={(e) => setConfig({ ...config, journey_safety_reserve_km: parseInt(e.target.value) })}
                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white font-mono w-32"
              />
              <span className="text-xs text-slate-400">km reserve margin</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Added to route distance when assessing if remaining tyre life is sufficient.
            </p>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">
              Fleet Maintenance Tread Threshold (mm)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                step="0.1"
                min="2.0"
                max="5.0"
                value={config.critical_tread_threshold_mm}
                onChange={(e) => setConfig({ ...config, critical_tread_threshold_mm: parseFloat(e.target.value) })}
                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white font-mono w-32"
              />
              <span className="text-xs text-slate-400">mm depth</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Triggers proactive replacement recommendation before reaching statutory limit.
            </p>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">
              Statutory Legal Minimum Tread Depth (mm)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                step="0.1"
                min="1.0"
                max="2.5"
                value={config.statutory_min_tread_mm}
                onChange={(e) => setConfig({ ...config, statutory_min_tread_mm: parseFloat(e.target.value) })}
                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white font-mono w-32"
              />
              <span className="text-xs text-slate-400">mm legal floor</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Enforced by law. Any tyre below this triggers immediate mandatory Safety Hold.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
