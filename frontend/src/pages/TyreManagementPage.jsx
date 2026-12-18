import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { 
  Disc, Search, Filter, AlertTriangle, ShieldCheck, 
  XCircle, RefreshCw, Eye, Gauge, TrendingDown, ArrowRight
} from 'lucide-react';

export default function TyreManagementPage({ onNavigate }) {
  const [tyres, setTyres] = useState([]);
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCondition, setSelectedCondition] = useState('');
  const [selectedPosition, setSelectedPosition] = useState('');
  
  // Selected tyre modal
  const [selectedTyre, setSelectedTyre] = useState(null);

  useEffect(() => {
    fetchTyres();
  }, [selectedCondition, selectedPosition]);

  const fetchTyres = async () => {
    setLoading(true);
    setError(null);
    try {
      const [tyreList, busList] = await Promise.all([
        api.getTyres(undefined, selectedCondition || undefined, selectedPosition || undefined),
        api.getBuses()
      ]);
      setTyres(tyreList);
      setBuses(busList);
    } catch (err) {
      setError(err.message || 'Failed to fetch tyres');
    } finally {
      setLoading(false);
    }
  };

  const filteredTyres = tyres.filter(t => {
    const matchSearch = t.serial_number?.toLowerCase().includes(search.toLowerCase()) ||
                        t.bus_id?.toLowerCase().includes(search.toLowerCase()) ||
                        t.brand?.toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  const getConditionBadge = (condition) => {
    switch (condition) {
      case 'GOOD':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <ShieldCheck className="w-3 h-3" /> GOOD
          </span>
        );
      case 'DEFECTIVE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/30">
            <XCircle className="w-3 h-3" /> DEFECTIVE
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <AlertTriangle className="w-3 h-3" /> {condition}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <Disc className="w-7 h-7 text-indigo-400" />
            Tyre Inventory & Fleet Telemetry
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Serial tracking, tread wear diagnostics, burst vulnerability, and live axle placement.
          </p>
        </div>
        <button
          onClick={fetchTyres}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm font-medium border border-slate-700 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Tyres
        </button>
      </div>

      {/* KPI Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Total Fitted Tyres</p>
          <p className="text-2xl font-bold text-white mt-1">{tyres.length}</p>
        </div>
        <div className="bg-slate-900 border border-emerald-900/30 rounded-xl p-4">
          <p className="text-xs font-medium text-emerald-400 uppercase tracking-wider">Good Condition</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">
            {tyres.filter(t => t.condition === 'GOOD').length}
          </p>
        </div>
        <div className="bg-slate-900 border border-amber-900/30 rounded-xl p-4">
          <p className="text-xs font-medium text-amber-400 uppercase tracking-wider">Critical Wear (&lt;3mm)</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">
            {tyres.filter(t => t.tread_depth_mm && t.tread_depth_mm < 3.0).length}
          </p>
        </div>
        <div className="bg-slate-900 border border-red-900/30 rounded-xl p-4">
          <p className="text-xs font-medium text-red-400 uppercase tracking-wider">Defective Tyres</p>
          <p className="text-2xl font-bold text-red-400 mt-1">
            {tyres.filter(t => t.condition === 'DEFECTIVE').length}
          </p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search by serial number, bus ID, or brand..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-9 pr-4 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={selectedPosition}
            onChange={(e) => setSelectedPosition(e.target.value)}
            className="bg-slate-950 border border-slate-700 text-slate-300 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Wheel Positions</option>
            <option value="FL">FL (Front Left)</option>
            <option value="FR">FR (Front Right)</option>
            <option value="RLI">RLI (Rear Left Inner)</option>
            <option value="RLO">RLO (Rear Left Outer)</option>
            <option value="RRI">RRI (Rear Right Inner)</option>
            <option value="RRO">RRO (Rear Right Outer)</option>
            <option value="RR">RR (Rear Right)</option>
            <option value="RL">RL (Rear Left)</option>
          </select>

          <select
            value={selectedCondition}
            onChange={(e) => setSelectedCondition(e.target.value)}
            className="bg-slate-950 border border-slate-700 text-slate-300 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Conditions</option>
            <option value="GOOD">Good</option>
            <option value="DEFECTIVE">Defective</option>
            <option value="MONITOR">Monitoring</option>
          </select>
        </div>
      </div>

      {/* Tyres Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/70 text-xs uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Serial Number</th>
                <th className="py-3 px-4">Bus ID</th>
                <th className="py-3 px-4">Wheel Position</th>
                <th className="py-3 px-4">Size & Brand</th>
                <th className="py-3 px-4">Tread Depth</th>
                <th className="py-3 px-4">Burst Risk</th>
                <th className="py-3 px-4">Remaining Life</th>
                <th className="py-3 px-4">Condition</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {loading ? (
                <tr>
                  <td colSpan="9" className="py-8 text-center text-slate-500">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
                    Loading tyre records...
                  </td>
                </tr>
              ) : filteredTyres.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-8 text-center text-slate-500">
                    No tyres found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredTyres.map((tyre) => (
                  <tr 
                    key={tyre.id}
                    className={`hover:bg-slate-800/40 transition cursor-pointer ${tyre.condition === 'DEFECTIVE' ? 'bg-red-950/15' : ''}`}
                    onClick={() => setSelectedTyre(tyre)}
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-white flex items-center gap-2">
                      <Disc className="w-4 h-4 text-indigo-400" />
                      {tyre.serial_number}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-300">
                      {tyre.bus_id || '—'}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-indigo-300">
                      {tyre.position}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-300">
                      {tyre.size} • <span className="font-medium text-white">{tyre.brand}</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      <span className={`font-semibold ${
                        tyre.tread_depth_mm < 3.0 ? 'text-red-400' :
                        tyre.tread_depth_mm < 5.0 ? 'text-amber-400' : 'text-emerald-400'
                      }`}>
                        {tyre.tread_depth_mm ? `${tyre.tread_depth_mm} mm` : '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      {tyre.burst_risk_score !== null && tyre.burst_risk_score !== undefined ? (
                        <span className={`font-semibold ${
                          tyre.burst_risk_score > 0.4 ? 'text-red-400' : 'text-slate-400'
                        }`}>
                          {(tyre.burst_risk_score * 100).toFixed(1)}%
                        </span>
                      ) : '—'}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                      {tyre.remaining_life_km ? `${tyre.remaining_life_km.toLocaleString()} km` : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      {getConditionBadge(tyre.condition)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTyre(tyre);
                        }}
                        className="p-1.5 bg-slate-800 hover:bg-indigo-600/30 hover:text-indigo-400 text-slate-300 rounded-md transition"
                        title="View Tyre Details"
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

      {/* Tyre Detail Modal */}
      {selectedTyre && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Disc className="w-6 h-6 text-indigo-400" />
                  Tyre Telemetry: {selectedTyre.serial_number}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Bus: {selectedTyre.bus_id} • Position: {selectedTyre.position}
                </p>
              </div>
              <button
                onClick={() => setSelectedTyre(null)}
                className="text-slate-400 hover:text-white p-2 rounded-lg bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-500">Brand & Model</p>
                  <p className="text-sm font-semibold text-white mt-1">{selectedTyre.brand} {selectedTyre.model}</p>
                </div>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-500">Tyre Size</p>
                  <p className="text-sm font-mono font-semibold text-white mt-1">{selectedTyre.size}</p>
                </div>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-500">Tread Depth</p>
                  <p className="text-lg font-mono font-bold text-emerald-400 mt-1">
                    {selectedTyre.tread_depth_mm ? `${selectedTyre.tread_depth_mm} mm` : 'Not Measured'}
                  </p>
                </div>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-500">Burst Risk Score</p>
                  <p className={`text-lg font-mono font-bold mt-1 ${
                    selectedTyre.burst_risk_score > 0.4 ? 'text-red-400' : 'text-slate-300'
                  }`}>
                    {selectedTyre.burst_risk_score ? `${(selectedTyre.burst_risk_score * 100).toFixed(1)}%` : 'Low Risk'}
                  </p>
                </div>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-500">Remaining Life</p>
                  <p className="text-sm font-mono font-semibold text-white mt-1">
                    {selectedTyre.remaining_life_km ? `${selectedTyre.remaining_life_km.toLocaleString()} km` : '—'}
                  </p>
                </div>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-500">Installation Date</p>
                  <p className="text-sm text-white mt-1">{selectedTyre.installed_at ? new Date(selectedTyre.installed_at).toLocaleDateString() : 'N/A'}</p>
                </div>
              </div>

              {selectedTyre.condition === 'DEFECTIVE' && (
                <div className="p-3 bg-red-950/40 border border-red-500/50 rounded-xl text-xs text-red-200">
                  ⚠️ <strong>Defective Status:</strong> This tyre has failed visual or gauge inspection. Requires immediate inter-depot replacement allocation.
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                onClick={() => setSelectedTyre(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-lg"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setSelectedTyre(null);
                  if (onNavigate) onNavigate('inspection');
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-lg flex items-center gap-2"
              >
                Inspect This Tyre
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
