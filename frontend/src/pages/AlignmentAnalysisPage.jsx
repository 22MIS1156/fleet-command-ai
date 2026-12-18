import React, { useState, useEffect } from 'react';
import { 
  Gauge, Compass, Sliders, AlertTriangle, ShieldCheck, 
  HelpCircle, Bot, RefreshCw, CheckCircle2, ChevronRight, Activity, ArrowRight
} from 'lucide-react';
import { api } from '../services/api';

export default function AlignmentAnalysisPage({ onOpenAssistant }) {
  const [buses, setBuses] = useState([]);
  const [selectedBus, setSelectedBus] = useState("BUS_0042");
  const [position, setPosition] = useState("FL");
  const [innerMm, setInnerMm] = useState(4.8);
  const [centreMm, setCentreMm] = useState(7.2);
  const [outerMm, setOuterMm] = useState(7.4);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    api.getBuses().then(data => {
      setBuses(data || []);
      if (data && data.length > 0) setSelectedBus(data[0].id);
    }).catch(console.warn);
  }, []);

  useEffect(() => {
    runAlignmentAnalysis();
    if (selectedBus) {
      api.getAlignmentHistory(selectedBus).then(setHistory).catch(console.warn);
    }
  }, [selectedBus, position, innerMm, centreMm, outerMm]);

  const runAlignmentAnalysis = async () => {
    setLoading(true);
    try {
      const res = await api.analyzeAlignment({
        bus_id: selectedBus,
        tyre_position: position,
        inner_tread_mm: Number(innerMm),
        centre_tread_mm: Number(centreMm),
        outer_tread_mm: Number(outerMm)
      });
      setResult(res.diagnostics);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getPatternBadge = (pattern) => {
    switch (pattern) {
      case 'NORMAL_UNIFORM_WEAR':
        return <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Uniform Contact Patch</span>;
      case 'INNER_SHOULDER_WEAR':
        return <span className="px-3 py-1 rounded-full text-xs font-bold bg-red-500/10 text-red-400 border border-red-500/30">Inner Shoulder Degradation</span>;
      case 'OUTER_SHOULDER_WEAR':
        return <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">Outer Shoulder Wear</span>;
      case 'CENTRE_OVERINFLATION_WEAR':
        return <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">Crown Over-Inflation Wear</span>;
      case 'BOTH_SHOULDERS_UNDERINFLATION_WEAR':
        return <span className="px-3 py-1 rounded-full text-xs font-bold bg-orange-500/10 text-orange-400 border border-orange-500/30">Dual Shoulder Under-Inflation</span>;
      case 'CUPPING_SUSPENSION_FAULT':
        return <span className="px-3 py-1 rounded-full text-xs font-bold bg-purple-500/10 text-purple-400 border border-purple-500/30">Dynamic Cupping / Bounce</span>;
      default:
        return <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-800 text-slate-300">{pattern}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <Compass className="w-7 h-7 text-indigo-400" />
            AI Alignment & Uneven Wear Diagnostics
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Detect mechanical wheel alignment flaws, camber/toe angles, and suspension deflection from 3-zone tread profiles.
          </p>
        </div>
        <button
          onClick={() => {
            if (onOpenAssistant) {
              onOpenAssistant({
                bus_id: selectedBus,
                position: position,
                tread_depth_mm: result?.average_tread_depth_mm,
                inner_outer_asymmetry_mm: result?.inner_outer_asymmetry_mm,
                condition: result?.severity === 'HIGH' ? 'DEFECTIVE' : 'MONITOR'
              });
            }
          }}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-lg text-sm font-semibold shadow-lg shadow-indigo-600/20 transition"
        >
          <Bot className="w-4 h-4" />
          Ask Gemini About Alignment
        </button>
      </div>

      {/* Main Grid: Controls + Visual Cross Section + Prescriptions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: 3-Zone Telemetry Sliders (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-5">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2 border-b border-slate-800 pb-3">
              <Sliders className="w-4 h-4 text-indigo-400" />
              Wheel Assembly & Tread Zones
            </h2>

            {/* Bus & Position Selectors */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Target Bus</label>
                <select
                  value={selectedBus}
                  onChange={(e) => setSelectedBus(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  {buses.map(b => (
                    <option key={b.id} value={b.id}>{b.id} ({b.bus_type})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Wheel Position</label>
                <select
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="FL">FL (Front Left - Steer)</option>
                  <option value="FR">FR (Front Right - Steer)</option>
                  <option value="RL">RL (Rear Left - Drive)</option>
                  <option value="RR">RR (Rear Right - Drive)</option>
                </select>
              </div>
            </div>

            {/* Inner Tread Rib Slider */}
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400 font-medium">Inner Shoulder Rib</span>
                <span className="font-mono font-bold text-indigo-300">{innerMm} mm</span>
              </div>
              <input
                type="range"
                min="1.0"
                max="15.0"
                step="0.1"
                value={innerMm}
                onChange={(e) => setInnerMm(parseFloat(e.target.value))}
                className="w-full accent-indigo-500 bg-slate-950 rounded-lg h-2 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>1.0 mm (Worn)</span>
                <span>8.0 mm</span>
                <span>15.0 mm (New)</span>
              </div>
            </div>

            {/* Centre Tread Rib Slider */}
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400 font-medium">Centre Crown Rib</span>
                <span className="font-mono font-bold text-emerald-300">{centreMm} mm</span>
              </div>
              <input
                type="range"
                min="1.0"
                max="15.0"
                step="0.1"
                value={centreMm}
                onChange={(e) => setCentreMm(parseFloat(e.target.value))}
                className="w-full accent-emerald-500 bg-slate-950 rounded-lg h-2 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>1.0 mm</span>
                <span>Crown Zone</span>
                <span>15.0 mm</span>
              </div>
            </div>

            {/* Outer Tread Rib Slider */}
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400 font-medium">Outer Shoulder Rib</span>
                <span className="font-mono font-bold text-indigo-300">{outerMm} mm</span>
              </div>
              <input
                type="range"
                min="1.0"
                max="15.0"
                step="0.1"
                value={outerMm}
                onChange={(e) => setOuterMm(parseFloat(e.target.value))}
                className="w-full accent-indigo-500 bg-slate-950 rounded-lg h-2 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>1.0 mm</span>
                <span>8.0 mm</span>
                <span>15.0 mm</span>
              </div>
            </div>

            {/* Quick Preset Buttons */}
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">Simulate Real Failure Patterns:</span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => { setInnerMm(3.2); setCentreMm(7.4); setOuterMm(7.6); }}
                  className="p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-300 text-left transition"
                >
                  ⚠️ Negative Camber (Inner Wear)
                </button>
                <button
                  type="button"
                  onClick={() => { setInnerMm(8.0); setCentreMm(8.2); setOuterMm(3.5); }}
                  className="p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-300 text-left transition"
                >
                  ⚠️ Positive Camber (Outer Wear)
                </button>
                <button
                  type="button"
                  onClick={() => { setInnerMm(8.5); setCentreMm(3.8); setOuterMm(8.2); }}
                  className="p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-300 text-left transition"
                >
                  ⚠️ Over-Inflation (Centre Wear)
                </button>
                <button
                  type="button"
                  onClick={() => { setInnerMm(4.0); setCentreMm(8.5); setOuterMm(4.2); }}
                  className="p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-300 text-left transition"
                >
                  ⚠️ Under-Inflation (Dual Shoulders)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Visual Tread Cross-Section & Prescriptions (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Diagnostic Result Banner */}
          <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-400 font-medium">Diagnosed Wear Pattern</span>
                <div className="mt-1 flex items-center gap-2.5">
                  <h3 className="text-lg font-bold text-white">{result?.wear_pattern?.replace(/_/g, ' ')}</h3>
                  {result && getPatternBadge(result.wear_pattern)}
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400 block">Inner/Outer Asymmetry</span>
                <span className={`text-xl font-extrabold font-mono ${
                  (result?.inner_outer_asymmetry_mm || 0) > 1.8 ? 'text-red-400' : 'text-emerald-400'
                }`}>
                  {result?.inner_outer_asymmetry_mm} mm
                </span>
              </div>
            </div>

            {/* 3-Zone Visual Tyre Contact Patch Representation */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <p className="text-[11px] text-slate-400 uppercase tracking-wider mb-3 text-center">
                Contact Patch Tread Profile Cross-Section (Width: 295 mm)
              </p>
              <div className="flex items-end justify-center gap-6 h-36 border-b border-slate-700 pb-2 px-4">
                {/* Inner Zone Bar */}
                <div className="flex flex-col items-center gap-2 w-20">
                  <span className="text-xs font-mono font-bold text-indigo-300">{innerMm} mm</span>
                  <div
                    className="w-full bg-gradient-to-t from-indigo-700 to-indigo-500 rounded-t-lg transition-all duration-300"
                    style={{ height: `${Math.max(15, (innerMm / 15.0) * 110)}px` }}
                  />
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">Inner Rib</span>
                </div>

                {/* Centre Zone Bar */}
                <div className="flex flex-col items-center gap-2 w-20">
                  <span className="text-xs font-mono font-bold text-emerald-300">{centreMm} mm</span>
                  <div
                    className="w-full bg-gradient-to-t from-emerald-700 to-emerald-500 rounded-t-lg transition-all duration-300"
                    style={{ height: `${Math.max(15, (centreMm / 15.0) * 110)}px` }}
                  />
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">Centre Crown</span>
                </div>

                {/* Outer Zone Bar */}
                <div className="flex flex-col items-center gap-2 w-20">
                  <span className="text-xs font-mono font-bold text-indigo-300">{outerMm} mm</span>
                  <div
                    className="w-full bg-gradient-to-t from-indigo-700 to-indigo-500 rounded-t-lg transition-all duration-300"
                    style={{ height: `${Math.max(15, (outerMm / 15.0) * 110)}px` }}
                  />
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">Outer Rib</span>
                </div>
              </div>
            </div>

            {/* Root Cause Explanation */}
            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 text-xs leading-relaxed text-slate-300">
              <strong className="text-white block mb-1">Probable Mechanical Root Cause:</strong>
              {result?.probable_root_cause}
            </div>

            {/* Alignment Corrections Matrix */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs">
                <span className="text-slate-500 block">Camber Angle Action</span>
                <span className="text-indigo-300 font-medium mt-1 block">{result?.camber_recommendation}</span>
              </div>
              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs">
                <span className="text-slate-500 block">Toe-In / Toe-Out Action</span>
                <span className="text-indigo-300 font-medium mt-1 block">{result?.toe_recommendation}</span>
              </div>
              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs">
                <span className="text-slate-500 block">Cold Pressure Correction</span>
                <span className="text-emerald-300 font-medium mt-1 block">{result?.pressure_recommendation}</span>
              </div>
              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs">
                <span className="text-slate-500 block">Suspension & Steering Check</span>
                <span className="text-amber-300 font-medium mt-1 block">{result?.suspension_recommendation}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
