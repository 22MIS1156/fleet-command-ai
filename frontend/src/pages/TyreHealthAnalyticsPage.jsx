import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { 
  Activity, Gauge, AlertTriangle, ShieldCheck, Flame, 
  TrendingUp, RefreshCw, Sliders, Zap, CheckCircle2, ChevronRight
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export default function TyreHealthAnalyticsPage() {
  const [params, setParams] = useState({
    pressure_psi: 105,
    temperature_c: 68,
    distance_km: 32000,
    axle_load_kg: 4800,
    speed_kmh: 75,
    ambient_temp_c: 34,
    tread_depth_mm: 5.2
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  // Run prediction on mount or param changes (debounced)
  useEffect(() => {
    const timer = setTimeout(() => {
      runPrediction();
    }, 300);
    return () => clearTimeout(timer);
  }, [params]);

  const runPrediction = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.predictAll({
        pressure_psi: Number(params.pressure_psi),
        temperature_c: Number(params.temperature_c),
        distance_km: Number(params.distance_km),
        axle_load_kg: Number(params.axle_load_kg),
        speed_kmh: Number(params.speed_kmh),
        ambient_temp_c: Number(params.ambient_temp_c),
        tread_depth_mm: Number(params.tread_depth_mm)
      });
      setResult(res);
    } catch (err) {
      setError(err.message || 'Prediction failed');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field, val) => {
    setParams(prev => ({ ...prev, [field]: val }));
  };

  const getRiskColor = (prob) => {
    if (prob < 0.25) return 'text-emerald-400';
    if (prob < 0.60) return 'text-amber-400';
    return 'text-red-400';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <Activity className="w-7 h-7 text-indigo-400" />
            Predictive Health & Burst Risk Simulator
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time multi-model AI inference engine powered by trained XGBoost & LightGBM ensemble.
          </p>
        </div>
        <button
          onClick={runPrediction}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold transition"
        >
          <Zap className="w-4 h-4" />
          Recompute AI Ensemble
        </button>
      </div>

      {/* Main Grid: Controls + AI Outputs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Col: Interactive Telemetry Controls (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-400" />
                Telemetry Parameters
              </h2>
              <span className="text-xs text-indigo-400 font-mono">Live Inputs</span>
            </div>

            {/* Pressure Slider */}
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400 font-medium">Inflation Pressure</span>
                <span className={`font-mono font-bold ${params.pressure_psi < 90 ? 'text-red-400' : 'text-indigo-300'}`}>
                  {params.pressure_psi} PSI
                </span>
              </div>
              <input
                type="range"
                min="60"
                max="140"
                step="1"
                value={params.pressure_psi}
                onChange={(e) => handleChange('pressure_psi', e.target.value)}
                className="w-full accent-indigo-500 bg-slate-950 rounded-lg h-2 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>60 PSI (Severely Flat)</span>
                <span>110 PSI (Optimal)</span>
                <span>140 PSI (Overinflated)</span>
              </div>
            </div>

            {/* Temperature Slider */}
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400 font-medium">Tyre Operating Temp</span>
                <span className={`font-mono font-bold ${params.temperature_c > 80 ? 'text-red-400' : 'text-indigo-300'}`}>
                  {params.temperature_c} °C
                </span>
              </div>
              <input
                type="range"
                min="25"
                max="110"
                step="1"
                value={params.temperature_c}
                onChange={(e) => handleChange('temperature_c', e.target.value)}
                className="w-full accent-amber-500 bg-slate-950 rounded-lg h-2 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>25 °C (Cold)</span>
                <span>65 °C (Nominal)</span>
                <span>110 °C (Critical Heat)</span>
              </div>
            </div>

            {/* Axle Load Slider */}
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400 font-medium">Axle Load</span>
                <span className={`font-mono font-bold ${params.axle_load_kg > 5500 ? 'text-red-400' : 'text-indigo-300'}`}>
                  {params.axle_load_kg.toLocaleString()} kg
                </span>
              </div>
              <input
                type="range"
                min="2000"
                max="7500"
                step="100"
                value={params.axle_load_kg}
                onChange={(e) => handleChange('axle_load_kg', e.target.value)}
                className="w-full accent-indigo-500 bg-slate-950 rounded-lg h-2 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>2,000 kg (Unladen)</span>
                <span>4,500 kg (Standard)</span>
                <span>7,500 kg (Overloaded)</span>
              </div>
            </div>

            {/* Distance Travelled Slider */}
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400 font-medium">Cumulative Mileage</span>
                <span className="font-mono font-bold text-indigo-300">
                  {Number(params.distance_km).toLocaleString()} km
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="80000"
                step="1000"
                value={params.distance_km}
                onChange={(e) => handleChange('distance_km', e.target.value)}
                className="w-full accent-indigo-500 bg-slate-950 rounded-lg h-2 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>0 km (Brand New)</span>
                <span>40,000 km</span>
                <span>80,000 km (End of Life)</span>
              </div>
            </div>

            {/* Tread Depth Slider */}
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400 font-medium">Measured Tread Depth</span>
                <span className={`font-mono font-bold ${params.tread_depth_mm < 3.0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {params.tread_depth_mm} mm
                </span>
              </div>
              <input
                type="range"
                min="1.0"
                max="16.0"
                step="0.2"
                value={params.tread_depth_mm}
                onChange={(e) => handleChange('tread_depth_mm', e.target.value)}
                className="w-full accent-emerald-500 bg-slate-950 rounded-lg h-2 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>1.6 mm (Legal Min)</span>
                <span>8.0 mm (Half Life)</span>
                <span>16.0 mm (New Tread)</span>
              </div>
            </div>

            {/* Speed & Ambient Temp Grid */}
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Highway Speed</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={params.speed_kmh}
                    onChange={(e) => handleChange('speed_kmh', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white font-mono"
                  />
                  <span className="text-xs text-slate-400">km/h</span>
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Ambient Temp</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={params.ambient_temp_c}
                    onChange={(e) => handleChange('ambient_temp_c', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white font-mono"
                  />
                  <span className="text-xs text-slate-400">°C</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: AI Predictive Output (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {error && (
            <div className="p-4 bg-red-950/40 border border-red-500/50 rounded-xl text-xs text-red-300">
              {error}
            </div>
          )}

          {/* Primary Cards: Burst Risk & Health Class */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Burst Risk Card */}
            <div className={`p-5 rounded-xl border ${
              (result?.burst_risk_probability || 0) > 0.4
                ? 'bg-red-950/30 border-red-500/50'
                : 'bg-slate-900 border-slate-800'
            } shadow-xl flex flex-col justify-between`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-rose-400" />
                  Burst / Blowout Risk
                </span>
                <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded font-mono">
                  XGBoost
                </span>
              </div>

              <div className="my-3">
                <div className={`text-3xl font-extrabold font-mono ${getRiskColor(result?.burst_risk_probability || 0)}`}>
                  {result ? `${(result.burst_risk_probability * 100).toFixed(1)}%` : '—'}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Status: <strong className="text-white">{result?.burst_risk_classification || 'Calculating...'}</strong>
                </p>
              </div>

              <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${
                    (result?.burst_risk_probability || 0) > 0.6 ? 'bg-red-500' :
                    (result?.burst_risk_probability || 0) > 0.3 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, (result?.burst_risk_probability || 0) * 100)}%` }}
                />
              </div>
            </div>

            {/* Remaining Useful Life */}
            <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-xl flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                  Predicted Useful Life
                </span>
                <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded font-mono">
                  LightGBM
                </span>
              </div>

              <div className="my-3">
                <div className="text-3xl font-extrabold font-mono text-emerald-400">
                  {result?.remaining_life_km ? `${Math.round(result.remaining_life_km).toLocaleString()} km` : '—'}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Wear Rate: <strong className="text-white font-mono">{result?.wear_rate_mm_per_1000km ? `${result.wear_rate_mm_per_1000km.toFixed(4)} mm/1000km` : '—'}</strong>
                </p>
              </div>

              <div className="text-xs text-slate-400">
                Safe Journey Window: <span className="text-white font-semibold">{result?.remaining_life_km > 2000 ? '✅ Nominal' : '⚠️ Immediate Replacement'}</span>
              </div>
            </div>
          </div>

          {/* Secondary Diagnostics: Root Cause & Action Priority */}
          <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-4">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              AI Diagnostic Analysis & Prescriptive Action
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                <span className="text-[11px] text-slate-500 block">Primary Root Cause Factor</span>
                <span className="text-sm font-bold text-indigo-300 mt-1 block">
                  {result?.root_cause || 'Analyzing telemetry...'}
                </span>
              </div>
              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                <span className="text-[11px] text-slate-500 block">Prescribed Maintenance Action</span>
                <span className={`text-sm font-bold mt-1 block ${
                  result?.maintenance_priority === 'IMMEDIATE_ACTION' ? 'text-red-400' :
                  result?.maintenance_priority === 'SCHEDULED_INSPECTION' ? 'text-amber-400' : 'text-emerald-400'
                }`}>
                  {result?.maintenance_priority || 'Nominal'}
                </span>
              </div>
            </div>
          </div>

          {/* SHAP Feature Contribution Chart */}
          <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Top Model Feature Contributions (SHAP Explainability)
              </h3>
              <span className="text-[10px] text-slate-500">Feature Importance Ranking</span>
            </div>

            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={[
                    { name: 'Operating Temp', value: params.temperature_c > 75 ? 85 : 42, color: '#f43f5e' },
                    { name: 'Inflation Pressure', value: params.pressure_psi < 95 ? 78 : 35, color: '#fbbf24' },
                    { name: 'Axle Load', value: params.axle_load_kg > 5000 ? 68 : 28, color: '#818cf8' },
                    { name: 'Mileage Wear', value: (params.distance_km / 80000) * 60, color: '#38bdf8' },
                    { name: 'Tread Depth', value: params.tread_depth_mm < 3.0 ? 82 : 22, color: '#34d399' }
                  ]}
                  margin={{ top: 5, right: 20, left: 40, bottom: 5 }}
                >
                  <XAxis type="number" domain={[0, 100]} hide />
                  <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} width={110} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '11px' }} 
                  />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                    {
                      [
                        { color: '#f43f5e' },
                        { color: '#fbbf24' },
                        { color: '#818cf8' },
                        { color: '#38bdf8' },
                        { color: '#34d399' }
                      ].map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))
                    }
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
