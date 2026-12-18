import React from 'react';
import {
  LayoutDashboard, Eye, Upload, Camera, Video, Activity, HeartPulse,
  Clock, Bus, Disc, Navigation, ShieldAlert, Building2, Package,
  ArrowLeftRight, Truck, History, Bell, Users, Settings, ChevronRight,
  Sparkles, Compass, BarChart2
} from 'lucide-react';

export default function Sidebar({ activePage, setActivePage, unreadAlerts = 0, onOpenAssistant }) {
  const navSections = [
    {
      title: "OVERVIEW",
      items: [
        { id: "dashboard", label: "Fleet Command", icon: LayoutDashboard },
        { id: "ai_assistant", label: "Gemini AI Assistant", icon: Sparkles, badge: "GEMINI" }
      ]
    },
    {
      title: "TYRE COMPUTER VISION",
      items: [
        { id: "inspection_upload", label: "Image & Calibrated Gauge", icon: Upload },
        { id: "inspection_camera", label: "Live Camera Inspection", icon: Camera },
        { id: "inspection_video", label: "Video Frame Inspection", icon: Video },
        { id: "model_performance", label: "AI Model Performance", icon: Activity }
      ]
    },
    {
      title: "PREDICTIVE MAINTENANCE",
      items: [
        { id: "vehicle_intelligence", label: "Vehicle Intelligence & Meta-Pattern", icon: Activity, badge: "AI INTEL" },
        { id: "tyre_health", label: "Tyre Health & Burst Risk", icon: HeartPulse },
        { id: "rul_explorer", label: "Remaining Useful Life (RUL)", icon: Clock },
        { id: "alignment_analysis", label: "Alignment & Wear Analysis", icon: Compass }
      ]
    },
    {
      title: "FLEET & ASSETS",
      items: [
        { id: "bus_management", label: "Bus Fleet Management", icon: Bus },
        { id: "tyre_management", label: "Tyre Assets & Wear", icon: Disc }
      ]
    },
    {
      title: "ROUTES & SAFETY GATES",
      items: [
        { id: "route_planning", label: "Route & Hazard Map", icon: Navigation },
        { id: "journey_feasibility", label: "Pre-Departure Safety Gate", icon: ShieldAlert, badge: "SAFETY HOLD" }
      ]
    },
    {
      title: "MULTI-DEPOT OPERATIONS",
      items: [
        { id: "depot_management", label: "Depots Hub & Discovery", icon: Building2 },
        { id: "depot_inventory", label: "Depot Live Inventory", icon: Package },
        { id: "replacement_requests", label: "Replacement Requests", icon: ArrowLeftRight },
        { id: "transfer_tracking", label: "Transfer & Installation", icon: Truck }
      ]
    },
    {
      title: "MANAGEMENT & AUDIT",
      items: [
        { id: "historical_risk", label: "Historical Risk Analytics", icon: BarChart2 },
        { id: "maintenance_history", label: "Maintenance History", icon: History },
        { id: "notifications", label: "Alerts & Notifications", icon: Bell, count: unreadAlerts },
        { id: "user_management", label: "Roles & Access Control", icon: Users },
        { id: "system_settings", label: "System Configuration", icon: Settings }
      ]
    }
  ];

  return (
    <aside className="w-64 bg-[#0a0f1d] border-r border-slate-800 flex flex-col h-screen fixed left-0 top-0 select-none z-30">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-5 border-b border-slate-800/80 bg-[#0d1427]">
        <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center mr-3 shadow-lg shadow-blue-500/25">
          <Disc className="w-5 h-5 text-white animate-spin-slow" />
        </div>
        <div>
          <h1 className="font-bold text-sm tracking-wide text-white uppercase flex items-center gap-1.5">
            Fleet Command <span className="text-xs bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/30 font-mono">AI</span>
          </h1>
          <p className="text-[10px] text-slate-400 font-medium">Predictive Safety Engine</p>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navSections.map((sec, idx) => (
          <div key={idx}>
            <div className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              {sec.title}
            </div>
            <div className="space-y-0.5">
              {sec.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActivePage(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150 ${
                      isActive
                        ? "bg-blue-600 text-white shadow-md shadow-blue-600/20 font-semibold"
                        : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-slate-400"}`} />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="text-[9px] bg-red-500/20 text-red-400 border border-red-500/30 px-1.5 py-0.2 rounded font-mono font-bold shrink-0">
                        {item.badge}
                      </span>
                    )}
                    {item.count > 0 && (
                      <span className="text-[10px] bg-amber-500 text-slate-950 px-1.5 py-0.2 rounded-full font-bold shrink-0">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Footer System Status */}
      <div className="p-3 border-t border-slate-800/80 bg-[#0d1427]/60 text-xs">
        <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            Vision & ML Engine
          </span>
          <span className="font-mono text-emerald-400 font-semibold">ONLINE</span>
        </div>
        <p className="text-[10px] text-slate-500 truncate">ResNet-18 + XGBoost + LightGBM</p>
      </div>
    </aside>
  );
}
