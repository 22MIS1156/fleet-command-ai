import React, { useState, useEffect } from 'react';
import {
  ShieldAlert, CheckCircle2, AlertTriangle, Disc, ArrowRight,
  Navigation, RefreshCw, Truck, Thermometer, UserCheck, Calendar,
  Layers, Package, MapPin, ChevronRight, Info, Plus, Trash2, ArrowUpRight,
  Check, Clock, Sliders, Sparkles, Send
} from 'lucide-react';
import { api } from '../services/api';

export default function JourneyFeasibilityPage({ setActivePage }) {
  const [activeTab, setActiveTab] = useState("multi_trip"); // "multi_trip" | "festival" | "single_trip"
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // ----------------------------------------------------
  // TAB 1: Single-Trip State
  // ----------------------------------------------------
  const [singleBusId, setSingleBusId] = useState("BUS_0042");
  const [singleSource, setSingleSource] = useState("Chennai");
  const [singleDestination, setSingleDestination] = useState("Coimbatore");
  const [singlePassengerLoad, setSinglePassengerLoad] = useState(45);
  const [singleSafetyReserveKm, setSingleSafetyReserveKm] = useState(150);
  const [singleWeather, setSingleWeather] = useState("Sunny");
  const [singleAmbientTemp, setSingleAmbientTemp] = useState(34);
  const [singleAssessment, setSingleAssessment] = useState(null);

  // ----------------------------------------------------
  // TAB 2: Multi-Trip Journey Planner State
  // ----------------------------------------------------
  const [multiBusId, setMultiBusId] = useState("BUS_0001");
  const [multiTyreConfig, setMultiTyreConfig] = useState("6-tyre"); // "6-tyre" | "4-tyre"
  const [multiSource, setMultiSource] = useState("Chennai");
  const [multiDestination, setMultiDestination] = useState("Madurai");
  const [multiRoundTrips, setMultiRoundTrips] = useState(3);
  const [multiOneWayTrips, setMultiOneWayTrips] = useState(0);
  const [multiOperatingDays, setMultiOperatingDays] = useState(4);
  const [multiAdditionalKm, setMultiAdditionalKm] = useState(50);
  const [multiSafetyReserveKm, setMultiSafetyReserveKm] = useState(300);

  // Auto-calculated distance preview
  const [distanceCalc, setDistanceCalc] = useState(null);
  const [multiRecommendation, setMultiRecommendation] = useState(null);
  const [installedTyres, setInstalledTyres] = useState([]);

  // ----------------------------------------------------
  // TAB 3: Festival Fleet Planning State
  // ----------------------------------------------------
  const [festivalName, setFestivalName] = useState("Pongal Festival Rush");
  const [festivalStartDate, setFestivalStartDate] = useState("2026-01-12");
  const [festivalEndDate, setFestivalEndDate] = useState("2026-01-18");
  const [festivalSchedules, setFestivalSchedules] = useState([
    { bus_id: "BUS_0001", source: "Chennai", destination: "Madurai", round_trips: 4, operating_days: 5, tyre_config: "6-tyre" },
    { bus_id: "BUS_0002", source: "Chennai", destination: "Coimbatore", round_trips: 3, operating_days: 4, tyre_config: "6-tyre" },
    { bus_id: "BUS_0003", source: "Chennai", destination: "Tiruchirappalli", round_trips: 5, operating_days: 6, tyre_config: "6-tyre" },
    { bus_id: "BUS_0004", source: "Madurai", destination: "Tirunelveli", round_trips: 6, operating_days: 5, tyre_config: "4-tyre" }
  ]);
  const [festivalPlanResult, setFestivalPlanResult] = useState(null);

  // Load initial bus list
  useEffect(() => {
    api.getBuses().then(data => {
      if (data && data.length > 0) {
        setBuses(data);
        setSingleBusId(data[0].id);
        setMultiBusId(data[0].id);
      }
    }).catch(console.error);
  }, []);

  // Fetch installed tyres when multiBusId changes
  useEffect(() => {
    if (multiBusId) {
      api.getTyres(multiBusId).then(data => {
        setInstalledTyres(data || []);
      }).catch(console.error);
    }
  }, [multiBusId]);

  // Recalculate multi-trip distance preview
  useEffect(() => {
    api.calculateMultiTripDistance({
      source: multiSource,
      destination: multiDestination,
      round_trips: Number(multiRoundTrips) || 1,
      one_way_trips: Number(multiOneWayTrips) || 0,
      additional_km: Number(multiAdditionalKm) || 0
    }).then(res => {
      setDistanceCalc(res);
    }).catch(console.error);
  }, [multiSource, multiDestination, multiRoundTrips, multiOneWayTrips, multiAdditionalKm]);

  // Run Single-Trip Assessment
  const runSingleAssessment = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.assessJourney({
        bus_id: singleBusId,
        source: singleSource,
        destination: singleDestination,
        passenger_load: Number(singlePassengerLoad),
        safety_reserve_km: Number(singleSafetyReserveKm),
        weather: singleWeather,
        ambient_temp_c: Number(singleAmbientTemp)
      });
      setSingleAssessment(res);
    } catch (err) {
      setError(err.message || "Failed to assess journey feasibility.");
    } finally {
      setLoading(false);
    }
  };

  // Run Multi-Trip Tyre Recommendation
  const runMultiTripRecommendation = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.recommendMultiTripTyres({
        bus_id: multiBusId,
        source: multiSource,
        destination: multiDestination,
        round_trips: Number(multiRoundTrips),
        one_way_trips: Number(multiOneWayTrips),
        operating_days: Number(multiOperatingDays),
        additional_km: Number(multiAdditionalKm),
        safety_reserve_km: Number(multiSafetyReserveKm),
        tyre_config: multiTyreConfig
      });
      setMultiRecommendation(res);
    } catch (err) {
      setError(err.message || "Failed to run multi-trip tyre recommendation.");
    } finally {
      setLoading(false);
    }
  };

  // Run Festival Fleet Plan
  const runFestivalFleetPlan = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.planFestivalFleet({
        festival_name: festivalName,
        start_date: festivalStartDate,
        end_date: festivalEndDate,
        bus_schedules: festivalSchedules
      });
      setFestivalPlanResult(res);
    } catch (err) {
      setError(err.message || "Failed to generate festival fleet plan.");
    } finally {
      setLoading(false);
    }
  };

  // Helpers to add/remove festival schedule rows
  const addFestivalScheduleRow = () => {
    const nextBus = buses.find(b => !festivalSchedules.some(s => s.bus_id === b.id)) || buses[0];
    setFestivalSchedules(prev => [
      ...prev,
      {
        bus_id: nextBus ? nextBus.id : `BUS_${String(prev.length + 1).padStart(4, '0')}`,
        source: "Chennai",
        destination: "Salem",
        round_trips: 3,
        operating_days: 4,
        tyre_config: "6-tyre"
      }
    ]);
  };

  const removeFestivalScheduleRow = (index) => {
    setFestivalSchedules(prev => prev.filter((_, i) => i !== index));
  };

  const updateFestivalScheduleRow = (index, field, value) => {
    setFestivalSchedules(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-bold text-white">Route-Based Tyre Recommendation & Festival Fleet Engine</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Evaluate cumulative multi-trip wear demand, enforce steer anti-rollover & dual-wheel pairing rules, and plan fleet readiness for festival rushes.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab("multi_trip")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === "multi_trip"
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Multi-Trip Planner</span>
          </button>

          <button
            onClick={() => setActiveTab("festival")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === "festival"
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Festival Fleet Dashboard</span>
          </button>

          <button
            onClick={() => setActiveTab("single_trip")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === "single_trip"
                ? 'bg-slate-700 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Single-Trip Safety Gate</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3.5 text-xs text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: MULTI-TRIP JOURNEY PLANNER & INTELLIGENT TYRE RECOMMENDATION       */}
      {/* ========================================================================= */}
      {activeTab === "multi_trip" && (
        <div className="space-y-6">
          {/* Inputs Section: Bus Info & Multi-Trip Parameters */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-2">
                <Sliders className="w-4 h-4 text-blue-400" />
                <span>Multi-Trip Schedule & Bus Configuration</span>
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Tyre Setup:</span>
                <div className="flex bg-slate-950 p-0.5 rounded border border-slate-800 text-[11px] font-mono">
                  <button
                    onClick={() => setMultiTyreConfig("6-tyre")}
                    className={`px-2.5 py-1 rounded ${multiTyreConfig === '6-tyre' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400'}`}
                  >
                    6-Tyre (Commercial Duals)
                  </button>
                  <button
                    onClick={() => setMultiTyreConfig("4-tyre")}
                    className={`px-2.5 py-1 rounded ${multiTyreConfig === '4-tyre' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400'}`}
                  >
                    4-Tyre (Standard)
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Target Bus ID</label>
                <select
                  value={multiBusId}
                  onChange={(e) => setMultiBusId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono font-bold"
                >
                  {buses.map(b => (
                    <option key={b.id} value={b.id}>{b.id} ({b.bus_type} - {b.registration_number})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Source Hub</label>
                <input
                  type="text"
                  value={multiSource}
                  onChange={(e) => setMultiSource(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Destination Hub</label>
                <input
                  type="text"
                  value={multiDestination}
                  onChange={(e) => setMultiDestination(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Round Trips</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={multiRoundTrips}
                  onChange={(e) => setMultiRoundTrips(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Operating Days</label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={multiOperatingDays}
                  onChange={(e) => setMultiOperatingDays(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Depot / Deadhead km</label>
                <input
                  type="number"
                  value={multiAdditionalKm}
                  onChange={(e) => setMultiAdditionalKm(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono"
                />
              </div>
            </div>

            {/* Total Planned Distance Formula Banner */}
            {distanceCalc && (
              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-4 font-mono">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px]">One-Way Distance:</span>
                    <span className="text-white font-bold">{distanceCalc.one_way_distance_km} km</span>
                  </div>
                  <div className="text-slate-600">✕ 2 ✕</div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Round Trips:</span>
                    <span className="text-blue-400 font-bold">{distanceCalc.round_trips} trips</span>
                  </div>
                  <div className="text-slate-600">+</div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Depot Deadhead:</span>
                    <span className="text-slate-300 font-bold">{distanceCalc.additional_km} km</span>
                  </div>
                  <div className="text-slate-600">=</div>
                  <div className="bg-blue-500/10 px-3 py-1 rounded border border-blue-500/30">
                    <span className="text-slate-400 block text-[10px]">Total Planned Distance:</span>
                    <span className="text-blue-400 font-bold text-sm">{distanceCalc.total_distance_km} km</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-slate-500 block text-[10px]">Required RUL (+300km Reserve):</span>
                    <span className="text-emerald-400 font-bold text-xs">{distanceCalc.total_distance_km + Number(multiSafetyReserveKm)} km</span>
                  </div>
                  <button
                    onClick={runMultiTripRecommendation}
                    disabled={loading}
                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-lg shadow-blue-600/30 transition"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>Run Intelligent Tyre Allocation</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Installed Tyres Summary Table */}
          {installedTyres.length > 0 && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center justify-between">
                <span>Currently Installed Tyres on Chassis ({multiBusId})</span>
                <span className="text-[10px] text-slate-500">Live Database State</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {installedTyres.map(tyre => (
                  <div key={tyre.id} className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded bg-slate-800 text-white font-mono font-bold text-[11px] flex items-center justify-center">
                        {tyre.position}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        tyre.condition === 'EXCELLENT' ? 'text-emerald-400 bg-emerald-500/10' :
                        tyre.condition === 'GOOD' ? 'text-blue-400 bg-blue-500/10' :
                        'text-red-400 bg-red-500/10'
                      }`}>
                        {tyre.condition}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono">
                      <span className="text-slate-400 block truncate">{tyre.brand} {tyre.model}</span>
                      <div className="flex justify-between text-slate-300 mt-1">
                        <span className="text-slate-500">Tread:</span>
                        <span className="font-bold">{tyre.current_tread_depth_mm} mm</span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span className="text-slate-500">RUL:</span>
                        <span className="font-bold text-blue-400">{tyre.estimated_remaining_life_km} km</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Allocation Recommendation Results */}
          {multiRecommendation && (
            <div className="space-y-5">
              {/* Overall Feasibility Banner */}
              <div className={`p-5 rounded-xl border flex flex-wrap items-center justify-between gap-4 ${
                multiRecommendation.is_authorized_ready
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : 'bg-red-500/10 border-red-500/30 text-red-200'
              }`}>
                <div className="flex items-center gap-3.5">
                  <div className={`p-3 rounded-xl ${
                    multiRecommendation.is_authorized_ready ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                  }`}>
                    {multiRecommendation.is_authorized_ready ? <CheckCircle2 className="w-7 h-7" /> : <ShieldAlert className="w-7 h-7 animate-pulse" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono uppercase tracking-wider font-semibold">Pre-Departure Recommendation Status:</span>
                      <span className={`px-2.5 py-0.5 rounded text-xs font-bold font-mono ${
                        multiRecommendation.overall_feasibility_status === 'SUITABLE FOR AUTHORISED DISPATCH REVIEW'
                          ? 'bg-emerald-600 text-white'
                          : multiRecommendation.overall_feasibility_status === 'SUITABLE AFTER INSPECTION'
                          ? 'bg-amber-600 text-white'
                          : 'bg-red-600 text-white'
                      }`}>
                        {multiRecommendation.overall_feasibility_status}
                      </span>
                    </div>
                    <p className="text-xs font-medium mt-1 text-slate-300 max-w-3xl">
                      {multiRecommendation.summary_recommendation}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono">
                  <div className="bg-slate-900/90 px-3 py-2 rounded-lg border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-500 block uppercase">Replacements</span>
                    <span className="font-bold text-amber-400 text-sm">{multiRecommendation.replacements_needed_count} Tyre(s)</span>
                  </div>
                  <div className="bg-slate-900/90 px-3 py-2 rounded-lg border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-500 block uppercase">Total Distance</span>
                    <span className="font-bold text-white text-sm">{multiRecommendation.total_planned_distance_km} km</span>
                  </div>
                </div>
              </div>

              {/* Position-Specific Allocation Table */}
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                    Position-Specific Allocation & Engineering Rules
                  </h3>
                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" /> Keep Installed
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-blue-400" /> Depot Replacement
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-amber-400" /> Inter-Depot Transfer
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-800 text-[10px] text-slate-500 uppercase font-mono">
                        <th className="py-2.5 px-3">Position</th>
                        <th className="py-2.5 px-3">Axle Type</th>
                        <th className="py-2.5 px-3">Action Status</th>
                        <th className="py-2.5 px-3">Recommended Tyre</th>
                        <th className="py-2.5 px-3">Tread Depth</th>
                        <th className="py-2.5 px-3">Estimated RUL</th>
                        <th className="py-2.5 px-3">Safety Margin</th>
                        <th className="py-2.5 px-3">Engineering Justification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {multiRecommendation.position_recommendations.map((pos) => (
                        <tr key={pos.position} className="hover:bg-slate-800/40 transition">
                          <td className="py-3 px-3 font-bold text-white">
                            <span className="w-7 h-7 rounded bg-slate-800 flex items-center justify-center font-mono">
                              {pos.position}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-400">
                            {pos.is_steer_axle ? (
                              <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 text-[10px] font-bold border border-blue-500/20">
                                Steer (Safety-Critical)
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                                Drive Axle
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              pos.action === 'KEEP_INSTALLED'
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : pos.action === 'INSTALL_FROM_DEPOT_STOCK'
                                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}>
                              {pos.action.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-200">
                            <span className="font-bold block">{pos.recommended_tyre_id}</span>
                            <span className="text-[10px] text-slate-400">{pos.brand} {pos.model}</span>
                          </td>
                          <td className="py-3 px-3 font-bold text-white">
                            {pos.tread_depth_mm} mm
                          </td>
                          <td className="py-3 px-3 text-blue-400 font-bold">
                            {pos.estimated_rul_km.toLocaleString()} km
                          </td>
                          <td className="py-3 px-3">
                            <span className={`font-bold ${pos.remaining_reserve_margin_km >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                              {pos.remaining_reserve_margin_km >= 0 ? `+${pos.remaining_reserve_margin_km.toLocaleString()}` : pos.remaining_reserve_margin_km.toLocaleString()} km
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[11px] font-sans text-slate-300 max-w-xs">
                            {pos.justification}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Dual-Wheel Pairing Analysis & Depot Availability Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Dual-Wheel Pairing Card */}
                {multiRecommendation.dual_wheel_pairing && (
                  <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono flex items-center gap-2">
                      <Layers className="w-4 h-4 text-blue-400" />
                      <span>Commercial Dual-Wheel Pairing Rule (Δ ≤ 1.5 mm)</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Dual rear tyres must have matched diameters. Depth discrepancies over 1.5 mm shift 80% dynamic load to the larger tyre, inducing premature thermal blowout.
                    </p>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      {/* Left Duals */}
                      <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1.5 font-mono text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 font-bold">Left Duals (RLI / RLO):</span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            multiRecommendation.dual_wheel_pairing.left_dual_status === 'COMPLIANT'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-red-500/20 text-red-400'
                          }`}>
                            {multiRecommendation.dual_wheel_pairing.left_dual_status}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-300 text-[11px]">
                          <span className="text-slate-500">Depth Difference:</span>
                          <span className="font-bold">{multiRecommendation.dual_wheel_pairing.left_dual_diff_mm} mm</span>
                        </div>
                      </div>

                      {/* Right Duals */}
                      <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1.5 font-mono text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 font-bold">Right Duals (RRI / RRO):</span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            multiRecommendation.dual_wheel_pairing.right_dual_status === 'COMPLIANT'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-red-500/20 text-red-400'
                          }`}>
                            {multiRecommendation.dual_wheel_pairing.right_dual_status}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-300 text-[11px]">
                          <span className="text-slate-500">Depth Difference:</span>
                          <span className="font-bold">{multiRecommendation.dual_wheel_pairing.right_dual_diff_mm} mm</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Local Depot Stock & Inter-Depot Transfers Card */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Package className="w-4 h-4 text-emerald-400" />
                      <span>Depot Stock & Transfer Logistics</span>
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      Depot: {multiRecommendation.depot_id}
                    </span>
                  </h3>

                  <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 flex justify-between items-center font-mono text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase">Home Depot Available Stock</span>
                      <span className="text-sm font-bold text-white">{multiRecommendation.depot_available_stock_count} Tyres Available</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 block uppercase">Required for Schedule</span>
                      <span className="text-sm font-bold text-amber-400">{multiRecommendation.replacements_needed_count} Needed</span>
                    </div>
                  </div>

                  {/* Inter-Depot Transfers if any */}
                  {multiRecommendation.inter_depot_transfers && multiRecommendation.inter_depot_transfers.length > 0 ? (
                    <div className="space-y-2">
                      <span className="text-[11px] font-bold text-amber-400 uppercase font-mono block">
                        Inter-Depot Stock Transfers Activated:
                      </span>
                      {multiRecommendation.inter_depot_transfers.map((tr, idx) => (
                        <div key={idx} className="bg-amber-500/10 border border-amber-500/20 p-2.5 rounded text-xs flex justify-between items-center">
                          <div>
                            <span className="font-bold text-amber-300 font-mono block">{tr.source_depot_name} → {multiRecommendation.depot_id}</span>
                            <span className="text-[10px] text-slate-400">Position: {tr.position} | Transit: {tr.transit_hours} hrs ({tr.distance_km} km)</span>
                          </div>
                          <span className="px-2 py-1 bg-amber-500/20 text-amber-300 font-bold text-[10px] rounded font-mono">
                            {tr.units_transferred} Unit
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-emerald-400 font-mono flex items-center gap-1.5 pt-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Home depot stock is sufficient for all planned multi-trip allocations.</span>
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: FESTIVAL FLEET MULTI-BUS DASHBOARD                                 */}
      {/* ========================================================================= */}
      {activeTab === "festival" && (
        <div className="space-y-6">
          {/* Festival Controls Header */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-xs font-bold text-purple-400 uppercase tracking-wider font-mono flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-purple-400" />
                  <span>Festival Period Multi-Bus Planning Engine</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Coordinate fleet-wide multi-trip rotations across major holiday rushes (Pongal, Diwali, Summer Special).
                </p>
              </div>

              <button
                onClick={runFestivalFleetPlan}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold shadow-lg shadow-purple-600/30 transition"
              >
                <Sparkles className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Run Fleet-Wide Readiness Plan</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Festival / Rush Event</label>
                <select
                  value={festivalName}
                  onChange={(e) => setFestivalName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono font-bold"
                >
                  <option value="Pongal Festival Rush">Pongal Festival Rush (Jan Peak)</option>
                  <option value="Diwali Super Rush">Diwali Super Rush (Nov Peak)</option>
                  <option value="Summer Special Express">Summer Special Express (May Rush)</option>
                  <option value="Sabarimala Pilgrimage Season">Sabarimala Pilgrimage Season</option>
                  <option value="Custom Multi-Bus Surge">Custom Fleet Surge</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Start Date</label>
                <input
                  type="date"
                  value={festivalStartDate}
                  onChange={(e) => setFestivalStartDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">End Date</label>
                <input
                  type="date"
                  value={festivalEndDate}
                  onChange={(e) => setFestivalEndDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono"
                />
              </div>
            </div>

            {/* Configured Fleet Buses Schedule Table */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300 uppercase font-mono">
                  Assigned Bus Operations Roster ({festivalSchedules.length} Buses)
                </span>
                <button
                  onClick={addFestivalScheduleRow}
                  className="flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300 font-mono font-semibold"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Bus Schedule</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] text-slate-500 uppercase font-mono">
                      <th className="py-2 px-2.5">Bus ID</th>
                      <th className="py-2 px-2.5">Config</th>
                      <th className="py-2 px-2.5">Origin Hub</th>
                      <th className="py-2 px-2.5">Destination Hub</th>
                      <th className="py-2 px-2.5">Round Trips</th>
                      <th className="py-2 px-2.5">Days</th>
                      <th className="py-2 px-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {festivalSchedules.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-800/40">
                        <td className="py-2 px-2.5">
                          <select
                            value={row.bus_id}
                            onChange={(e) => updateFestivalScheduleRow(idx, 'bus_id', e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-white font-bold text-xs"
                          >
                            {buses.map(b => (
                              <option key={b.id} value={b.id}>{b.id}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-2.5">
                          <select
                            value={row.tyre_config}
                            onChange={(e) => updateFestivalScheduleRow(idx, 'tyre_config', e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-slate-300 text-xs"
                          >
                            <option value="6-tyre">6-Tyre</option>
                            <option value="4-tyre">4-Tyre</option>
                          </select>
                        </td>
                        <td className="py-2 px-2.5">
                          <input
                            type="text"
                            value={row.source}
                            onChange={(e) => updateFestivalScheduleRow(idx, 'source', e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-white text-xs w-28"
                          />
                        </td>
                        <td className="py-2 px-2.5">
                          <input
                            type="text"
                            value={row.destination}
                            onChange={(e) => updateFestivalScheduleRow(idx, 'destination', e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-white text-xs w-28"
                          />
                        </td>
                        <td className="py-2 px-2.5">
                          <input
                            type="number"
                            min="1"
                            max="20"
                            value={row.round_trips}
                            onChange={(e) => updateFestivalScheduleRow(idx, 'round_trips', Number(e.target.value))}
                            className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-blue-400 font-bold text-xs w-16"
                          />
                        </td>
                        <td className="py-2 px-2.5">
                          <input
                            type="number"
                            min="1"
                            max="30"
                            value={row.operating_days}
                            onChange={(e) => updateFestivalScheduleRow(idx, 'operating_days', Number(e.target.value))}
                            className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-slate-300 text-xs w-16"
                          />
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          <button
                            onClick={() => removeFestivalScheduleRow(idx)}
                            disabled={festivalSchedules.length <= 1}
                            className="p-1 text-slate-500 hover:text-red-400 disabled:opacity-30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Festival Plan Results Dashboard */}
          {festivalPlanResult && (
            <div className="space-y-5">
              {/* Fleet KPIs Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
                  <span className="text-[10px] text-slate-500 uppercase font-mono block">Fleet Operating Buses</span>
                  <span className="text-2xl font-bold text-white font-mono">{festivalPlanResult.fleet_kpis?.total_buses_operating} Buses</span>
                  <span className="text-[10px] text-slate-400 mt-1 block">{festivalPlanResult.fleet_kpis?.total_planned_round_trips} Scheduled Trips</span>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
                  <span className="text-[10px] text-slate-500 uppercase font-mono block">Aggregate Fleet Distance</span>
                  <span className="text-2xl font-bold text-blue-400 font-mono">
                    {festivalPlanResult.fleet_kpis?.total_fleet_planned_km.toLocaleString()} km
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">Full Period Cumulative</span>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
                  <span className="text-[10px] text-slate-500 uppercase font-mono block">Ready for Dispatch</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-emerald-400 font-mono">{festivalPlanResult.fleet_kpis?.ready_buses_count}</span>
                    <span className="text-xs text-slate-400 font-mono">/ {festivalPlanResult.fleet_kpis?.total_buses_operating}</span>
                  </div>
                  <span className="text-[10px] text-amber-400 mt-1 block">
                    {festivalPlanResult.fleet_kpis?.requiring_tyres_buses_count} require tyre changes
                  </span>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
                  <span className="text-[10px] text-slate-500 uppercase font-mono block">Fleet Tyre Demand</span>
                  <span className="text-2xl font-bold text-amber-400 font-mono">
                    {festivalPlanResult.fleet_kpis?.total_tyres_needed_across_fleet} Units
                  </span>
                  <span className="text-[10px] text-purple-400 mt-1 block">
                    {festivalPlanResult.fleet_kpis?.inter_depot_transfers_count} Inter-Depot Transfers
                  </span>
                </div>
              </div>

              {/* Individual Bus Readiness Roster */}
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                  Festival Roster: Individual Bus Readiness & Required Tyre Actions
                </h3>

                <div className="space-y-3">
                  {festivalPlanResult.bus_plans?.map((plan) => (
                    <div
                      key={plan.bus_id}
                      className={`p-4 rounded-xl border transition ${
                        plan.is_authorized_ready
                          ? 'bg-slate-950 border-slate-800'
                          : 'bg-red-950/20 border-red-500/30'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-2.5 mb-3">
                        <div className="flex items-center gap-3">
                          <span className="px-2 py-1 rounded bg-slate-800 text-white font-mono font-bold text-xs">
                            {plan.bus_id}
                          </span>
                          <div>
                            <span className="text-xs font-bold text-white font-mono">{plan.route}</span>
                            <span className="text-[11px] text-slate-400 block font-mono">
                              {plan.round_trips} Round Trips ({plan.planned_distance_km} km) • {plan.tyre_config}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className={`px-2.5 py-0.5 rounded text-xs font-bold font-mono ${
                            plan.is_authorized_ready
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : 'bg-red-500/20 text-red-400 border border-red-500/30'
                          }`}>
                            {plan.feasibility_status}
                          </span>
                        </div>
                      </div>

                      {/* Tyres Action Chips */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                        {plan.positions?.map((pos) => (
                          <div
                            key={pos.position}
                            className={`p-2 rounded border text-xs font-mono space-y-1 ${
                              pos.action === 'KEEP_INSTALLED'
                                ? 'bg-slate-900/80 border-slate-800'
                                : 'bg-amber-500/10 border-amber-500/30'
                            }`}
                          >
                            <div className="flex justify-between items-center">
                              <span className="font-bold text-white">{pos.position}</span>
                              <span className={`text-[9px] font-bold ${
                                pos.action === 'KEEP_INSTALLED' ? 'text-emerald-400' : 'text-amber-400'
                              }`}>
                                {pos.action === 'KEEP_INSTALLED' ? 'OK' : 'REPLACE'}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 block truncate">{pos.tyre_id}</span>
                            <div className="flex justify-between text-[10px] text-slate-300">
                              <span>Tread:</span>
                              <span className="font-bold">{pos.tread_mm} mm</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: ORIGINAL SINGLE-TRIP SAFETY GATE                                   */}
      {/* ========================================================================= */}
      {activeTab === "single_trip" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-xs font-bold text-slate-300 uppercase font-mono">Pre-Departure Single-Trip Feasibility</h3>
              <p className="text-xs text-slate-400">
                Single journey verification against minimum legal tread depth and safety margin.
              </p>
            </div>
            <button
              onClick={runSingleAssessment}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Re-Evaluate Single Trip</span>
            </button>
          </div>

          {/* Single-Trip Parameters */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Target Bus ID</label>
                <select
                  value={singleBusId}
                  onChange={(e) => setSingleBusId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono font-bold"
                >
                  {buses.map(b => (
                    <option key={b.id} value={b.id}>{b.id} ({b.bus_type})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Source Hub</label>
                <input
                  type="text"
                  value={singleSource}
                  onChange={(e) => setSingleSource(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Destination Hub</label>
                <input
                  type="text"
                  value={singleDestination}
                  onChange={(e) => setSingleDestination(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Passenger Load</label>
                <input
                  type="number"
                  value={singlePassengerLoad}
                  onChange={(e) => setSinglePassengerLoad(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Safety Reserve (km)</label>
                <input
                  type="number"
                  value={singleSafetyReserveKm}
                  onChange={(e) => setSingleSafetyReserveKm(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Ambient Temp (°C)</label>
                <input
                  type="number"
                  value={singleAmbientTemp}
                  onChange={(e) => setSingleAmbientTemp(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono"
                />
              </div>
            </div>
          </div>

          {/* Assessment Verdict Header */}
          {singleAssessment && (
            <div className={`p-5 rounded-xl border flex flex-wrap items-center justify-between gap-4 ${
              singleAssessment.dispatch_blocked
                ? 'bg-red-500/10 border-red-500/30 text-red-200'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
            }`}>
              <div className="flex items-center gap-3.5">
                <div className={`p-3 rounded-xl ${singleAssessment.dispatch_blocked ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                  {singleAssessment.dispatch_blocked ? <ShieldAlert className="w-7 h-7 animate-pulse" /> : <CheckCircle2 className="w-7 h-7" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono uppercase tracking-wider font-semibold">Pre-Departure Safety Gate Result:</span>
                    <span className={`px-2 py-0.5 rounded text-xs font-bold font-mono ${
                      singleAssessment.dispatch_blocked ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
                    }`}>
                      {singleAssessment.readiness_status}
                    </span>
                  </div>
                  <p className="text-xs font-medium mt-1 text-slate-300">
                    {singleAssessment.recommendation}
                  </p>
                </div>
              </div>

              {singleAssessment.dispatch_blocked && (
                <button
                  onClick={() => setActivePage("replacement_requests")}
                  className="flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-lg shadow-lg transition"
                >
                  <Truck className="w-4 h-4" />
                  <span>Initiate Emergency Tyre Replacement</span>
                </button>
              )}
            </div>
          )}

          {/* Key Route Stats */}
          {singleAssessment && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
                <span className="text-[10px] text-slate-500 uppercase font-mono block">Route Distance</span>
                <span className="text-xl font-bold text-white font-mono">{singleAssessment.route_distance_km} km</span>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
                <span className="text-[10px] text-slate-500 uppercase font-mono block">Estimated Duration</span>
                <span className="text-xl font-bold text-blue-400 font-mono">{singleAssessment.estimated_duration_hours} hrs</span>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
                <span className="text-[10px] text-slate-500 uppercase font-mono block">Configured Safety Reserve</span>
                <span className="text-xl font-bold text-slate-200 font-mono">+{singleAssessment.safety_reserve_km} km</span>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
                <span className="text-[10px] text-slate-500 uppercase font-mono block">Environmental Stress</span>
                <span className="text-xl font-bold text-amber-400 font-mono">{singleAssessment.route_stress_score} / 100</span>
              </div>
            </div>
          )}

          {/* All Tyres Status Grid */}
          {singleAssessment && singleAssessment.tyre_assessments && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white">Chassis 6-Tyre Readiness Inspection Matrix</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {singleAssessment.tyre_assessments.map((tyre) => (
                  <div
                    key={tyre.position}
                    className={`p-4 rounded-xl border transition ${
                      tyre.replacement_required
                        ? 'bg-red-950/20 border-red-500/40 shadow-red-900/10 shadow-lg'
                        : 'bg-slate-900/80 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-slate-800/80 pb-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded bg-slate-800 flex items-center justify-center font-mono font-bold text-xs text-white">
                          {tyre.position}
                        </span>
                        <div>
                          <span className="text-xs font-semibold text-white block">{tyre.tyre_id}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{tyre.classification} Condition</span>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        tyre.replacement_required
                          ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      }`}>
                        {tyre.assessment_status}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-300">
                        <span className="text-slate-500">Tread Depth:</span>
                        <span className="font-mono font-bold">{tyre.tread_depth_mm} mm</span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span className="text-slate-500">Predicted RUL:</span>
                        <span className="font-mono font-bold">{tyre.remaining_useful_life_km} km</span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span className="text-slate-500">Trip + Reserve Demand:</span>
                        <span className="font-mono text-slate-400">{singleAssessment.route_distance_km + singleAssessment.safety_reserve_km} km</span>
                      </div>
                      <div className="flex justify-between font-bold pt-1 border-t border-slate-800/60">
                        <span className="text-slate-400">Post-Trip Buffer:</span>
                        <span className={`font-mono ${tyre.remaining_life_after_journey_km < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                          {tyre.remaining_life_after_journey_km} km
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
