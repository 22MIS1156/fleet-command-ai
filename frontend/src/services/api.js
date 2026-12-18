/**
 * Fleet Command AI - API Client Service
 * Connects React frontend seamlessly with FastAPI backend.
 */

import { getStaticDemoResponse } from './staticDemoFallback';

export function getApiBase() {
  const custom = typeof window !== 'undefined' ? localStorage.getItem('fleet_api_base') : null;
  if (custom) return custom.replace(/\/+$/, '');
  return (import.meta?.env?.VITE_API_BASE || '/api').replace(/\/+$/, '');
}

export function isStaticPreviewHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname || '';
  return host.endsWith('github.io') || localStorage.getItem('fleet_demo_mode') === '1';
}

async function request(endpoint, options = {}) {
  const API_BASE = getApiBase();
  const token = localStorage.getItem('fleet_token');
  const headers = {
    ...(options.headers || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Handle FormData vs JSON
  const fetchOptions = { ...options, headers };
  if (fetchOptions.body && !(fetchOptions.body instanceof FormData) && typeof fetchOptions.body !== 'string') {
    headers['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(fetchOptions.body);
  }

  // When deployed on GitHub Pages without a separate backend URL configured, use the static showcase dataset
  const hasCustomBackend = Boolean(localStorage.getItem('fleet_api_base') || import.meta?.env?.VITE_API_BASE);
  if (isStaticPreviewHost() && !hasCustomBackend) {
    window.dispatchEvent(new CustomEvent('fleet-static-preview', { detail: true }));
    return getStaticDemoResponse(endpoint, fetchOptions);
  }

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, fetchOptions);

    if (!response.ok) {
      let errorMsg = `HTTP Error ${response.status}`;
      try {
        const errData = await response.json();
        errorMsg = errData.detail || errorMsg;
      } catch (_) {}
      throw new Error(errorMsg);
    }

    return response.json();
  } catch (err) {
    if (isStaticPreviewHost()) {
      window.dispatchEvent(new CustomEvent('fleet-static-preview', { detail: true }));
      return getStaticDemoResponse(endpoint, fetchOptions);
    }
    throw err;
  }
}

export const api = {
  // Auth
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  getMe: () => request('/auth/me'),

  // Inspections
  uploadInspection: (formData) => request('/inspection/upload', { method: 'POST', body: formData }),
  cameraInspection: (formData) => request('/inspection/camera', { method: 'POST', body: formData }),
  videoInspection: (formData) => request('/inspection/video', { method: 'POST', body: formData }),
  processLiveFrame: (data) => request('/inspection/live-frame', { method: 'POST', body: data }),
  finishLiveInspection: (data) => request('/inspection/live-finish', { method: 'POST', body: data }),
  getInspectionHistory: (busId, classification) => {
    const params = new URLSearchParams();
    if (busId) params.append('bus_id', busId);
    if (classification) params.append('classification', classification);
    return request(`/inspection/history?${params.toString()}`);
  },
  getInspection: (id) => request(`/inspection/${id}`),

  // Machine Learning
  getModelStatus: () => request('/ml/model-status'),
  getEvaluation: () => request('/ml/evaluation'),
  getDatasetAudit: () => request('/ml/dataset-audit'),

  // Predictions
  predictHealth: (data) => request('/predict/tyre-health', { method: 'POST', body: data }),
  predictBurst: (data) => request('/predict/burst-risk', { method: 'POST', body: data }),
  predictRul: (data) => request('/predict/remaining-life', { method: 'POST', body: data }),
  predictAll: (data) => request('/predict/all', { method: 'POST', body: data }),

  // Routes & Feasibility
  geocode: (q) => request(`/routes/geocode?q=${encodeURIComponent(q)}`),
  calculateRoute: (source, destination) => request('/routes/calculate', { method: 'POST', body: { source, destination } }),
  assessJourney: (data) => request('/routes/journey/assess', { method: 'POST', body: data }),
  calculateMultiTripDistance: (data) => request('/routes/multi-trip/calculate', { method: 'POST', body: data }),
  recommendMultiTripTyres: (data) => request('/routes/multi-trip/recommend', { method: 'POST', body: data }),
  planFestivalFleet: (data) => request('/routes/festival/plan', { method: 'POST', body: data }),
  getDepotAvailableStock: (depotId) => request(`/routes/depot-stock/${depotId}`),

  // Depots
  getDepots: (activeOnly = false) => request(`/depots?active_only=${activeOnly}`),
  createDepot: (data) => request('/depots', { method: 'POST', body: data }),
  getDepot: (id) => request(`/depots/${id}`),
  getDepotsNearRoute: (currentDepotId, tyreSize) =>
    request(`/depots/near-route?current_depot_id=${currentDepotId}&tyre_size=${encodeURIComponent(tyreSize)}`),

  // Inventory
  getDepotInventory: (depotId) => request(`/inventory/depots/${depotId}`),
  getInventoryOverview: () => request('/inventory/availability'),
  addInventory: (data) => request('/inventory', { method: 'POST', body: data }),
  updateInventory: (id, data) => request(`/inventory/${id}`, { method: 'PUT', body: data }),

  // Replacement Requests
  createReplacementRequest: (data) => request('/replacements/request', { method: 'POST', body: data }),
  getReplacementRequests: (status, priority, busId) => {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (priority) params.append('priority', priority);
    if (busId) params.append('bus_id', busId);
    return request(`/replacements?${params.toString()}`);
  },
  getReplacementRequest: (id) => request(`/replacements/${id}`),
  approveReplacement: (id, approvedBy, supplyingDepotId) =>
    request(`/replacements/${id}/approve`, { method: 'POST', body: { approved_by: approvedBy, supplying_depot_id: supplyingDepotId } }),
  rejectReplacement: (id, rejectedBy, rejectionReason) =>
    request(`/replacements/${id}/reject`, { method: 'POST', body: { rejected_by: rejectedBy, rejection_reason: rejectionReason } }),
  installReplacement: (id, data) => request(`/replacements/${id}/install`, { method: 'POST', body: data }),

  // Transfers
  getTransfers: (status) => request(`/transfers${status ? `?status=${status}` : ''}`),
  dispatchTransfer: (id) => request(`/transfers/${id}/dispatch`, { method: 'POST' }),
  receiveTransfer: (id) => request(`/transfers/${id}/receive`, { method: 'POST' }),

  // Buses & Tyres
  getBuses: (depotId, readinessStatus) => {
    const params = new URLSearchParams();
    if (depotId) params.append('depot_id', depotId);
    if (readinessStatus) params.append('readiness_status', readinessStatus);
    return request(`/buses?${params.toString()}`);
  },
  getBusDetails: (id) => request(`/buses/${id}`),
  getTyres: (busId, condition, position) => {
    const params = new URLSearchParams();
    if (busId) params.append('bus_id', busId);
    if (condition) params.append('condition', condition);
    if (position) params.append('position', position);
    return request(`/tyres?${params.toString()}`);
  },
  getTyre: (id) => request(`/tyres/${id}`),

  // Notifications
  getNotifications: (unreadOnly = false) => request(`/notifications?unread_only=${unreadOnly}`),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'PUT' }),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'PUT' }),

  // Google Gemini AI Assistant & Explanations
  getAIStatus: () => request('/ai/status'),
  explainInspection: (data) => request('/ai/explain-inspection', { method: 'POST', body: data }),
  sendAIChat: (data) => request('/ai/chat', { method: 'POST', body: data }),
  getAIConversations: (busId) => request(`/ai/conversations${busId ? `?bus_id=${busId}` : ''}`),
  getAIConversation: (id) => request(`/ai/conversations/${id}`),

  // Alignment & Wear Analysis
  analyzeAlignment: (data) => request('/inspection/alignment-analysis', { method: 'POST', body: data }),
  getAlignmentHistory: (busId) => request(`/inspection/alignment-history/${busId}`),

  // Road Hazards & Incidents
  getRoadHazards: () => request('/routes/hazards'),
  calculateRouteWithHazards: (source, destination) => request('/routes/calculate-with-hazards', { method: 'POST', body: { source, destination } }),
  reportIncident: (data) => request('/routes/incidents/report', { method: 'POST', body: data }),

  // Historical Analytics
  getHistoricalRiskAnalytics: () => request('/analytics/historical-risk'),

  // Vehicle Behaviour, Meta-Pattern & Automated Depot Coordination
  autoEvaluateMaintenance: (data) => request('/maintenance/auto-evaluate', { method: 'POST', body: data }),
  getNearbyCompatibleDepots: (tyreSize, busId, currentDepotId, tyreType, wheelPosition) => {
    const params = new URLSearchParams();
    if (tyreSize) params.append('tyre_size', tyreSize);
    if (busId) params.append('bus_id', busId);
    if (currentDepotId) params.append('current_depot_id', currentDepotId);
    if (tyreType) params.append('tyre_type', tyreType);
    if (wheelPosition) params.append('wheel_position', wheelPosition);
    return request(`/depots/nearby-compatible?${params.toString()}`);
  },
  autoCreateDepotRequest: (data) => request('/depot-requests/auto-create', { method: 'POST', body: data }),
  getVehicleBehaviourPatterns: (busId) => request(`/vehicles/${busId}/behaviour-patterns`),
  getVehicleDailyAnalytics: (busId, days = 30) => request(`/vehicles/${busId}/daily-analytics?days=${days}`),
  analyzeMetaPattern: (busId) => request('/meta-pattern/analyze', { method: 'POST', body: { bus_id: busId } }),
  getFleetMetaPatternSummary: () => request('/meta-pattern/fleet-summary'),
  getMaintenanceForecasts: (busId) => request(`/maintenance/forecasts${busId ? `?bus_id=${busId}` : ''}`)
};
