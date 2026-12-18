import React from 'react';
import { Bell, ShieldCheck, MapPin, RefreshCw, UserCheck, AlertTriangle } from 'lucide-react';

export default function Navbar({
  selectedDepot,
  setSelectedDepot,
  depots = [],
  unreadCount = 0,
  onRefresh,
  activePageTitle = "Fleet Command",
  setActivePage
}) {
  return (
    <header className="h-16 bg-[#0a0f1d]/90 backdrop-blur-md border-b border-slate-800/80 sticky top-0 z-20 flex items-center justify-between px-6 ml-64">
      {/* Page Title & Breadcrumb */}
      <div className="flex items-center gap-3">
        <h2 className="text-base font-bold text-white tracking-tight">{activePageTitle}</h2>
        <span className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded border border-slate-700/60 font-mono">
          State Transport Hub
        </span>
      </div>

      {/* Action Center: Depot Filter, Status, Notifications, User */}
      <div className="flex items-center gap-4">
        {/* Depot Filter Selector */}
        <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-300">
          <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span className="text-slate-500 font-medium">Depot:</span>
          <select
            value={selectedDepot || "ALL"}
            onChange={(e) => setSelectedDepot(e.target.value === "ALL" ? "" : e.target.value)}
            className="bg-transparent text-white focus:outline-none cursor-pointer font-medium"
          >
            <option value="ALL" className="bg-slate-900 text-white">All State Depots</option>
            {depots.map((d) => (
              <option key={d.id} value={d.id} className="bg-slate-900 text-white">
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {/* Global Safety Hold Counter indicator */}
        <button
          onClick={() => setActivePage("journey_feasibility")}
          className="flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 px-2.5 py-1 rounded-lg text-xs font-semibold transition"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-red-400 animate-pulse" />
          <span>Pre-Departure Gate Active</span>
        </button>

        {/* Refresh Data button */}
        {onRefresh && (
          <button
            onClick={onRefresh}
            title="Refresh Live Data"
            className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-700/50 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Notifications Icon with count */}
        <button
          onClick={() => setActivePage("notifications")}
          className="relative p-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-700/50 transition"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-500 text-slate-950 font-bold text-[9px] rounded-full flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>

        {/* Active User Pill */}
        <div className="flex items-center gap-2 pl-3 border-l border-slate-800">
          <div className="w-7 h-7 rounded-full bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 font-bold text-xs">
            OM
          </div>
          <div className="text-left hidden md:block">
            <p className="text-xs font-medium text-white leading-none">Operations Director</p>
            <p className="text-[10px] text-slate-400 font-mono mt-0.5">Admin Role</p>
          </div>
        </div>
      </div>
    </header>
  );
}
