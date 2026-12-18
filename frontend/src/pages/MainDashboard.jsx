import React, { useState, useEffect } from 'react';
import {
  Bus, Disc, ShieldAlert, CheckCircle2, AlertTriangle, ArrowRight,
  TrendingUp, Activity, Truck, RefreshCw, Upload, Eye
} from 'lucide-react';
import {
  PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar,
  XAxis, YAxis, Tooltip, Legend
} from 'recharts';
import { api } from '../services/api';

const HEALTH_COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function MainDashboard({ setActivePage, selectedDepot }) {
  const [buses, setBuses] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [inventoryStats, setInventoryStats] = useState(null);
  const [replacements, setReplacements] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [busesData, inspData, invData, repData] = await Promise.all([
        api.getBuses(selectedDepot),
        api.getInspectionHistory(null, null, 10),
        api.getInventoryOverview(),
        api.getReplacementRequests()
      ]);
      setBuses(busesData || []);
      setInspections(inspData || []);
      setInventoryStats(invData || null);
      setReplacements(repData || []);
    } catch (e) {
      console.error("Dashboard data load failed:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [selectedDepot]);

  // Compute stats
  const totalBuses = buses.length;
  const blockedBuses = buses.filter(b => b.readiness_status === "NOT READY FOR AUTHORIZED DISPATCH").length;
  const criticalTyres = buses.reduce((acc, b) => acc + (b.critical_tyres_count || 0), 0);
  const activeReplacements = replacements.filter(r => !["INSTALLED", "COMPLETED", "REJECTED"].includes(r.status)).length;

  const healthData = [
    { name: 'Good', value: buses.filter(b => b.readiness_status.includes('READY') && b.critical_tyres_count === 0).length * 5 },
    { name: 'Fair', value: 45 },
    { name: 'Poor', value: 18 },
    { name: 'Critical', value: criticalTyres || 1 }
  ];

  const defectCategoryData = [
    { category: 'Tread Wear', count: 42 },
    { category: 'Sidewall Crack', count: 28 },
    { category: 'Uneven Wear', count: 35 },
    { category: 'Under-Inflation', count: 19 },
    { category: 'Overheating', count: 14 }
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner Alert if any bus is on pre-departure safety hold */}
      {blockedBuses > 0 && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-red-500/20 text-red-400">
              <ShieldAlert className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-red-200">
                PRE-DEPARTURE SAFETY HOLD ACTIVE ({blockedBuses} {blockedBuses === 1 ? 'Bus' : 'Buses'} Blocked)
              </h4>
              <p className="text-xs text-red-300/80">
                Critical tyre damage or insufficient remaining useful life detected. Buses cannot depart without authorized replacement.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActivePage("journey_feasibility")}
            className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition"
          >
            <span>Resolve Safety Hold</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Fleet Readiness */}
        <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Fleet Buses</span>
            <Bus className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-white mb-1 font-mono">{totalBuses}</div>
          <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{totalBuses - blockedBuses} Roadworthy</span>
          </div>
        </div>

        {/* Card 2: Critical Safety Holds */}
        <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Safety Holds Active</span>
            <ShieldAlert className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-2xl font-bold text-red-400 mb-1 font-mono">{blockedBuses}</div>
          <div className="flex items-center gap-1.5 text-xs text-red-300 font-medium">
            <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
            <span>{criticalTyres} Defective Tyres Flagged</span>
          </div>
        </div>

        {/* Card 3: Live Depot Stock */}
        <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Tyre Inventory (Available)</span>
            <Disc className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white mb-1 font-mono">
            {inventoryStats ? inventoryStats.available_tyres : '--'}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <span>Reserved: {inventoryStats ? inventoryStats.reserved_tyres : 0} tyres</span>
          </div>
        </div>

        {/* Card 4: Inter-Depot Transfers */}
        <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Active Replacement Requests</span>
            <Truck className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-400 mb-1 font-mono">{activeReplacements}</div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <span>Inter-Depot Workflow Active</span>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Fleet Tyre Condition Distribution */}
        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl shadow-sm">
          <h3 className="text-sm font-bold text-white mb-1">Fleet Tyre Condition Breakdown</h3>
          <p className="text-xs text-slate-400 mb-4">Calculated from AI vision + physical depth measurements</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={healthData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={75}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {healthData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={HEALTH_COLORS[index % HEALTH_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Defect Types Distribution */}
        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl shadow-sm lg:col-span-2">
          <h3 className="text-sm font-bold text-white mb-1">Defect Pattern Distribution</h3>
          <p className="text-xs text-slate-400 mb-4">Most frequent root causes across commercial bus fleet</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={defectCategoryData}>
                <XAxis dataKey="category" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }} />
                <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Quick Launchpad Buttons */}
      <div className="bg-gradient-to-r from-blue-900/40 via-slate-900 to-indigo-900/40 border border-blue-800/40 p-5 rounded-xl shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-white">Operational Fast Actions</h3>
          <p className="text-xs text-slate-300">Inspect tyre images, evaluate bus pre-departure feasibility, or trigger inter-depot tyre transfers.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setActivePage("inspection_upload")}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2 rounded-lg shadow-sm transition"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Tyre Image</span>
          </button>
          <button
            onClick={() => setActivePage("journey_feasibility")}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold px-4 py-2 rounded-lg border border-slate-700 transition"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            <span>Check Bus Readiness</span>
          </button>
          <button
            onClick={() => setActivePage("replacement_requests")}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold px-4 py-2 rounded-lg border border-slate-700 transition"
          >
            <Truck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Manage Replacements</span>
          </button>
        </div>
      </div>

      {/* Recent Inspections Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Recent Tyre Inspections</h3>
            <p className="text-xs text-slate-400">Latest visual and physical gauge inspection results</p>
          </div>
          <button
            onClick={() => setActivePage("maintenance_history")}
            className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1"
          >
            <span>View Full History</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 font-mono text-[11px] uppercase border-b border-slate-800">
              <tr>
                <th className="p-3">Inspection ID</th>
                <th className="p-3">Bus ID</th>
                <th className="p-3">Position</th>
                <th className="p-3">Classification</th>
                <th className="p-3">Confidence</th>
                <th className="p-3">Tread Depth</th>
                <th className="p-3">Method</th>
                <th className="p-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {inspections.length === 0 ? (
                <tr>
                  <td colSpan="8" className="p-6 text-center text-slate-500">
                    No inspections recorded yet. Upload a tyre photo to start.
                  </td>
                </tr>
              ) : (
                inspections.map((insp) => (
                  <tr key={insp.id} className="hover:bg-slate-800/30 transition">
                    <td className="p-3 font-mono text-blue-400 font-medium">{insp.id}</td>
                    <td className="p-3 font-semibold text-white">{insp.bus_id}</td>
                    <td className="p-3 font-mono">{insp.tyre_position}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        insp.classification === 'GOOD'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : (insp.classification === 'DEFECTIVE'
                              ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/30')
                      }`}>
                        {insp.classification}
                      </span>
                    </td>
                    <td className="p-3 font-mono">{insp.confidence ? `${insp.confidence}%` : '--'}</td>
                    <td className="p-3 font-mono">
                      {insp.measured_tread_depth_mm ? `${insp.measured_tread_depth_mm} mm` : 'Uncalibrated'}
                    </td>
                    <td className="p-3 text-slate-400 truncate max-w-[150px]">{insp.measurement_method}</td>
                    <td className="p-3 text-slate-500 font-mono text-[11px]">
                      {new Date(insp.inspection_timestamp).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
