import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { 
  Bus, ShieldCheck, AlertTriangle, XCircle, Search, 
  Filter, Eye, CheckCircle, RefreshCw, ArrowRight, Gauge, Wrench
} from 'lucide-react';

export default function BusManagementPage({ onNavigate }) {
  const [buses, setBuses] = useState([]);
  const [depots, setDepots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Filters
  const [search, setSearch] = useState('');
  const [selectedDepot, setSelectedDepot] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  
  // Modal detail
  const [selectedBus, setSelectedBus] = useState(null);
  const [busDetails, setBusDetails] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, [selectedDepot, selectedStatus]);

  const fetchInitialData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [busList, depotList] = await Promise.all([
        api.getBuses(selectedDepot || undefined, selectedStatus || undefined),
        api.getDepots()
      ]);
      setBuses(busList);
      setDepots(depotList);
    } catch (err) {
      setError(err.message || 'Failed to load buses');
    } finally {
      setLoading(false);
    }
  };

  const openBusDetails = async (bus) => {
    setSelectedBus(bus);
    setDetailLoading(true);
    try {
      const details = await api.getBusDetails(bus.id);
      setBusDetails(details);
    } catch (err) {
      console.error(err);
    } finally {
      setDetailLoading(false);
    }
  };

  const filteredBuses = buses.filter(b => {
    const matchSearch = b.id.toLowerCase().includes(search.toLowerCase()) || 
                        (b.registration_no && b.registration_no.toLowerCase().includes(search.toLowerCase()));
    return matchSearch;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ROADWORTHY':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <ShieldCheck className="w-3.5 h-3.5" /> Roadworthy
          </span>
        );
      case 'MONITORING_REQUIRED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <AlertTriangle className="w-3.5 h-3.5" /> Monitoring
          </span>
        );
      case 'SAFETY_HOLD_CRITICAL':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/30">
            <XCircle className="w-3.5 h-3.5" /> Safety Hold
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-300">
            {status}
          </span>
        );
    }
  };

  const getTyreConditionBadge = (condition) => {
    if (condition === 'GOOD') {
      return <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">GOOD</span>;
    }
    if (condition === 'DEFECTIVE') {
      return <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-red-500/20 text-red-400 border border-red-500/30">DEFECTIVE</span>;
    }
    return <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/20 text-amber-400 border border-amber-500/30">{condition}</span>;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <Bus className="w-7 h-7 text-indigo-400" />
            Fleet Bus Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time readiness status, wheel configuration, and pre-departure safety compliance.
          </p>
        </div>
        <button
          onClick={fetchInitialData}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm font-medium border border-slate-700 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Fleet
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Total Fleet Buses</p>
          <p className="text-2xl font-bold text-white mt-1">{buses.length}</p>
        </div>
        <div className="bg-slate-900 border border-emerald-900/30 rounded-xl p-4">
          <p className="text-xs font-medium text-emerald-400 uppercase tracking-wider">Roadworthy</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">
            {buses.filter(b => b.readiness_status === 'ROADWORTHY').length}
          </p>
        </div>
        <div className="bg-slate-900 border border-amber-900/30 rounded-xl p-4">
          <p className="text-xs font-medium text-amber-400 uppercase tracking-wider">Monitoring Required</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">
            {buses.filter(b => b.readiness_status === 'MONITORING_REQUIRED').length}
          </p>
        </div>
        <div className="bg-slate-900 border border-red-900/30 rounded-xl p-4">
          <p className="text-xs font-medium text-red-400 uppercase tracking-wider">Safety Hold (Blocked)</p>
          <p className="text-2xl font-bold text-red-400 mt-1">
            {buses.filter(b => b.readiness_status === 'SAFETY_HOLD_CRITICAL').length}
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search bus ID or registration..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-9 pr-4 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={selectedDepot}
            onChange={(e) => setSelectedDepot(e.target.value)}
            className="bg-slate-950 border border-slate-700 text-slate-300 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Depots</option>
            {depots.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="bg-slate-950 border border-slate-700 text-slate-300 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="ROADWORTHY">Roadworthy</option>
            <option value="MONITORING_REQUIRED">Monitoring Required</option>
            <option value="SAFETY_HOLD_CRITICAL">Safety Hold</option>
          </select>
        </div>
      </div>

      {/* Buses Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/70 text-xs uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Bus ID</th>
                <th className="py-3 px-4">Registration</th>
                <th className="py-3 px-4">Model & Make</th>
                <th className="py-3 px-4">Current Depot</th>
                <th className="py-3 px-4">Odometer</th>
                <th className="py-3 px-4">Readiness Status</th>
                <th className="py-3 px-4">Safety Hold Reason</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-slate-500">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
                    Loading fleet buses...
                  </td>
                </tr>
              ) : filteredBuses.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-slate-500">
                    No buses found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredBuses.map((bus) => (
                  <tr 
                    key={bus.id} 
                    className={`hover:bg-slate-800/40 transition cursor-pointer ${bus.id === 'BUS_0042' ? 'bg-indigo-950/20' : ''}`}
                    onClick={() => openBusDetails(bus)}
                  >
                    <td className="py-3.5 px-4 font-bold text-white flex items-center gap-2">
                      <Bus className="w-4 h-4 text-slate-400" />
                      {bus.id}
                      {bus.id === 'BUS_0042' && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-500/30 text-indigo-300 border border-indigo-400/30">
                          DEMO
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                      {bus.registration_no || 'TN-01-AN-4291'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300">
                      {bus.make} {bus.model} ({bus.year})
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 font-medium">
                      {depots.find(d => d.id === bus.depot_id)?.name || bus.depot_id}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-300">
                      {bus.odometer_km ? `${bus.odometer_km.toLocaleString()} km` : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      {getStatusBadge(bus.readiness_status)}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs truncate text-xs text-rose-400">
                      {bus.safety_hold_reason || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openBusDetails(bus);
                        }}
                        className="p-1.5 bg-slate-800 hover:bg-indigo-600/30 hover:text-indigo-400 text-slate-300 rounded-md transition"
                        title="View Bus Tyres"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bus Details & Tyre Diagram Modal */}
      {selectedBus && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-800 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Bus className="w-6 h-6 text-indigo-400" />
                    Bus Inspection Details: {selectedBus.id}
                  </h2>
                  {getStatusBadge(selectedBus.readiness_status)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Reg: {selectedBus.registration_no} • Depot: {depots.find(d => d.id === selectedBus.depot_id)?.name} • Odometer: {selectedBus.odometer_km?.toLocaleString()} km
                </p>
              </div>
              <button
                onClick={() => setSelectedBus(null)}
                className="text-slate-400 hover:text-white p-2 rounded-lg bg-slate-800"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6">
              {/* Safety Alert Banner if Blocked */}
              {selectedBus.readiness_status === 'SAFETY_HOLD_CRITICAL' && (
                <div className="p-4 bg-red-950/40 border border-red-500/50 rounded-xl flex items-start gap-3">
                  <XCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-red-400">Pre-Departure Safety Hold Active</h3>
                    <p className="text-xs text-red-200/90 mt-1">
                      {selectedBus.safety_hold_reason || 'Critical defect detected. Bus is strictly blocked from route dispatch.'}
                    </p>
                    <div className="mt-3 flex items-center gap-3">
                      <button
                        onClick={() => {
                          setSelectedBus(null);
                          if (onNavigate) onNavigate('replacements');
                        }}
                        className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
                      >
                        <Wrench className="w-3.5 h-3.5" /> Manage Replacement
                      </button>
                      <button
                        onClick={() => {
                          setSelectedBus(null);
                          if (onNavigate) onNavigate('journey');
                        }}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-1.5"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" /> Run Feasibility Test
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 6-Tyre Configuration Layout */}
              <div>
                <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-indigo-400" />
                  Wheel Assembly & Tyre Position Telemetry
                </h3>

                {detailLoading ? (
                  <div className="py-8 text-center text-slate-500">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
                    Fetching tyre health metrics...
                  </div>
                ) : busDetails?.tyres && busDetails.tyres.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {busDetails.tyres.map((tyre) => (
                      <div 
                        key={tyre.id}
                        className={`p-4 rounded-xl border ${
                          tyre.condition === 'DEFECTIVE' 
                            ? 'bg-red-950/20 border-red-500/40' 
                            : 'bg-slate-950/60 border-slate-800'
                        } flex flex-col justify-between`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-mono font-bold text-sm text-indigo-300">
                            Position: {tyre.position}
                          </span>
                          {getTyreConditionBadge(tyre.condition)}
                        </div>

                        <div className="space-y-1.5 text-xs text-slate-300">
                          <div className="flex justify-between">
                            <span className="text-slate-500">Serial No:</span>
                            <span className="font-mono font-medium text-white">{tyre.serial_number}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Size & Brand:</span>
                            <span>{tyre.size} • {tyre.brand}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Tread Depth:</span>
                            <span className="font-mono font-semibold text-emerald-400">
                              {tyre.tread_depth_mm ? `${tyre.tread_depth_mm} mm` : '—'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Burst Risk:</span>
                            <span className={`font-mono font-semibold ${
                              tyre.burst_risk_score > 0.4 ? 'text-red-400' : 'text-slate-300'
                            }`}>
                              {tyre.burst_risk_score ? `${(tyre.burst_risk_score * 100).toFixed(1)}%` : '—'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Estimated RUL:</span>
                            <span className="font-mono text-slate-300">
                              {tyre.remaining_life_km ? `${tyre.remaining_life_km.toLocaleString()} km` : '—'}
                            </span>
                          </div>
                        </div>

                        {tyre.condition === 'DEFECTIVE' && (
                          <div className="mt-3 pt-2 border-t border-red-500/20 text-[11px] text-red-300">
                            ⚠️ Marked defective during inspection. Immediate replacement required.
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 py-4">No tyre details found for this bus.</p>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-950/60 border-t border-slate-800 flex justify-end gap-3">
              <button
                onClick={() => setSelectedBus(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-lg"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setSelectedBus(null);
                  if (onNavigate) onNavigate('inspection');
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-lg flex items-center gap-2"
              >
                New Inspection
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
