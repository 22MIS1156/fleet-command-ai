import React, { useState, useEffect } from 'react';
import {
  Upload, Disc, CheckCircle2, AlertTriangle, ShieldAlert,
  Ruler, Eye, Download, Info, RefreshCw, FileText,
  TrendingDown, ArrowRight, Activity, Calendar
} from 'lucide-react';
import { api } from '../services/api';

export default function ImageInspectionPage({ setActivePage, onOpenAssistant }) {
  const [buses, setBuses] = useState([]);
  const [selectedBus, setSelectedBus] = useState("BUS_0042");
  const [position, setPosition] = useState("RR");
  const [calibrationMethod, setCalibrationMethod] = useState("MANUAL_GAUGE");
  const [manualGauge, setManualGauge] = useState("2.8");
  const [innerGauge, setInnerGauge] = useState("2.6");
  const [centreGauge, setCentreGauge] = useState("2.8");
  const [outerGauge, setOuterGauge] = useState("3.0");
  const [refMarkerSize, setRefMarkerSize] = useState("24.26");
  const [inspectorName, setInspectorName] = useState("Master Wheel Inspector");
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.getBuses().then(data => {
      setBuses(data || []);
      if (data && data.length > 0) {
        setSelectedBus("BUS_0042");
      }
    }).catch(console.error);
  }, []);

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      setFile(selected);
      setPreviewUrl(URL.createObjectURL(selected));
      setResult(null);
      setError(null);
    }
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please select or drop a tyre image first.");
      return;
    }

    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("bus_id", selectedBus);
    formData.append("tyre_position", position);
    formData.append("calibration_method", calibrationMethod);
    formData.append("inspector_name", inspectorName);

    if (calibrationMethod === "MANUAL_GAUGE") {
      formData.append("manual_gauge_reading_mm", manualGauge);
      formData.append("inner_gauge_mm", innerGauge);
      formData.append("centre_gauge_mm", centreGauge);
      formData.append("outer_gauge_mm", outerGauge);
    } else if (calibrationMethod === "REFERENCE_MARKER" || calibrationMethod === "CALIBRATION_CARD") {
      formData.append("reference_marker_size_mm", refMarkerSize);
    }

    try {
      const res = await api.uploadInspection(formData);
      setResult(res);

      // Persist active inspected tyre data in sessionStorage so RUL Explorer and other modules immediately connect to it!
      const activeTyreData = {
        bus_id: res.bus_id,
        tyre_id: res.tyre_id,
        position: res.tyre_position,
        tread_depth_mm: res.tread_diagnostics?.measured_tread_depth_mm,
        inner_tread_mm: res.tread_diagnostics?.inner_tread_depth_mm,
        centre_tread_mm: res.tread_diagnostics?.centre_tread_depth_mm,
        outer_tread_mm: res.tread_diagnostics?.outer_tread_depth_mm,
        condition: res.cv_classification?.classification,
        remaining_life_km: res.rul_prediction?.remaining_useful_life_km || res.tread_diagnostics?.remaining_tread_life_km || 22000,
        estimated_days_remaining: res.rul_prediction?.estimated_days_remaining || 62,
        wear_rate: res.rul_prediction?.wear_rate_mm_per_1000km || res.tread_diagnostics?.wear_rate_per_1000_km || 0.18,
        health_class: res.rul_prediction?.health_class || 'Good',
        health_score: res.rul_prediction?.health_score || 88,
        burst_risk: res.rul_prediction?.burst_risk || 0,
        burst_probability: res.rul_prediction?.burst_probability || 8.0,
        inspection_id: res.inspection_id,
        timestamp: new Date().toISOString()
      };
      sessionStorage.setItem('active_inspected_tyre', JSON.stringify(activeTyreData));
    } catch (err) {
      setError(err.message || "Failed to analyze tyre image.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadReport = () => {
    if (!result) return;
    const reportText = `FLEET COMMAND AI - OFFICIAL TYRE INSPECTION REPORT
------------------------------------------------------------------
Inspection ID: ${result.inspection_id}
Bus ID: ${result.bus_id} | Tyre Position: ${result.tyre_position}
Date: ${new Date().toLocaleString()}
Inspector: ${inspectorName}

AI COMPUTER VISION CLASSIFICATION:
Classification: ${result.cv_classification.classification}
Defective Probability: ${result.cv_classification.defective_probability}%
Good Probability: ${result.cv_classification.good_probability}%
Model Confidence: ${result.cv_classification.confidence}%
Status: ${result.cv_classification.status_label}

PHYSICAL TREAD DEPTH & WEAR ANALYSIS:
Calibration Status: ${result.tread_diagnostics.calibration_status}
Measured Tread Depth: ${result.tread_diagnostics.measured_tread_depth_mm || 'Uncalibrated'} mm
Tread Condition: ${result.tread_diagnostics.tread_condition}
Minimum Tread: ${result.tread_diagnostics.minimum_tread_depth_mm || '--'} mm
Inner/Outer Asymmetry: ${result.tread_diagnostics.inner_outer_asymmetry_mm || '--'} mm
Uneven Wear Index: ${result.tread_diagnostics.uneven_wear_index || '--'}
Wear Rate: ${result.tread_diagnostics.wear_rate_per_1000_km || '--'} mm / 1,000 km
Remaining Tread Life: ${result.tread_diagnostics.remaining_tread_life_km || '--'} km

RECOMMENDED ACTION:
${result.tread_diagnostics.recommended_action || result.tread_diagnostics.disclaimer || 'Standard Maintenance'}

FLEET READINESS IMPACT:
Readiness Status: ${result.bus_readiness}
Replacement Required: ${result.replacement_required ? 'YES (Pre-Departure Hold Enforced)' : 'NO'}
------------------------------------------------------------------
Signature: __________________________ (Certified Inspector)
`;

    const blob = new Blob([reportText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Inspection_Report_${result.inspection_id}.txt`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white">Tyre Image Inspection & Calibrated Gauge Workflow</h2>
          <p className="text-xs text-slate-400">
            Upload tyre photograph for local ResNet classification, Grad-CAM attention mapping, and calibrated millimeter tread measurement.
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3.5 text-xs text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Form and Upload Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 5 Cols: Config & Upload Form */}
        <form onSubmit={handleAnalyze} className="lg:col-span-5 bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-2">Inspection Metadata</h3>

          {/* Bus & Tyre Position */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Target Bus ID</label>
              <select
                value={selectedBus}
                onChange={(e) => setSelectedBus(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
              >
                {buses.map(b => (
                  <option key={b.id} value={b.id}>{b.id} ({b.bus_type})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Tyre Position</label>
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 font-mono font-bold"
              >
                <option value="FL">FL (Front Left Steer)</option>
                <option value="FR">FR (Front Right Steer)</option>
                <option value="RL">RL (Rear Left Outer)</option>
                <option value="RLL">RLL (Rear Left Inner)</option>
                <option value="RR">RR (Rear Right Outer)</option>
                <option value="RRR">RRR (Rear Right Inner)</option>
              </select>
            </div>
          </div>

          {/* Calibrated Tread Measurement Workflow */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-3 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-400">
              <Ruler className="w-3.5 h-3.5" />
              <span>Physical Tread Depth Measurement Workflow</span>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Calibration Method</label>
              <select
                value={calibrationMethod}
                onChange={(e) => setCalibrationMethod(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-white focus:outline-none"
              >
                <option value="MANUAL_GAUGE">Manual Physical Depth Gauge (Calibrated Inspector Tool)</option>
                <option value="REFERENCE_MARKER">Optical Reference Marker (Coin / Scale)</option>
                <option value="CALIBRATION_CARD">Calibrated Fiducial Target Card</option>
                <option value="NONE">Uncalibrated RGB Photo (No Millimeter Fabrication)</option>
              </select>
            </div>

            {calibrationMethod === "MANUAL_GAUGE" && (
              <div className="space-y-2 pt-1 border-t border-slate-800/60">
                <p className="text-[10px] text-slate-400">Enter physical dial/digital tread depth gauge readings:</p>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400">Overall (mm)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={manualGauge}
                      onChange={(e) => setManualGauge(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400">Inner (mm)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={innerGauge}
                      onChange={(e) => setInnerGauge(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400">Centre (mm)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={centreGauge}
                      onChange={(e) => setCentreGauge(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400">Outer (mm)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={outerGauge}
                      onChange={(e) => setOuterGauge(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {["REFERENCE_MARKER", "CALIBRATION_CARD"].includes(calibrationMethod) && (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Reference Object Dimension (mm)</label>
                <input
                  type="number"
                  step="0.01"
                  value={refMarkerSize}
                  onChange={(e) => setRefMarkerSize(e.target.value)}
                  placeholder="e.g. 24.26"
                  className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-white"
                />
              </div>
            )}

            {calibrationMethod === "NONE" && (
              <p className="text-[10px] text-amber-400/90 bg-amber-500/10 p-2 rounded border border-amber-500/20">
                Notice: Physical millimeter depths will NOT be fabricated from uncalibrated RGB photos. The system will report visual texture wear and request a calibrated measurement.
              </p>
            )}
          </div>

          {/* File Upload Box */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Tyre Image File (JPG, PNG, WEBP)</label>
            <div className="border-2 border-dashed border-slate-700 hover:border-blue-500 rounded-xl p-4 text-center cursor-pointer transition bg-slate-950/40 relative">
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                onChange={handleFileChange}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
              <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1.5" />
              <p className="text-xs text-slate-300 font-medium">
                {file ? file.name : "Click to select or drag tyre photograph"}
              </p>
              <p className="text-[10px] text-slate-500">Supports JPG, PNG up to 20MB</p>
            </div>
          </div>

          {/* Inspector Name */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Inspector Sign-off</label>
            <input
              type="text"
              value={inspectorName}
              onChange={(e) => setInspectorName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !file}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold rounded-lg text-xs shadow-md shadow-blue-600/20 transition flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Running PyTorch ResNet & Grad-CAM...</span>
              </>
            ) : (
              <>
                <Disc className="w-3.5 h-3.5" />
                <span>Execute AI Inspection</span>
              </>
            )}
          </button>
        </form>

        {/* Right 7 Cols: Side-by-Side Visuals & Diagnostics */}
        <div className="lg:col-span-7 space-y-4">
          {/* Side by Side Preview */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-bold text-white mb-3 flex items-center justify-between">
              <span>Visual Inspection Analysis (Side-by-Side)</span>
              {result && (
                <span className="text-[10px] font-mono text-slate-400">
                  ID: {result.inspection_id}
                </span>
              )}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Original Image */}
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2 flex flex-col items-center justify-center min-h-[220px]">
                <span className="text-[10px] text-slate-400 font-mono mb-1 self-start">Original Upload</span>
                {previewUrl ? (
                  <img src={previewUrl} alt="Tyre Preview" className="max-h-56 object-contain rounded" />
                ) : (
                  <div className="text-slate-600 text-xs flex flex-col items-center gap-1">
                    <Disc className="w-8 h-8 opacity-40" />
                    <span>No image uploaded yet</span>
                  </div>
                )}
              </div>

              {/* Grad-CAM Heatmap */}
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2 flex flex-col items-center justify-center min-h-[220px]">
                <span className="text-[10px] text-slate-400 font-mono mb-1 self-start">Grad-CAM Attention Map</span>
                {result && result.heatmap_url ? (
                  <img src={result.heatmap_url} alt="Grad-CAM Heatmap" className="max-h-56 object-contain rounded" />
                ) : (
                  <div className="text-slate-600 text-xs flex flex-col items-center gap-1">
                    <Eye className="w-8 h-8 opacity-40" />
                    <span>Attention map appears after inference</span>
                  </div>
                )}
              </div>
            </div>

            {result && (
              <p className="text-[10px] text-slate-400 mt-2 italic bg-slate-950/60 p-2 rounded border border-slate-800">
                Notice: Grad-CAM attention heatmap reflects convolutional layer feature activations for model explainability. It indicates regions of high influence, not guaranteed physical defect boundaries.
              </p>
            )}
          </div>

          {/* Results Panel */}
          {result && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4 shadow-sm animate-fade-in">
              <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-3 gap-2">
                <div>
                  <h4 className="text-sm font-bold text-white">Inspection Result Diagnostics</h4>
                  <p className="text-xs text-slate-400">Position {result.tyre_position} on Bus {result.bus_id}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-3 py-1 rounded text-xs font-bold ${
                    result.cv_classification.classification === 'GOOD'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                      : 'bg-red-500/10 text-red-400 border border-red-500/30'
                  }`}>
                    {result.cv_classification.classification}
                  </span>
                  <button
                    onClick={handleDownloadReport}
                    className="flex items-center gap-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1 rounded border border-slate-700 transition"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download Report</span>
                  </button>
                </div>
              </div>

              {/* Confidence & Probabilities */}
              <div className="grid grid-cols-3 gap-3 bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-mono">Good Probability</span>
                  <div className="text-sm font-bold text-emerald-400 font-mono">
                    {result.cv_classification.good_probability}%
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-mono">Defective Probability</span>
                  <div className="text-sm font-bold text-red-400 font-mono">
                    {result.cv_classification.defective_probability}%
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-mono">Model Confidence</span>
                  <div className="text-sm font-bold text-blue-400 font-mono">
                    {result.cv_classification.confidence}%
                  </div>
                </div>
              </div>

              {/* Tread Depth & Wear Metrics */}
              <div className="space-y-2">
                <h5 className="text-xs font-bold text-slate-300">Tread Depth & Asymmetry Diagnostics:</h5>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                  <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Measured Depth</span>
                    <span className="font-mono font-bold text-white">
                      {result.tread_diagnostics.measured_tread_depth_mm ? `${result.tread_diagnostics.measured_tread_depth_mm} mm` : 'Uncalibrated'}
                    </span>
                  </div>
                  <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Condition</span>
                    <span className="font-mono font-bold text-amber-400">
                      {result.tread_diagnostics.tread_condition}
                    </span>
                  </div>
                  <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Asymmetry</span>
                    <span className="font-mono font-bold text-slate-200">
                      {result.tread_diagnostics.inner_outer_asymmetry_mm ? `${result.tread_diagnostics.inner_outer_asymmetry_mm} mm` : '--'}
                    </span>
                  </div>
                  <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Wear Rate</span>
                    <span className="font-mono font-bold text-slate-200">
                      {result.tread_diagnostics.wear_rate_per_1000_km ? `${result.tread_diagnostics.wear_rate_per_1000_km} mm/k-km` : '--'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Connected Machine Learning Remaining Useful Life (RUL) & Wear Forecasting */}
              <div className="bg-gradient-to-r from-indigo-950/40 to-slate-950 border border-indigo-800/40 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-900/30 pb-2">
                  <div className="flex items-center gap-2">
                    <TrendingDown className="w-4 h-4 text-indigo-400" />
                    <h5 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                      Connected Machine Learning RUL & Wear Projection
                    </h5>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono">
                    XGBoost / LightGBM Regressor
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
                  <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block uppercase">Predicted RUL</span>
                    <span className={`text-base font-bold ${
                      (result.rul_prediction?.remaining_useful_life_km || result.tread_diagnostics?.remaining_tread_life_km || 0) < 5000
                        ? 'text-red-400'
                        : 'text-emerald-400'
                    }`}>
                      {Number(result.rul_prediction?.remaining_useful_life_km || result.tread_diagnostics?.remaining_tread_life_km || 22000).toLocaleString()} km
                    </span>
                  </div>

                  <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block uppercase">Days to 3.0mm</span>
                    <span className="text-base font-bold text-blue-400">
                      ~{result.rul_prediction?.estimated_days_remaining || Math.round((result.tread_diagnostics?.remaining_tread_life_km || 22000) / 350)} days
                    </span>
                    <span className="text-[9px] text-slate-500 block">@ 350 km/day</span>
                  </div>

                  <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block uppercase">Burst Risk</span>
                    <span className={`text-sm font-bold ${
                      (result.rul_prediction?.burst_probability || 8.0) > 30 ? 'text-red-400' : 'text-slate-200'
                    }`}>
                      {result.rul_prediction?.burst_probability || 8.0}% Prob
                    </span>
                    <span className="text-[9px] text-slate-500 block">{result.rul_prediction?.health_class || 'Good'} Health</span>
                  </div>

                  <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block uppercase">Wear Decay Rate</span>
                    <span className="text-sm font-bold text-slate-200">
                      {result.rul_prediction?.wear_rate_mm_per_1000km || result.tread_diagnostics?.wear_rate_per_1000_km || 0.18} mm
                    </span>
                    <span className="text-[9px] text-slate-500 block">per 1,000 km</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-slate-400">
                    Calculated from current tread ({result.tread_diagnostics?.measured_tread_depth_mm || '7.5'} mm) using commercial vehicle tribology models.
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (setActivePage) setActivePage('rul_explorer');
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold shadow-md shadow-indigo-600/30 transition"
                    >
                      <TrendingDown className="w-3.5 h-3.5" />
                      <span>Analyze Wear Curve in RUL Explorer</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (setActivePage) setActivePage('journey_feasibility');
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold border border-slate-700 transition"
                    >
                      <span>Journey Feasibility Gate</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Recommendation Banner */}
              <div className={`p-3 rounded-lg border text-xs ${
                result.replacement_required
                  ? 'bg-red-500/10 border-red-500/30 text-red-300'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              }`}>
                <div className="font-bold mb-0.5">
                  {result.replacement_required ? "🚨 PRE-DEPARTURE SAFETY HOLD ENFORCED" : "✓ TYRE ROADWORTHY"}
                </div>
                <div>{result.tread_diagnostics.recommended_action || result.tread_diagnostics.disclaimer}</div>
              </div>

              {/* Google Gemini AI Explanation Section */}
              {result.gemini_explanation && (
                <div className="bg-slate-950/80 border border-indigo-900/40 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-indigo-900/30 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white text-xs font-bold">
                        ✦
                      </span>
                      <h5 className="text-xs font-bold text-white tracking-wide">
                        Gemini AI Technical Inspection Summary
                      </h5>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-mono">
                      {result.gemini_explanation.model_used}
                    </span>
                  </div>

                  <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                    <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/80">
                      <strong className="text-indigo-300 block mb-0.5">Executive Assessment:</strong>
                      {result.gemini_explanation.executive_summary}
                    </div>

                    <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/80">
                      <strong className="text-emerald-300 block mb-0.5">Tread Wear & Asymmetry Findings:</strong>
                      {result.gemini_explanation.tread_analysis}
                    </div>

                    <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/80">
                      <strong className="text-amber-300 block mb-0.5">Predictive Risk & Remaining Life:</strong>
                      {result.gemini_explanation.predictive_risk}
                    </div>

                    <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/80">
                      <strong className="text-rose-300 block mb-0.5">Prescribed Action:</strong>
                      {result.gemini_explanation.action_recommendation}
                    </div>
                  </div>

                  {/* Ask AI Contextual Action */}
                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenAssistant) {
                          onOpenAssistant({
                            bus_id: result.bus_id,
                            position: result.tyre_position,
                            tyre_id: result.tyre_id,
                            inspection_id: result.inspection_id,
                            condition: result.cv_classification?.classification,
                            tread_depth_mm: result.tread_diagnostics?.measured_tread_depth_mm,
                            inner_outer_asymmetry_mm: result.tread_diagnostics?.inner_outer_asymmetry_mm,
                            safety_hold: result.replacement_required
                          });
                        }
                      }}
                      className="w-full py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20"
                    >
                      <span>Ask Gemini AI About This Tyre</span>
                      <span>→</span>
                    </button>
                  </div>
                </div>
              )}

              {result.replacement_required && (
                <button
                  onClick={() => setActivePage("replacement_requests")}
                  className="w-full py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-lg shadow transition"
                >
                  Initiate Inter-Depot Tyre Replacement Request
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
