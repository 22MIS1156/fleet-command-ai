import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { 
  TrendingDown, ShieldAlert, CheckCircle, Disc, 
  ArrowRight, RefreshCw, AlertTriangle, Layers, Calendar,
  Sparkles, Sliders, X, Check, Truck, Info, Clock, MapPin
} from 'lucide-react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, ReferenceLine 
} from 'recharts';

export default function RemainingUsefulLifePage({ onNavigate, setActivePage }) {
  const navigate = onNavigate || setActivePage;
  const [tyres, setTyres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Active inspected tyre linked from Image / Camera Inspection
  const [activeInspectedTyre, setActiveInspectedTyre] = useState(null);
  const [selectedTyreId, setSelectedTyreId] = useState(null);

  // Interactive Daily Distance Simulator (commercial bus default 350 km/day)
  const [dailyKm, setDailyKm] = useState(350);

  // Load active inspected tyre from session storage
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('active_inspected_tyre');
      if (stored) {
        const parsed = JSON.parse(stored);
        setActiveInspectedTyre(parsed);
        setSelectedTyreId(parsed.tyre_id);
      }
    } catch (e) {
      console.warn("Failed to load active inspected tyre:", e);
    }
    fetchTyreData();
  }, []);

  const fetchTyreData = async () => {
    setLoading(true);
    try {
      const data = await api.getTyres();
      setTyres(data || []);
    } catch (err) {
      setError(err.message || 'Failed to fetch tyre telemetry');
    } finally {
      setLoading(false);
    }
  };

  // Find currently targeted tyre (either active inspected tyre or selected fleet tyre)
  const currentTargetTyre = useMemo(() => {
    if (activeInspectedTyre && (!selectedTyreId || selectedTyreId === activeInspectedTyre.tyre_id)) {
      return {
        id: activeInspectedTyre.tyre_id,
        bus_id: activeInspectedTyre.bus_id,
        position: activeInspectedTyre.position,
        tread_depth_mm: Number(activeInspectedTyre.tread_depth_mm) || 7.5,
        remaining_life_km: Number(activeInspectedTyre.remaining_life_km) || 22000,
        wear_rate: Number(activeInspectedTyre.wear_rate) || 0.18,
        condition: activeInspectedTyre.condition || 'GOOD',
        health_class: activeInspectedTyre.health_class || 'Good',
        burst_probability: Number(activeInspectedTyre.burst_probability) || 8.0,
        isFromInspection: true,
        inspection_id: activeInspectedTyre.inspection_id
      };
    }
    const found = tyres.find(t => t.id === selectedTyreId);
    if (found) {
      return {
        id: found.id,
        bus_id: found.bus_id,
        position: found.position,
        tread_depth_mm: Number(found.tread_depth_mm) || 8.0,
        remaining_life_km: Number(found.remaining_life_km) || 25000,
        wear_rate: Number(found.wear_rate) || 0.18,
        condition: found.condition || 'GOOD',
        health_class: found.health_class || 'Good',
        burst_probability: Number(found.burst_probability ? found.burst_probability * 100 : 8.0),
        isFromInspection: false
      };
    }
    // Default fallback
    return activeInspectedTyre ? {
      id: activeInspectedTyre.tyre_id,
      bus_id: activeInspectedTyre.bus_id,
      position: activeInspectedTyre.position,
      tread_depth_mm: Number(activeInspectedTyre.tread_depth_mm) || 7.5,
      remaining_life_km: Number(activeInspectedTyre.remaining_life_km) || 22000,
      wear_rate: Number(activeInspectedTyre.wear_rate) || 0.18,
      condition: activeInspectedTyre.condition || 'GOOD',
      health_class: activeInspectedTyre.health_class || 'Good',
      burst_probability: Number(activeInspectedTyre.burst_probability) || 8.0,
      isFromInspection: true
    } : null;
  }, [activeInspectedTyre, selectedTyreId, tyres]);

  // Compute dynamic wear decay curve specifically tailored to the target tyre
  const targetWearCurve = useMemo(() => {
    const startDepth = currentTargetTyre ? currentTargetTyre.tread_depth_mm : 16.0;
    const wearRate = currentTargetTyre ? currentTargetTyre.wear_rate : 0.18; // mm per 1,000 km
    const rulKm = currentTargetTyre ? currentTargetTyre.remaining_life_km : 50000;

    const points = [];
    const maxDistance = Math.max(rulKm + 15000, 60000);
    const step = Math.round(maxDistance / 8);

    for (let km = 0; km <= maxDistance; km += step) {
      const depth = Math.max(0.5, startDepth - (wearRate * (km / 1000.0)));
      points.push({
        km,
        depth: Number(depth.toFixed(2)),
        threshold: 3.0,
        legalMin: 1.6
      });
    }
    return points;
  }, [currentTargetTyre]);

  // High risk tyres (< 5000 km RUL or tread depth < 3.0mm)
  const criticalTyres = useMemo(() => {
    return tyres.filter(t => 
      (t.remaining_life_km !== null && t.remaining_life_km < 5000) || 
      (t.tread_depth_mm !== null && t.tread_depth_mm < 3.0) ||
      t.condition === 'DEFECTIVE'
    );
  }, [tyres]);

  const avgRul = tyres.length > 0
    ? Math.round(tyres.reduce((sum, t) => sum + (t.remaining_life_km || 25000), 0) / tyres.length)
    : 0;

  // Simulator calculations
  const simulatedDays = currentTargetTyre
    ? Math.max(1, Math.round(currentTargetTyre.remaining_life_km / Math.max(10, dailyKm)))
    : 0;

  const simulatedReplacementDate = useMemo(() => {
    if (!currentTargetTyre) return '';
    const date = new Date(Date.now() + simulatedDays * 24 * 60 * 60 * 1000);
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }, [currentTargetTyre, simulatedDays]);

  const handleClearActiveTyre = () => {
    sessionStorage.removeItem('active_inspected_tyre');
    setActiveInspectedTyre(null);
    setSelectedTyreId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded text-[10px] font-bold tracking-wider font-mono uppercase">
              Predictive ML Regressor
            </span>
            <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <TrendingDown className="w-6 h-6 text-indigo-400" />
              <span>Remaining Useful Life (RUL) & Wear Forecasting</span>
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Empirical tribological wear curves, end-of-life forecasting, and dynamic simulation connecting directly to uploaded tyre images.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeInspectedTyre && (
            <button
              onClick={handleClearActiveTyre}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold border border-slate-700 transition"
              title="Clear active uploaded image link"
            >
              <X className="w-3.5 h-3.5 text-slate-400" />
              <span>Clear Uploaded Link</span>
            </button>
          )}

          <button
            onClick={fetchTyreData}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold border border-slate-700 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Fleet Data</span>
          </button>
        </div>
      </div>

      {/* CONNECTED INSPECTED TYRE HERO CARD */}
      {currentTargetTyre && (
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-indigo-500/40 rounded-2xl p-5 shadow-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-500/20 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600/30 border border-indigo-500/50 flex items-center justify-center text-indigo-300 font-mono font-bold text-sm">
                {currentTargetTyre.position}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-white">
                    {currentTargetTyre.bus_id} • {currentTargetTyre.id}
                  </span>
                  {currentTargetTyre.isFromInspection && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-mono flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      <span>CONNECTED TO UPLOADED IMAGE</span>
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 font-mono">
                  {currentTargetTyre.isFromInspection 
                    ? `Inspection ID: ${currentTargetTyre.inspection_id || 'Active Image Session'} • Live Wear Decay Profile`
                    : 'Fleet Asset Telemetry Profile'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate && navigate('inspection_upload')}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold border border-slate-700 transition"
              >
                Inspect Another Image
              </button>
              <button
                onClick={() => navigate && navigate('journey_feasibility')}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow transition flex items-center gap-1"
              >
                <span>Check Multi-Trip Feasibility</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 4 Core Metrics for Inspected Tyre */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
            <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80">
              <span className="text-[10px] text-slate-500 block uppercase">Detected Tread Depth</span>
              <span className="text-xl font-bold text-white">{currentTargetTyre.tread_depth_mm} mm</span>
              <span className={`text-[10px] block mt-0.5 ${
                currentTargetTyre.tread_depth_mm < 3.0 ? 'text-red-400 font-bold' : 'text-slate-400'
              }`}>
                {currentTargetTyre.tread_depth_mm < 3.0 ? 'Below 3mm safety limit' : 'Legal tread remaining'}
              </span>
            </div>

            <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80">
              <span className="text-[10px] text-slate-500 block uppercase">Predicted Remaining Life</span>
              <span className={`text-xl font-bold ${
                currentTargetTyre.remaining_life_km < 5000 ? 'text-red-400' : 'text-emerald-400'
              }`}>
                {currentTargetTyre.remaining_life_km.toLocaleString()} km
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Until 3.0mm legal replacement</span>
            </div>

            <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80">
              <span className="text-[10px] text-slate-500 block uppercase">Wear Decay Rate</span>
              <span className="text-xl font-bold text-indigo-300">{currentTargetTyre.wear_rate} mm</span>
              <span className="text-[10px] text-slate-400 block mt-0.5">per 1,000 operating km</span>
            </div>

            <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80">
              <span className="text-[10px] text-slate-500 block uppercase">Days to Replacement</span>
              <span className="text-xl font-bold text-amber-400">~{simulatedDays} Days</span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Estimated on {simulatedReplacementDate}</span>
            </div>
          </div>

          {/* Interactive Daily Route Distance Simulator Slider */}
          <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80 space-y-2">
            <div className="flex flex-wrap items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2">
                <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                <span className="font-bold text-white">Daily Operational Route Simulator:</span>
                <span className="text-indigo-400 font-bold">{dailyKm} km / day</span>
              </div>
              <span className="text-slate-400 text-[11px]">
                Adjust daily duty cycle to re-simulate operational lifespan
              </span>
            </div>

            <input
              type="range"
              min="100"
              max="650"
              step="25"
              value={dailyKm}
              onChange={(e) => setDailyKm(Number(e.target.value))}
              className="w-full accent-indigo-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />

            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>Light Route (100 km/d)</span>
              <span>Commercial Express Average (350 km/d)</span>
              <span>Long-Distance Intercity (650 km/d)</span>
            </div>
          </div>
        </div>
      )}

      {/* KPI Cards across the fleet */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider font-mono">Fleet Avg Remaining Life</p>
          <p className="text-2xl font-bold text-white mt-1 font-mono">{avgRul.toLocaleString()} km</p>
        </div>
        <div className="bg-slate-900 border border-red-900/30 rounded-xl p-4">
          <p className="text-xs font-medium text-red-400 uppercase tracking-wider font-mono">Critical (&lt; 2,000 km)</p>
          <p className="text-2xl font-bold text-red-400 mt-1 font-mono">
            {tyres.filter(t => t.remaining_life_km && t.remaining_life_km < 2000).length} Tyres
          </p>
        </div>
        <div className="bg-slate-900 border border-amber-900/30 rounded-xl p-4">
          <p className="text-xs font-medium text-amber-400 uppercase tracking-wider font-mono">Replacement Watch (&lt; 5k km)</p>
          <p className="text-2xl font-bold text-amber-400 mt-1 font-mono">
            {criticalTyres.length} Tyres
          </p>
        </div>
        <div className="bg-slate-900 border border-emerald-900/30 rounded-xl p-4">
          <p className="text-xs font-medium text-emerald-400 uppercase tracking-wider font-mono">Optimal Condition (&gt; 15k km)</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1 font-mono">
            {tyres.filter(t => t.remaining_life_km && t.remaining_life_km >= 15000).length} Tyres
          </p>
        </div>
      </div>

      {/* Wear Curve Chart for Target Tyre */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-400" />
              <span>
                {currentTargetTyre 
                  ? `Specific Wear Decay Projection for ${currentTargetTyre.bus_id} (${currentTargetTyre.position})`
                  : 'Tread Wear Decay vs. Distance Travelled'}
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Empirical decay projection showing fleet maintenance threshold (3.0 mm) and statutory minimum (1.6 mm)
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-indigo-400">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" /> 
              {currentTargetTyre ? `Decay from ${currentTargetTyre.tread_depth_mm}mm` : 'Actual Tread'}
            </span>
            <span className="flex items-center gap-1.5 text-amber-400">
              <span className="w-2.5 h-0.5 bg-amber-500 inline-block" /> Maintenance Threshold (3mm)
            </span>
            <span className="flex items-center gap-1.5 text-red-400">
              <span className="w-2.5 h-0.5 bg-red-500 inline-block" /> Legal Limit (1.6mm)
            </span>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={targetWearCurve} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="km" stroke="#64748b" tickFormatter={(v) => `${Math.round(v/1000)}k km`} />
              <YAxis stroke="#64748b" domain={[0, Math.max(16, (currentTargetTyre?.tread_depth_mm || 12) + 2)]} tickFormatter={(v) => `${v} mm`} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                formatter={(val) => [`${val} mm`, 'Tread Depth']}
                labelFormatter={(lbl) => `Distance Travelled: ${Number(lbl).toLocaleString()} km`}
              />
              <ReferenceLine y={3.0} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: 'Replace at 3.0mm', fill: '#f59e0b', fontSize: 10 }} />
              <ReferenceLine y={1.6} stroke="#ef4444" strokeDasharray="2 2" label={{ value: 'Illegal < 1.6mm', fill: '#ef4444', fontSize: 10 }} />
              <Line type="monotone" dataKey="depth" stroke="#6366f1" strokeWidth={3} dot={{ r: 4, fill: '#6366f1' }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Critical Tyres Action Table with Selection Support */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>High-Priority Replacement Watch List (RUL &lt; 5,000 km or Defective)</span>
            </h2>
            <p className="text-[11px] text-slate-400">Click any row to simulate its custom wear decay curve above.</p>
          </div>
          <span className="text-xs bg-red-500/10 text-red-400 border border-red-500/20 px-2.5 py-1 rounded-full font-semibold font-mono">
            {criticalTyres.length} Tyres Flagged
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/70 text-xs uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Serial / ID</th>
                <th className="py-3 px-4">Bus ID</th>
                <th className="py-3 px-4">Position</th>
                <th className="py-3 px-4">Current Tread</th>
                <th className="py-3 px-4">Remaining Life</th>
                <th className="py-3 px-4">Condition</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-500">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
                    Analyzing tyre wear...
                  </td>
                </tr>
              ) : criticalTyres.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-500">
                    🎉 Excellent! No tyres currently on the critical wear list.
                  </td>
                </tr>
              ) : (
                criticalTyres.map((tyre) => {
                  const isSelected = selectedTyreId === tyre.id;
                  const isInspected = activeInspectedTyre && (activeInspectedTyre.tyre_id === tyre.id || (activeInspectedTyre.bus_id === tyre.bus_id && activeInspectedTyre.position === tyre.position));

                  return (
                    <tr 
                      key={tyre.id} 
                      onClick={() => setSelectedTyreId(tyre.id)}
                      className={`cursor-pointer transition ${
                        isSelected 
                          ? 'bg-indigo-950/40 border-l-4 border-indigo-500' 
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-white flex items-center gap-2">
                        <span>{tyre.id}</span>
                        {isInspected && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">
                            IMAGE
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-200">
                        {tyre.bus_id}
                      </td>
                      <td className="py-3 px-4 font-mono text-indigo-300 font-bold">
                        {tyre.position}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <span className={`font-semibold ${
                          tyre.tread_depth_mm < 3.0 ? 'text-red-400' : 'text-amber-400'
                        }`}>
                          {tyre.tread_depth_mm ? `${tyre.tread_depth_mm} mm` : '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <span className={`font-semibold ${
                          tyre.remaining_life_km < 2000 ? 'text-red-400' : 'text-amber-400'
                        }`}>
                          {tyre.remaining_life_km ? `${tyre.remaining_life_km.toLocaleString()} km` : '0 km'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          tyre.condition === 'DEFECTIVE' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                          'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        }`}>
                          {tyre.condition}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (navigate) navigate('replacement_requests');
                          }}
                          className="px-3 py-1 bg-indigo-600/30 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded-lg text-xs font-semibold transition"
                        >
                          Request Replacement
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
