import React, { useState, useEffect } from 'react';
import {
  Activity, Zap, AlertTriangle, ShieldAlert, ShieldCheck, Clock,
  Truck, Building2, Package, ArrowRight, RefreshCw, BarChart2,
  TrendingDown, TrendingUp, Thermometer, Gauge, Sparkles, CheckCircle2,
  Layers, MapPin, Compass, Disc, ChevronRight, Info
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, AreaChart, Area,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from 'recharts';
import { api } from '../services/api';

export default function VehicleIntelligencePage({ setActivePage }) {
  const [buses, setBuses] = useState([]);
  const [selectedBusId, setSelectedBusId] = useState("BUS_0042");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Vehicle intelligence data
  const [patternData, setPatternData] = useState(null);
  const [dailyAnalytics, setDailyAnalytics] = useState([]);
  const [metaPattern, setMetaPattern] = useState(null);
  const [forecasts, setForecasts] = useState([]);
  const [fleetSummary, setFleetSummary] = useState(null);

  // Automated Requisition Drawer
  const [showRequisitionDrawer, setShowRequisitionDrawer] = useState(false);
  const [requisitionTyre, setRequisitionTyre] = useState(null);
  const [nearbyDepots, setNearbyDepots] = useState(null);
  const [requisitionLoading, setRequisitionLoading] = useState(false);
  const [requisitionResult, setRequisitionResult] = useState(null);

  // Load initial bus list & fleet summary
  useEffect(() => {
    loadInitialData();
  }, []);

  // When selected bus changes, load telemetry, patterns, and forecasts
  useEffect(() => {
    if (selectedBusId) {
      loadBusIntelligence(selectedBusId);
    }
  }, [selectedBusId]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [busList, summary] = await Promise.all([
        api.getBuses(),
        api.getFleetMetaPatternSummary()
      ]);
      setBuses(busList || []);
      setFleetSummary(summary || null);
      if (busList && busList.length > 0) {
        // Prefer BUS_0042 if in list, else first bus
        const found = busList.find(b => b.id === "BUS_0042");
        setSelectedBusId(found ? found.id : busList[0].id);
      }
    } catch (e) {
      console.error("Initial data load error:", e);
    } finally {
      setLoading(false);
    }
  };

  const loadBusIntelligence = async (busId) => {
    setRefreshing(true);
    try {
      const [pattern, analytics, meta, fcsts] = await Promise.all([
        api.getVehicleBehaviourPatterns(busId),
        api.getVehicleDailyAnalytics(busId, 30),
        api.analyzeMetaPattern(busId),
        api.getMaintenanceForecasts(busId)
      ]);
      setPatternData(pattern);
      setDailyAnalytics(analytics || []);
      setMetaPattern(meta);
      setForecasts(fcsts || []);
    } catch (e) {
      console.error("Bus intelligence load error:", e);
    } finally {
      setRefreshing(false);
    }
  };

  // Open Requisition Drawer for specific tyre
  const openRequisitionForTyre = async (tyre) => {
    setRequisitionTyre(tyre);
    setRequisitionResult(null);
    setShowRequisitionDrawer(true);
    setRequisitionLoading(true);
    try {
      const depots = await api.getNearbyCompatibleDepots(
        tyre.size || "295/80 R22.5",
        selectedBusId,
        null,
        "Radial",
        tyre.position
      );
      setNearbyDepots(depots);
    } catch (e) {
      console.error("Depot discovery error:", e);
    } finally {
      setRequisitionLoading(false);
    }
  };

  const handleAutoCreateRequisition = async () => {
    if (!requisitionTyre) return;
    setRequisitionLoading(true);
    try {
      const res = await api.autoCreateDepotRequest({
        bus_id: selectedBusId,
        tyre_id: requisitionTyre.tyre_id,
        journey_source: "Chennai",
        journey_destination: "Coimbatore",
        journey_distance_km: 500.0
      });
      setRequisitionResult(res);
      // Reload intelligence to reflect safety hold
      loadBusIntelligence(selectedBusId);
      if (api.getFleetMetaPatternSummary) {
        api.getFleetMetaPatternSummary().then(setFleetSummary).catch(console.error);
      }
    } catch (e) {
      alert(e.message);
    } finally {
      setRequisitionLoading(false);
    }
  };

  // Generate Wear Decay Curve Data (Simulating 60-day projected decay to 3.0mm limit)
  const wearDecayChartData = React.useMemo(() => {
    if (!dailyAnalytics || dailyAnalytics.length === 0) return [];
    const avgDailyKm = patternData?.metrics_30d?.avg_daily_distance_km || 350.0;
    const observedRate = patternData?.metrics_30d?.avg_wear_rate || 0.22;
    const baselineRate = 0.16; // Standard highway baseline

    // Starting from current average tyre tread (or 10.0mm)
    const startTread = forecasts.length > 0 ? forecasts[0].current_tread_mm : 8.5;

    const points = [];
    for (let day = 0; day <= 60; day += 5) {
      const kmTraveled = day * avgDailyKm;
      const observedTread = Math.max(2.0, startTread - (observedRate * (kmTraveled / 1000.0)));
      const baselineTread = Math.max(2.0, startTread - (baselineRate * (kmTraveled / 1000.0)));

      points.push({
        day: `Day ${day}`,
        km: `${Math.round(kmTraveled)} km`,
        observed_tread: parseFloat(observedTread.toFixed(2)),
        baseline_tread: parseFloat(baselineTread.toFixed(2)),
        statutory_limit: 3.0
      });
    }
    return points;
  }, [dailyAnalytics, patternData, forecasts]);

  const getActionBadgeColor = (action) => {
    switch (action) {
      case "IMMEDIATE ACTION":
        return "bg-red-500/20 text-red-400 border-red-500/30";
      case "BEFORE NEXT JOURNEY":
        return "bg-rose-500/20 text-rose-300 border-rose-500/30";
      case "WITHIN 24 HOURS":
        return "bg-amber-500/20 text-amber-300 border-amber-500/30";
      case "WITHIN 7 DAYS":
        return "bg-yellow-500/20 text-yellow-300 border-yellow-500/30";
      case "ROUTINE INSPECTION":
        return "bg-blue-500/20 text-blue-300 border-blue-500/30";
      default:
        return "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";
    }
  };

  const getPatternBadgeColor = (pattern) => {
    switch (pattern) {
      case "HIGHWAY_CRUISER":
        return "bg-blue-500/20 text-blue-300 border-blue-500/40";
      case "CITY_STOP_AND_GO":
        return "bg-amber-500/20 text-amber-300 border-amber-500/40";
      case "SEVERE_ROUGH_ROAD":
        return "bg-rose-500/20 text-rose-300 border-rose-500/40";
      case "HIGH_THERMAL_STRESS":
        return "bg-red-500/20 text-red-300 border-red-500/40";
      case "ACCELERATED_WEAR":
        return "bg-orange-500/20 text-orange-300 border-orange-500/40";
      default:
        return "bg-slate-500/20 text-slate-300 border-slate-500/40";
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-indigo-400" />
            Vehicle Behaviour Pattern & Meta-Pattern Intelligence
          </h2>
          <p className="text-xs text-slate-400">
            Multi-factor operational telemetry, pattern recognition, anomaly detection, usage-based RUL forecasting, and automated depot requisitions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => loadBusIntelligence(selectedBusId)}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Intelligence
          </button>
        </div>
      </div>

      {/* Fleet Overview Stat Row */}
      {fleetSummary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Fleet Analyzed</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-white font-mono">{fleetSummary.total_buses_analyzed}</span>
              <span className="text-[11px] text-blue-400">Buses Tracked</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-1">30-day continuous telemetry</div>
          </div>

          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">High-Stress Vehicles</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-rose-400 font-mono">{fleetSummary.high_risk_vehicles_count}</span>
              <span className="text-[11px] text-rose-300">Flagged Anomaly</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-1">Multi-factor correlation risk</div>
          </div>

          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Immediate Replacements</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-red-400 font-mono">
                {(fleetSummary.maintenance_action_breakdown?.["IMMEDIATE ACTION"] || 0) +
                 (fleetSummary.maintenance_action_breakdown?.["BEFORE NEXT JOURNEY"] || 0)}
              </span>
              <span className="text-[11px] text-red-300">Pre-Departure Holds</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-1">Tread &lt; 3.0mm or high burst risk</div>
          </div>

          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Upcoming (Next 7 Days)</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-amber-400 font-mono">
                {fleetSummary.maintenance_action_breakdown?.["WITHIN 7 DAYS"] || 0}
              </span>
              <span className="text-[11px] text-amber-300">Depot Queue</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-1">Usage-driven wearout forecast</div>
          </div>
        </div>
      )}

      {/* Vehicle Profile Selector & Operating Pattern Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Inspecting Vehicle:</span>
                <select
                  value={selectedBusId}
                  onChange={(e) => setSelectedBusId(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1 text-xs text-white font-mono font-bold"
                >
                  {buses.map(b => (
                    <option key={b.id} value={b.id}>{b.id} — {b.bus_type}</option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                Depot: {patternData ? buses.find(b => b.id === selectedBusId)?.current_depot_id || 'DEPOT_CHENNAI' : 'Loading...'}
              </p>
            </div>
          </div>

          {patternData && (
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getPatternBadgeColor(patternData.primary_pattern)}`}>
                Pattern: {patternData.primary_pattern.replace(/_/g, ' ')}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Confidence: {(patternData.confidence_score * 100).toFixed(0)}%
              </span>
            </div>
          )}
        </div>

        {/* Operating Pattern Narrative and Key Stress Telemetry */}
        {patternData && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8 space-y-2">
              <div className="text-xs text-slate-300 font-medium leading-relaxed bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                <span className="text-indigo-400 font-bold block mb-1">Operating Profile Diagnosis:</span>
                {patternData.pattern_description}
              </div>

              {/* Multi-Factor Meta-Pattern Correlation Alert */}
              {metaPattern && (
                <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                  metaPattern.risk_level === 'CRITICAL' ? 'bg-red-950/30 border-red-500/40 text-red-200' :
                  metaPattern.risk_level === 'HIGH' ? 'bg-amber-950/30 border-amber-500/40 text-amber-200' :
                  'bg-blue-950/30 border-blue-500/40 text-blue-200'
                }`}>
                  <div className="flex items-center justify-between font-bold">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      Meta-Pattern Correlator: {metaPattern.risk_title}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-slate-950/80 border">
                      Anomaly Score: {metaPattern.anomaly_score}/100
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">{metaPattern.evidence_summary}</p>
                  <p className="text-[11px] font-medium text-emerald-400 pt-1 border-t border-slate-800/80">
                    <strong>Corrective Maintenance Action:</strong> {metaPattern.recommendation}
                  </p>
                </div>
              )}
            </div>

            {/* Operating Stress Gauges */}
            <div className="md:col-span-4 grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-500 uppercase font-mono block">Driving Aggression</span>
                <span className={`text-xl font-bold font-mono ${patternData.aggression_score > 50 ? 'text-red-400' : 'text-blue-400'}`}>
                  {patternData.aggression_score}/100
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">{patternData.braking_intensity} Braking</span>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-500 uppercase font-mono block">Stress Index</span>
                <span className={`text-xl font-bold font-mono ${patternData.stress_index > 50 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {patternData.stress_index}/100
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">{patternData.roughness_exposure} Surface</span>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-500 uppercase font-mono block">Daily Distance</span>
                <span className="text-xl font-bold text-white font-mono">
                  {patternData.metrics_30d.avg_daily_distance_km} km
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Avg speed: {patternData.metrics_30d.avg_speed_kmh} km/h</span>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-500 uppercase font-mono block">Thermal Stress</span>
                <span className={`text-xl font-bold font-mono ${patternData.thermal_stress_level === 'CRITICAL' ? 'text-red-400' : 'text-indigo-400'}`}>
                  {patternData.metrics_30d.avg_ambient_temp_c}°C
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">{patternData.thermal_stress_level} Heat Load</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Usage-Based Predictive Maintenance Forecast Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              Daily-Usage Predictive Maintenance & Time-to-Failure Forecast
            </h3>
            <p className="text-xs text-slate-400">
              Days to 3.0mm critical legal tread calculated from simulated daily mileage and observed operational wear stress.
            </p>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            Daily Usage Base: {patternData?.metrics_30d?.avg_daily_distance_km || 350} km/day
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] uppercase font-mono text-slate-400">
                <th className="py-2.5 px-3">Position</th>
                <th className="py-2.5 px-3">Tyre Specs</th>
                <th className="py-2.5 px-3">Current Tread</th>
                <th className="py-2.5 px-3">Wear Rate</th>
                <th className="py-2.5 px-3">Burst Probability</th>
                <th className="py-2.5 px-3">Days to 3.0mm</th>
                <th className="py-2.5 px-3">Maintenance Category</th>
                <th className="py-2.5 px-3 text-right">Depot Requisition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {forecasts.map(fc => (
                <tr key={fc.tyre_id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3 px-3 font-mono font-bold text-white flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-500" />
                    {fc.position}
                  </td>
                  <td className="py-3 px-3 text-slate-300">
                    <div>{fc.brand}</div>
                    <div className="text-[10px] text-slate-500 font-mono">{fc.size}</div>
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-white">
                    <span className={fc.current_tread_mm < 3.0 ? 'text-red-400 font-bold' : fc.current_tread_mm < 4.5 ? 'text-amber-400' : 'text-emerald-400'}>
                      {fc.current_tread_mm.toFixed(1)} mm
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-300">
                    {fc.wear_rate_mm_1k.toFixed(3)} <span className="text-[10px] text-slate-500">mm/1k km</span>
                  </td>
                  <td className="py-3 px-3 font-mono">
                    <span className={fc.burst_risk_pct >= 40 ? 'text-red-400 font-bold' : 'text-slate-300'}>
                      {fc.burst_risk_pct}%
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono font-bold">
                    <span className={fc.days_to_3mm <= 2 ? 'text-red-400' : fc.days_to_3mm <= 7 ? 'text-amber-400' : 'text-white'}>
                      {fc.days_to_3mm} days
                    </span>
                    <span className="text-[10px] text-slate-500 block">({fc.days_to_rul_expiration} RUL days)</span>
                  </td>
                  <td className="py-3 px-3">
                    <span className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-bold border ${getActionBadgeColor(fc.action_category)}`}>
                      {fc.action_category}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      onClick={() => openRequisitionForTyre(fc)}
                      className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold shadow transition"
                    >
                      Check Nearby Stock
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Analytics Charts Row: 30-Day Telemetry & Tread Wear Decay Modeling */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: 30-Day Operational Telemetry Trends */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-white flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-blue-400" />
                30-Day Daily Mileage, Braking & Thermal Trends
              </h3>
              <p className="text-[11px] text-slate-400">Daily driving aggression events and ambient highway temperature</p>
            </div>
          </div>

          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyAnalytics}>
                <defs>
                  <linearGradient id="colorDistance" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0}/>
                  </linearGradient>
                  <linearGradient id="colorBraking" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="left" stroke="#3b82f6" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="right" orientation="right" stroke="#f43f5e" tick={{ fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '11px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Area yAxisId="left" type="monotone" dataKey="distance_km" name="Distance (km)" stroke="#3b82f6" fillOpacity={1} fill="url(#colorDistance)" />
                <Area yAxisId="right" type="monotone" dataKey="harsh_braking" name="Harsh Braking" stroke="#f43f5e" fillOpacity={1} fill="url(#colorBraking)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Wear Decay Curve Modeling */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-white flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-emerald-400" />
                Tread Wear Decay Curve vs 3.0mm Legal Minimum
              </h3>
              <p className="text-[11px] text-slate-400">Simulated 60-day tread loss under observed operational stress vs highway baseline</p>
            </div>
          </div>

          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={wearDecayChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="day" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis domain={[2, 12]} stroke="#94a3b8" tick={{ fontSize: 10 }} unit=" mm" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '11px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Line type="monotone" dataKey="observed_tread" name="Observed Stress Decay" stroke="#f43f5e" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="baseline_tread" name="Highway Baseline Decay" stroke="#10b981" strokeWidth={2} strokeDasharray="5 5" />
                <Line type="monotone" dataKey="statutory_limit" name="Statutory Limit (3.0mm)" stroke="#ef4444" strokeWidth={2} strokeDasharray="3 3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Requisition Drawer / Modal */}
      {showRequisitionDrawer && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Package className="w-5 h-5 text-indigo-400" />
                  Automated Nearby Depot Requisition
                </h3>
                <p className="text-xs text-slate-400">
                  Target: {selectedBusId} | Tyre {requisitionTyre?.position} ({requisitionTyre?.size})
                </p>
              </div>
              <button
                onClick={() => setShowRequisitionDrawer(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            {requisitionResult ? (
              <div className="space-y-4">
                <div className={`p-4 rounded-xl border text-xs space-y-2 ${
                  requisitionResult.is_duplicate ? 'bg-amber-950/40 border-amber-500/40 text-amber-200' : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                }`}>
                  <h4 className="font-bold flex items-center gap-1.5 text-sm">
                    {requisitionResult.is_duplicate ? (
                      <>
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                        Existing Requisition In Progress (Duplicate Prevented)
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        Automated Replacement Request Created Successfully!
                      </>
                    )}
                  </h4>
                  <p>{requisitionResult.message}</p>
                  <div className="space-y-1 text-slate-300 pt-2 border-t border-slate-800/80">
                    <div>Requisition ID: <strong className="text-white font-mono">{requisitionResult.request_id || requisitionResult.existing_request_id}</strong></div>
                    <div>Status: <strong className="text-indigo-400">{requisitionResult.status}</strong></div>
                    <div>Bus Dispatch Readiness: <strong className="text-rose-400">{requisitionResult.bus_readiness || 'SAFETY HOLD'}</strong></div>
                  </div>
                </div>

                <button
                  onClick={() => setShowRequisitionDrawer(false)}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold"
                >
                  Close & Return to Intelligence
                </button>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                {/* Tyre trigger diagnostics summary */}
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-mono">Current Measurement</span>
                    <strong className="text-white font-mono text-sm">{requisitionTyre?.current_tread_mm} mm</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-mono">Burst Risk</span>
                    <strong className="text-red-400 font-mono text-sm">{requisitionTyre?.burst_risk_pct}%</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-mono">Days to 3.0mm</span>
                    <strong className="text-amber-400 font-mono text-sm">{requisitionTyre?.days_to_3mm} days</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-mono">Urgency Category</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getActionBadgeColor(requisitionTyre?.action_category)}`}>
                      {requisitionTyre?.action_category}
                    </span>
                  </div>
                </div>

                {/* Nearby Depots Ranked List */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-blue-400" />
                    Nearby State Depots with Compatible Inventory ({requisitionTyre?.size}):
                  </h4>

                  {requisitionLoading ? (
                    <div className="py-8 text-center text-slate-400 text-xs">Scanning state depot inventories...</div>
                  ) : nearbyDepots?.all_depots_ranked ? (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {nearbyDepots.all_depots_ranked.map((dep, idx) => (
                        <div
                          key={dep.depot_id}
                          className={`p-3 rounded-xl border text-xs flex items-center justify-between transition ${
                            dep.recommendation_rank === 1 && dep.compatible_stock_available > 0
                              ? 'bg-emerald-950/30 border-emerald-500/50 text-emerald-200'
                              : 'bg-slate-950/70 border-slate-800 text-slate-300'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] text-slate-400">#{dep.recommendation_rank}</span>
                              <strong className="text-white">{dep.depot_name}</strong>
                              {dep.is_local_depot && (
                                <span className="px-1.5 py-0.5 text-[9px] bg-blue-500/20 text-blue-300 rounded border border-blue-500/30 font-bold">
                                  CURRENT BUS DEPOT
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5">{dep.rationale}</p>
                          </div>
                          <div className="text-right shrink-0 font-mono">
                            <div className="font-bold text-white">{dep.distance_km} km</div>
                            <div className={dep.compatible_stock_available > 0 ? 'text-emerald-400 font-bold' : 'text-red-400'}>
                              {dep.compatible_stock_available} in stock
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-slate-400">No depot data available.</div>
                  )}
                </div>

                {/* Action button */}
                <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    * Bus will be automatically marked <strong>NOT READY (SAFETY HOLD)</strong> upon requisition creation.
                  </span>
                  <button
                    onClick={handleAutoCreateRequisition}
                    disabled={requisitionLoading}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition shadow-lg shadow-emerald-600/25 flex items-center gap-2"
                  >
                    <Package className="w-4 h-4" />
                    <span>Authorize & Dispatch Requisition</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
