import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import AIAssistantDrawer from './components/AIAssistantDrawer';
import { api } from './services/api';
import { Sparkles, Bot } from 'lucide-react';

// Pages
import MainDashboard from './pages/MainDashboard';
import ImageInspectionPage from './pages/ImageInspectionPage';
import LiveCameraPage from './pages/LiveCameraPage';
import VideoInspectionPage from './pages/VideoInspectionPage';
import ModelPerformancePage from './pages/ModelPerformancePage';
import TyreHealthAnalyticsPage from './pages/TyreHealthAnalyticsPage';
import RemainingUsefulLifePage from './pages/RemainingUsefulLifePage';
import VehicleIntelligencePage from './pages/VehicleIntelligencePage';
import AlignmentAnalysisPage from './pages/AlignmentAnalysisPage';
import BusManagementPage from './pages/BusManagementPage';
import TyreManagementPage from './pages/TyreManagementPage';
import RoutePlanningPage from './pages/RoutePlanningPage';
import JourneyFeasibilityPage from './pages/JourneyFeasibilityPage';
import DepotManagementPage from './pages/DepotManagementPage';
import DepotInventoryPage from './pages/DepotInventoryPage';
import ReplacementRequestsPage from './pages/ReplacementRequestsPage';
import TransferTrackingPage from './pages/TransferTrackingPage';
import HistoricalRiskPage from './pages/HistoricalRiskPage';
import MaintenanceHistoryPage from './pages/MaintenanceHistoryPage';
import NotificationsPage from './pages/NotificationsPage';
import UserManagementPage from './pages/UserManagementPage';
import SystemSettingsPage from './pages/SystemSettingsPage';

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [selectedDepot, setSelectedDepot] = useState('');
  const [depots, setDepots] = useState([]);
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  // Gemini AI Assistant drawer state
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [assistantContext, setAssistantContext] = useState(null);
  const [isStaticPreview, setIsStaticPreview] = useState(false);

  const openAssistantWithContext = (context = null) => {
    if (context) setAssistantContext(context);
    setIsAssistantOpen(true);
  };

  useEffect(() => {
    const onStatic = () => setIsStaticPreview(true);
    window.addEventListener('fleet-static-preview', onStatic);
    fetchInitialContext();
    // Poll notifications every 30 seconds
    const interval = setInterval(refreshNotifications, 30000);
    return () => {
      clearInterval(interval);
      window.removeEventListener('fleet-static-preview', onStatic);
    };
  }, []);

  const fetchInitialContext = async () => {
    try {
      const [depotList, notifList] = await Promise.all([
        api.getDepots(),
        api.getNotifications(true) // unread only
      ]);
      setDepots(depotList || []);
      setUnreadAlerts((notifList || []).length);
    } catch (err) {
      console.warn('Initial context loading:', err.message);
    }
  };

  const refreshNotifications = async () => {
    try {
      const unread = await api.getNotifications(true);
      setUnreadAlerts((unread || []).length);
    } catch (_) {}
  };

  const getPageTitle = () => {
    switch (activePage) {
      case 'dashboard': return 'Fleet Operations Command Center';
      case 'ai_assistant': return 'Google Gemini AI Tyre Assistant';
      case 'inspection_upload': return 'Image & Calibrated Tread Gauge Inspection';
      case 'inspection_camera': return 'Live Optical Camera Inspection';
      case 'inspection_video': return 'Video Frame Stream Inspection';
      case 'model_performance': return 'Computer Vision & Tabular Model Metrics';
      case 'tyre_health': return 'Tyre Health & Burst Risk Simulator';
      case 'vehicle_intelligence': return 'Vehicle Intelligence & Meta-Pattern Analytics';
      case 'rul_explorer': return 'Remaining Useful Life (RUL) Forecasting';
      case 'alignment_analysis': return 'AI Wheel Alignment & Uneven Wear Diagnostics';
      case 'bus_management': return 'Bus Fleet Readiness & Wheel Layout';
      case 'tyre_management': return 'Tyre Asset Inventory & Telemetry';
      case 'route_planning': return 'Route Planning, Road Hazards & Incident Redirection';
      case 'journey_feasibility': return 'Pre-Departure Journey Feasibility Gate';
      case 'depot_management': return 'Depot Master & Alternative Discovery';
      case 'depot_inventory': return 'Depot Tyre Inventory Tracking';
      case 'replacement_requests': return 'Inter-Depot Tyre Replacement Requisitions';
      case 'transfer_tracking': return 'Transfer Transit & Physical Installation';
      case 'historical_risk': return 'Historical Fleet Risk & Multi-Brand Tribology';
      case 'maintenance_history': return 'Inspection & Replacement Audit Logs';
      case 'notifications': return 'Safety Alerts & Notification Center';
      case 'user_management': return 'Role-Based Access Control (RBAC)';
      case 'system_settings': return 'System Settings & Model Microservices';
      default: return 'Fleet Command AI';
    }
  };

  const renderActivePage = () => {
    const commonProps = {
      setActivePage,
      onNavigate: setActivePage,
      selectedDepot,
      onOpenAssistant: openAssistantWithContext
    };

    switch (activePage) {
      case 'dashboard':
        return <MainDashboard {...commonProps} />;
      case 'inspection_upload':
        return <ImageInspectionPage {...commonProps} />;
      case 'inspection_camera':
        return <LiveCameraPage {...commonProps} />;
      case 'inspection_video':
        return <VideoInspectionPage {...commonProps} />;
      case 'model_performance':
        return <ModelPerformancePage {...commonProps} />;
      case 'tyre_health':
        return <TyreHealthAnalyticsPage {...commonProps} />;
      case 'vehicle_intelligence':
        return <VehicleIntelligencePage {...commonProps} />;
      case 'rul_explorer':
        return <RemainingUsefulLifePage {...commonProps} />;
      case 'alignment_analysis':
        return <AlignmentAnalysisPage {...commonProps} />;
      case 'bus_management':
        return <BusManagementPage {...commonProps} />;
      case 'tyre_management':
        return <TyreManagementPage {...commonProps} />;
      case 'route_planning':
        return <RoutePlanningPage {...commonProps} />;
      case 'journey_feasibility':
        return <JourneyFeasibilityPage {...commonProps} />;
      case 'depot_management':
        return <DepotManagementPage {...commonProps} />;
      case 'depot_inventory':
        return <DepotInventoryPage {...commonProps} />;
      case 'replacement_requests':
        return <ReplacementRequestsPage {...commonProps} />;
      case 'transfer_tracking':
        return <TransferTrackingPage {...commonProps} />;
      case 'historical_risk':
        return <HistoricalRiskPage {...commonProps} />;
      case 'maintenance_history':
        return <MaintenanceHistoryPage {...commonProps} />;
      case 'notifications':
        return <NotificationsPage {...commonProps} />;
      case 'user_management':
        return <UserManagementPage {...commonProps} />;
      case 'system_settings':
        return <SystemSettingsPage {...commonProps} />;
      case 'ai_assistant':
        return <AlignmentAnalysisPage {...commonProps} />;
      default:
        return <MainDashboard {...commonProps} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#070c18] text-slate-100 flex flex-col font-sans">
      {/* Fixed Left Navigation Sidebar */}
      <Sidebar
        activePage={activePage}
        setActivePage={(pageId) => {
          if (pageId === 'ai_assistant') {
            setIsAssistantOpen(true);
          } else {
            setActivePage(pageId);
          }
        }}
        unreadAlerts={unreadAlerts}
        onOpenAssistant={openAssistantWithContext}
      />

      {/* Main App Workspace */}
      <div className="flex-1 flex flex-col">
        {/* Sticky Top Header */}
        <Navbar
          activePageTitle={getPageTitle()}
          selectedDepot={selectedDepot}
          setSelectedDepot={setSelectedDepot}
          depots={depots}
          unreadCount={unreadAlerts}
          onRefresh={() => {
            fetchInitialContext();
          }}
          setActivePage={setActivePage}
        />

        {/* Page View Viewport */}
        <main className="ml-64 p-6 flex-1 max-w-[1700px] w-full mx-auto">
          {isStaticPreview && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>GitHub Pages Static Preview Mode:</strong> Displaying interactive demo fleet data because GitHub Pages hosts static frontend assets only. Connect a FastAPI backend URL or run <code className="bg-slate-900 px-1.5 py-0.5 rounded">uvicorn backend.app.main:app</code> locally on port 8000 for live PyTorch/XGBoost inference.
              </span>
              <button
                onClick={() => {
                  const url = prompt('Enter live FastAPI backend base URL (e.g. https://your-app.onrender.com/api) or leave blank for static preview:', localStorage.getItem('fleet_api_base') || '');
                  if (url !== null) {
                    if (url.trim()) localStorage.setItem('fleet_api_base', url.trim());
                    else localStorage.removeItem('fleet_api_base');
                    window.location.reload();
                  }
                }}
                className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-100 font-semibold shrink-0"
              >
                Connect Backend URL
              </button>
            </div>
          )}
          {renderActivePage()}
        </main>
      </div>

      {/* Floating Gemini AI Quick Consultation Button */}
      <button
        onClick={() => setIsAssistantOpen(true)}
        className="fixed bottom-6 right-6 z-40 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white px-4 py-3 rounded-full shadow-2xl flex items-center gap-2.5 font-semibold text-xs border border-white/20 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
      >
        <Sparkles className="w-4 h-4 text-white animate-pulse" />
        <span>Ask Gemini AI</span>
      </button>

      {/* Slide-Over AI Assistant Drawer */}
      <AIAssistantDrawer
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        initialContext={assistantContext}
      />
    </div>
  );
}
