import React, { useState, useEffect } from 'react';
import { 
  BarChart2, TrendingUp, AlertTriangle, Disc, 
  Building2, ShieldCheck, RefreshCw, Layers, CheckCircle2
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';
import { api } from '../services/api';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

export default function HistoricalRiskPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const data = await api.getHistoricalRiskAnalytics();
      setAnalytics(data);
    } catch (err) {
      console.warn(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <BarChart2 className="w-7 h-7 text-indigo-400" />
            Historical Tyre & Road Risk Analytics
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Empirical multi-brand tribology, axle position degradation, failure root causes, and depot maintenance performance.
          </p>
        </div>
        <button
          onClick={fetchAnalytics}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm font-medium border border-slate-700 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Fleet Analytics
        </button>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Total Recorded Inspections</p>
          <p className="text-2xl font-bold text-white mt-1">{analytics?.metadata?.total_inspections_recorded || '50+'}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-indigo-400 uppercase tracking-wider">Replacements Completed</p>
          <p className="text-2xl font-bold text-indigo-400 mt-1">{analytics?.metadata?.total_replacements_logged || '12'}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-emerald-400 uppercase tracking-wider">Alignment Audits Logged</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{analytics?.metadata?.total_alignment_audits || '18'}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-amber-400 uppercase tracking-wider">Road Incidents Managed</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{analytics?.metadata?.total_road_incidents || '0'}</p>
        </div>
      </div>

      {/* Grid: Brand Wear Comparison + Root Cause Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Brand Wear Rates (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Disc className="w-4 h-4 text-indigo-400" />
              Wear Rate by Tyre Manufacturer (mm / 1,000 km)
            </h2>
            <span className="text-xs text-slate-500">Lower is Better</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.brand_performance || []} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="brand" stroke="#64748b" tick={{ fontSize: 11 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                  formatter={(val) => [`${val} mm/1,000km`, 'Wear Rate']}
                />
                <Bar dataKey="avg_wear_rate_mm_1000km" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Primary Root Cause Pie/Bar (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            Tyre Failure Root Cause Distribution
          </h2>

          <div className="space-y-3">
            {(analytics?.root_cause_breakdown || []).map((c, idx) => (
              <div key={idx} className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-white">{c.cause}</span>
                  <span className="text-indigo-400 font-mono">{c.percentage}%</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${c.percentage}%` }} />
                </div>
                <p className="text-[10px] text-slate-400">{c.action}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Depot Turnaround & Route Risk Trends */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Building2 className="w-4 h-4 text-emerald-400" />
          Depot Maintenance Turnaround & Stock Fulfillment
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {(analytics?.depot_performance || []).map((d, idx) => (
            <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
              <span className="text-xs font-bold text-white block truncate">{d.depot_name}</span>
              <div className="text-[11px] text-slate-400 space-y-1">
                <div className="flex justify-between">
                  <span>Avg Replace:</span>
                  <strong className="text-indigo-300 font-mono">{d.avg_replacement_hours} hrs</strong>
                </div>
                <div className="flex justify-between">
                  <span>Inter-Depot:</span>
                  <strong className="text-slate-200">{d.inter_depot_transfers} transfers</strong>
                </div>
                <div className="flex justify-between">
                  <span>Fulfillment:</span>
                  <strong className="text-emerald-400">{d.stock_fulfillment_rate}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
