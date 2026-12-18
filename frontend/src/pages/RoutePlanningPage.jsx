import React, { useState, useEffect } from 'react';
import { 
  Navigation, MapPin, Clock, Route, Thermometer, CloudRain, 
  AlertTriangle, ShieldAlert, ShieldCheck, Flame, Wrench, Eye, CheckCircle2,
  Layers, Package, Sparkles, Truck, Phone, Compass, Info
} from 'lucide-react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { api } from '../services/api';

// ----------------------------------------------------
// Custom Map Markers & Icons
// ----------------------------------------------------

const customIcon = (color = '#3b82f6', size = 14) => L.divIcon({
  html: `<div style="background-color: ${color}; width: ${size}px; height: ${size}px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 10px ${color}"></div>`,
  className: '',
  iconSize: [size, size],
  iconAnchor: [size / 2, size / 2]
});

const recommendedDepotIcon = L.divIcon({
  html: `
    <div style="position: relative; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center;">
      <div style="position: absolute; width: 34px; height: 34px; border-radius: 50%; background-color: rgba(16, 185, 129, 0.4); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
      <div style="width: 24px; height: 24px; border-radius: 50%; background-color: #10b981; border: 2.5px solid white; box-shadow: 0 0 14px #10b981; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 12px;">
        ★
      </div>
    </div>
  `,
  className: '',
  iconSize: [34, 34],
  iconAnchor: [17, 17]
});

const busLocationIcon = L.divIcon({
  html: `
    <div style="background: linear-gradient(135deg, #0284c7, #2563eb); width: 26px; height: 26px; border-radius: 50%; border: 2px solid #ffffff; box-shadow: 0 0 12px #38bdf8; display: flex; align-items: center; justify-content: center; font-size: 13px;">
      🚌
    </div>
  `,
  className: '',
  iconSize: [26, 26],
  iconAnchor: [13, 13]
});

// ----------------------------------------------------
// Map View Controller: Handles auto-resize & fitBounds
// ----------------------------------------------------

function MapViewController({ bounds, center, zoom }) {
  const map = useMap();

  useEffect(() => {
    // Invalidate size immediately and after short delay for container mounting
    map.invalidateSize();
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    if (bounds && bounds.isValid && bounds.isValid()) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
    } else if (center) {
      map.setView(center, zoom || 7);
    }

    return () => clearTimeout(timer);
  }, [bounds, center, zoom, map]);

  return null;
}

export default function RoutePlanningPage() {
  const [source, setSource] = useState("Chennai");
  const [destination, setDestination] = useState("Coimbatore");
  const [routeData, setRouteData] = useState(null);
  const [depots, setDepots] = useState([]);
  const [hazards, setHazards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Map tile style switcher
  // Options: "osm" (OpenStreetMap Standard), "light" (Google-like Clean Light), "voyager" (High Detail), "dark" (Tactical Dark)
  const [mapStyle, setMapStyle] = useState("osm");

  // Automated Depot Replacement Overlay State
  const [buses, setBuses] = useState([]);
  const [selectedBusId, setSelectedBusId] = useState("BUS_0042");
  const [selectedTyreId, setSelectedTyreId] = useState("T_BUS_0042_RR");
  const [replacementRecommendation, setReplacementRecommendation] = useState(null);
  const [evaluatingReplacement, setEvaluatingReplacement] = useState(false);
  const [replacementStatusMsg, setReplacementStatusMsg] = useState(null);

  // Incident Modal
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const [incidentBusId, setIncidentBusId] = useState("BUS_0042");
  const [incidentPos, setIncidentPos] = useState("RR");
  const [incidentLat, setIncidentLat] = useState(11.9567);
  const [incidentLng, setIncidentLng] = useState(78.0734);
  const [incidentType, setIncidentType] = useState("TYRE_PUNCTURE_OR_DAMAGE");
  const [incidentResult, setIncidentResult] = useState(null);
  const [submittingIncident, setSubmittingIncident] = useState(false);

  // Tile configurations with 100% free, zero-API-key OpenStreetMap and CartoDB endpoints
  const tileProviders = {
    osm: {
      name: "OpenStreetMap (Standard)",
      url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    },
    light: {
      name: "Clean Light (Google-style)",
      url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; CartoDB'
    },
    voyager: {
      name: "Voyager (High Detail Roads)",
      url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; CartoDB'
    },
    dark: {
      name: "Dark Tactical Mode",
      url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; CartoDB'
    }
  };

  const fetchRouteAndHazards = async () => {
    setLoading(true);
    setError(null);
    try {
      const [resRoute, resDepots, resHazards, resBuses] = await Promise.all([
        api.calculateRouteWithHazards(source, destination),
        api.getDepots(true),
        api.getRoadHazards(),
        api.getBuses()
      ]);
      setRouteData(resRoute);
      setDepots(resDepots || []);
      setHazards(resHazards || []);
      setBuses(resBuses || []);
    } catch (err) {
      setError(err.message || "Failed to calculate route.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRouteAndHazards();
  }, []);

  // Evaluate nearby replacement depot when selected bus changes
  const evaluateBusForReplacement = async (busId) => {
    setEvaluatingReplacement(true);
    setReplacementStatusMsg(null);
    try {
      const res = await api.autoEvaluateMaintenance({
        bus_id: busId,
        journey_source: source,
        journey_destination: destination,
        journey_distance_km: routeData?.distance_km || 500.0,
        auto_create_request: false
      });

      // Find first tyre requiring replacement
      const needed = res.results.find(r => r.trigger_evaluation.is_replacement_required);
      if (needed && needed.compatible_depots) {
        setReplacementRecommendation({
          bus_id: busId,
          tyre_id: needed.tyre_id,
          position: needed.position,
          size: needed.size,
          trigger: needed.trigger_evaluation,
          depotEval: needed.compatible_depots
        });
      } else {
        setReplacementRecommendation(null);
        setReplacementStatusMsg("All tyres on this bus are within safe operating limits.");
      }
    } catch (e) {
      console.warn("Depot evaluation error:", e);
    } finally {
      setEvaluatingReplacement(false);
    }
  };

  const handleCreateAutoReplacement = async () => {
    if (!replacementRecommendation) return;
    setEvaluatingReplacement(true);
    try {
      const res = await api.autoCreateDepotRequest({
        bus_id: replacementRecommendation.bus_id,
        tyre_id: replacementRecommendation.tyre_id,
        journey_source: source,
        journey_destination: destination,
        journey_distance_km: routeData?.distance_km || 500.0
      });
      setReplacementStatusMsg(`Replacement Requisition ${res.request_id} created! Recommended depot: ${res.recommended_depot?.depot_name || 'Assigned'}`);
    } catch (e) {
      alert(e.message);
    } finally {
      setEvaluatingReplacement(false);
    }
  };

  const handleReportIncident = async (e) => {
    e.preventDefault();
    setSubmittingIncident(true);
    try {
      const res = await api.reportIncident({
        bus_id: incidentBusId,
        tyre_id: `T_${incidentBusId}_${incidentPos}`,
        tyre_position: incidentPos,
        latitude: parseFloat(incidentLat),
        longitude: parseFloat(incidentLng),
        incident_type: incidentType,
        description: `Emergency breakdown near ${incidentLat.toFixed(4)}, ${incidentLng.toFixed(4)}`
      });
      setIncidentResult(res);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingIncident(false);
    }
  };

  // Compute bounding box for map
  const bounds = React.useMemo(() => {
    const latlngs = [];
    if (routeData?.polyline && routeData.polyline.length > 0) {
      routeData.polyline.forEach(pt => latlngs.push(pt));
    }
    if (routeData?.source) latlngs.push([routeData.source.latitude, routeData.source.longitude]);
    if (routeData?.destination) latlngs.push([routeData.destination.latitude, routeData.destination.longitude]);
    if (replacementRecommendation?.depotEval?.top_recommended_depot) {
      const topD = replacementRecommendation.depotEval.top_recommended_depot;
      latlngs.push([topD.latitude, topD.longitude]);
    }
    return latlngs.length > 0 ? L.latLngBounds(latlngs) : null;
  }, [routeData, replacementRecommendation]);

  const center = routeData?.polyline?.[0] || [12.0, 78.5];
  const hazardAnalysis = routeData?.hazard_analysis;
  const topReplacementDepot = replacementRecommendation?.depotEval?.top_recommended_depot;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Route className="w-5 h-5 text-indigo-400" />
            Route Planning, Road Hazard Map & Automated Depot Replacement
          </h2>
          <p className="text-xs text-slate-400">
            OpenStreetMap highway routing with live corridor hazard density, zero-API-key tile rendering, and intelligent nearby replacement depot redirection.
          </p>
        </div>
        <button
          onClick={() => {
            setIncidentResult(null);
            setShowIncidentModal(true);
          }}
          className="flex items-center gap-2 px-3.5 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-semibold shadow-lg shadow-red-600/25 transition"
        >
          <AlertTriangle className="w-4 h-4" />
          Report Roadside Tyre Breakdown
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3.5 text-xs text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Control Bar: Route calculation & Bus replacement selector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 bg-slate-900/80 border border-slate-800 rounded-xl p-4">
        <div className="lg:col-span-3">
          <label className="block text-[11px] text-slate-400 mb-1">Source Terminal / Origin</label>
          <input
            type="text"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white"
          />
        </div>
        <div className="lg:col-span-3">
          <label className="block text-[11px] text-slate-400 mb-1">Destination Terminal Hub</label>
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white"
          />
        </div>
        <div className="lg:col-span-2 flex items-end">
          <button
            onClick={fetchRouteAndHazards}
            disabled={loading}
            className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow transition"
          >
            {loading ? "Calculating..." : "Calculate Route"}
          </button>
        </div>
        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-800 pt-3 lg:pt-0 lg:pl-3 flex flex-col justify-between">
          <label className="block text-[11px] text-emerald-400 font-semibold mb-1 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            Check Nearby Replacement Depot for Bus:
          </label>
          <div className="flex gap-2">
            <select
              value={selectedBusId}
              onChange={(e) => {
                setSelectedBusId(e.target.value);
                evaluateBusForReplacement(e.target.value);
              }}
              className="flex-1 bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white"
            >
              {buses.map(b => (
                <option key={b.id} value={b.id}>{b.id} ({b.bus_type})</option>
              ))}
            </select>
            <button
              onClick={() => evaluateBusForReplacement(selectedBusId)}
              disabled={evaluatingReplacement}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-medium shrink-0"
            >
              {evaluatingReplacement ? "Evaluating..." : "Scan Depot"}
            </button>
          </div>
        </div>
      </div>

      {/* Route & Hazard Metrics Row */}
      {routeData && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-500 uppercase font-mono block">Road Distance</span>
            <span className="text-xl font-bold text-white font-mono">{routeData.distance_km} km</span>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-500 uppercase font-mono block">Drive Time</span>
            <span className="text-xl font-bold text-blue-400 font-mono">{routeData.duration_hours} hrs</span>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-500 uppercase font-mono block">Route Hazard Score</span>
            <span className={`text-xl font-bold font-mono ${
              (hazardAnalysis?.route_hazard_risk_score || 0) > 50 ? 'text-red-400' : 'text-amber-400'
            }`}>
              {hazardAnalysis?.route_hazard_risk_score || 25}/100
            </span>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-500 uppercase font-mono block">Corridor Hazards</span>
            <span className="text-xl font-bold text-rose-400 font-mono">{hazardAnalysis?.hazards_count || 0} Alert Zones</span>
          </div>
        </div>
      )}

      {/* Automated Replacement Recommendation Banner on Map */}
      {replacementRecommendation && topReplacementDepot && (
        <div className="p-4 bg-emerald-950/40 border border-emerald-500/50 rounded-xl space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-emerald-400">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <span>Automated Nearby Depot Replacement Recommendation for {replacementRecommendation.bus_id} ({replacementRecommendation.position}):</span>
            </div>
            <button
              onClick={handleCreateAutoReplacement}
              disabled={evaluatingReplacement}
              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold transition flex items-center gap-1.5"
            >
              <Package className="w-3.5 h-3.5" />
              <span>Authorize Requisition & Hold Bus</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-slate-300">
            <div>
              <span className="text-slate-400 block">Identified Replacement Depot:</span>
              <strong className="text-white">{topReplacementDepot.depot_name}</strong>
            </div>
            <div>
              <span className="text-slate-400 block">Distance & Transfer Time:</span>
              <strong className="text-emerald-300">{topReplacementDepot.distance_km} km ({topReplacementDepot.estimated_transfer_hours} hrs logistics)</strong>
            </div>
            <div>
              <span className="text-slate-400 block">Available Compatible Tyres:</span>
              <strong className="text-emerald-400">{topReplacementDepot.compatible_stock_available} units ({replacementRecommendation.size})</strong>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 pt-1 border-t border-emerald-500/20">
            <strong>Trigger Rationale:</strong> {replacementRecommendation.trigger.summary_reason}
          </p>
          {replacementStatusMsg && (
            <div className="mt-2 text-emerald-300 font-semibold bg-emerald-900/30 p-2 rounded border border-emerald-500/40">
              {replacementStatusMsg}
            </div>
          )}
        </div>
      )}

      {/* Leaflet Interactive Map Viewport with Style Switcher */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-white flex items-center gap-2">
            <Route className="w-4 h-4 text-blue-400" />
            <span>Interactive Highway Route, Hazard Blackspots & Strategic Depots</span>
          </span>

          {/* Map Style Switcher (Module 2 Requirement) */}
          <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px]">
            <span className="text-slate-400 px-2 font-mono flex items-center gap-1">
              <Layers className="w-3 h-3 text-slate-400" /> Style:
            </span>
            {Object.keys(tileProviders).map(styleKey => (
              <button
                key={styleKey}
                onClick={() => setMapStyle(styleKey)}
                className={`px-2.5 py-1 rounded transition text-[11px] font-medium ${
                  mapStyle === styleKey
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                {styleKey === 'osm' ? 'OSM Standard' : styleKey === 'light' ? 'Clean Light' : styleKey === 'voyager' ? 'Voyager' : 'Dark'}
              </button>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-[10px] text-slate-400 font-mono bg-slate-950/60 p-2 rounded-lg border border-slate-800/80">
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Highway Route</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Source Terminal</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Destination Hub</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> State Fleet Depots</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-emerald-300 animate-pulse" /> Recommended Replacement Depot</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> High-Stress Road Hazards</span>
        </div>

        {/* The Map Container with Leaflet Engine */}
        <div className="h-[520px] rounded-lg overflow-hidden border border-slate-800 relative z-0">
          <MapContainer center={center} zoom={7} scrollWheelZoom={true} style={{ height: '100%', width: '100%' }}>
            <MapViewController bounds={bounds} center={center} zoom={7} />

            <TileLayer
              attribution={tileProviders[mapStyle].attribution}
              url={tileProviders[mapStyle].url}
            />

            {/* Main Journey Polyline */}
            {routeData?.polyline && (
              <Polyline
                positions={routeData.polyline}
                pathOptions={{ color: '#3b82f6', weight: 4.5, opacity: 0.85 }}
              />
            )}

            {/* Dotted Connection line to Recommended Replacement Depot if selected */}
            {topReplacementDepot && routeData?.polyline && routeData.polyline[0] && (
              <Polyline
                positions={[
                  routeData.polyline[Math.floor(routeData.polyline.length / 2)],
                  [topReplacementDepot.latitude, topReplacementDepot.longitude]
                ]}
                pathOptions={{ color: '#10b981', weight: 3, dashArray: '6, 8', opacity: 0.9 }}
              />
            )}

            {/* Source & Destination Markers */}
            {routeData?.source && (
              <Marker position={[routeData.source.latitude, routeData.source.longitude]} icon={customIcon('#10b981', 16)}>
                <Popup className="text-slate-900 text-xs">
                  <strong>Source Terminal:</strong> {routeData.source.display_name}<br />
                  Lat: {routeData.source.latitude}, Lng: {routeData.source.longitude}
                </Popup>
              </Marker>
            )}

            {routeData?.destination && (
              <Marker position={[routeData.destination.latitude, routeData.destination.longitude]} icon={customIcon('#ef4444', 16)}>
                <Popup className="text-slate-900 text-xs">
                  <strong>Destination Hub:</strong> {routeData.destination.display_name}<br />
                  Lat: {routeData.destination.latitude}, Lng: {routeData.destination.longitude}
                </Popup>
              </Marker>
            )}

            {/* Active Bus Marker */}
            {routeData?.polyline && routeData.polyline[0] && (
              <Marker position={routeData.polyline[Math.floor(routeData.polyline.length * 0.4)]} icon={busLocationIcon}>
                <Popup className="text-slate-900 text-xs">
                  <strong>Active Bus: {selectedBusId}</strong><br />
                  Speed: 58 km/h | Heading: South-West<br />
                  Tyre Status: {replacementRecommendation ? "Replacement Advised" : "Nominal"}
                </Popup>
              </Marker>
            )}

            {/* Depot Locations */}
            {depots.map(dep => {
              const isRecommended = topReplacementDepot && topReplacementDepot.depot_id === dep.id;
              return (
                <Marker
                  key={dep.id}
                  position={[dep.latitude, dep.longitude]}
                  icon={isRecommended ? recommendedDepotIcon : customIcon('#f59e0b', 14)}
                >
                  <Popup className="text-slate-900 text-xs">
                    <div className="space-y-1">
                      <strong className={isRecommended ? "text-emerald-700 font-bold" : "text-slate-900"}>
                        {isRecommended ? "★ RECOMMENDED REPLACEMENT DEPOT" : dep.name}
                      </strong>
                      <div>{dep.name}</div>
                      <div>Available Inventory: <strong>{dep.available_inventory} tyres</strong></div>
                      <div>Contact: {dep.contact_number}</div>
                      {isRecommended && (
                        <div className="mt-2 pt-1 border-t border-emerald-300 text-emerald-800 font-semibold">
                          Distance: {topReplacementDepot.distance_km} km | Est. Transfer: {topReplacementDepot.estimated_transfer_hours} hrs
                        </div>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}

            {/* Road Hazards Markers */}
            {hazards.map(h => (
              <Marker key={h.id} position={[h.latitude, h.longitude]} icon={customIcon('#f43f5e', 14)}>
                <Popup className="text-slate-900 text-xs">
                  <strong className="text-red-600">⚠️ {h.name}</strong><br />
                  <strong>Hazard Type:</strong> {h.hazard_type}<br />
                  <strong>Severity Rating:</strong> {h.severity}<br />
                  <span className="text-slate-600">{h.description}</span>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </div>

      {/* Emergency Roadside Incident Modal */}
      {showIncidentModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-400" />
                Report Emergency Roadside Tyre Incident
              </h3>
              <button onClick={() => setShowIncidentModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {incidentResult ? (
              <div className="space-y-4">
                <div className="p-4 bg-emerald-950/40 border border-emerald-500/40 rounded-xl space-y-2 text-xs">
                  <h4 className="font-bold text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Nearest Depot Response Alert Dispatched!
                  </h4>
                  <div className="space-y-1 text-slate-300">
                    <div>Nearest Hub: <strong className="text-white">{incidentResult.nearest_depot}</strong></div>
                    <div>Distance to Breakdown: <strong className="text-indigo-300">{incidentResult.distance_km} km</strong></div>
                    <div>Compatible Stock Available: <strong className="text-emerald-400">{incidentResult.compatible_stock_available} tyres (295/80 R22.5)</strong></div>
                  </div>
                </div>

                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs whitespace-pre-line text-slate-300">
                  <strong className="text-white block mb-1">Safe-Stop Protocol:</strong>
                  {incidentResult.safe_stop_guidance}
                </div>

                <button
                  onClick={() => setShowIncidentModal(false)}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold"
                >
                  Close & Monitor Transfer
                </button>
              </div>
            ) : (
              <form onSubmit={handleReportIncident} className="space-y-4 text-xs">
                <div>
                  <label className="text-slate-400 block mb-1">Affected Bus ID</label>
                  <input
                    type="text"
                    value={incidentBusId}
                    onChange={(e) => setIncidentBusId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-400 block mb-1">Wheel Position</label>
                    <select
                      value={incidentPos}
                      onChange={(e) => setIncidentPos(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                    >
                      <option value="FL">FL (Front Left)</option>
                      <option value="FR">FR (Front Right)</option>
                      <option value="RL">RL (Rear Left)</option>
                      <option value="RR">RR (Rear Right)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Incident Type</label>
                    <select
                      value={incidentType}
                      onChange={(e) => setIncidentType(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                    >
                      <option value="TYRE_PUNCTURE_OR_DAMAGE">Tyre Puncture / Damage</option>
                      <option value="THERMAL_OVERHEATING">Thermal Overheating</option>
                      <option value="RAPID_PRESSURE_LOSS">Rapid Pressure Loss</option>
                      <option value="STRUCTURAL_FAILURE">Structural Blowout</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-400 block mb-1">Breakdown Latitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={incidentLat}
                      onChange={(e) => setIncidentLat(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Breakdown Longitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={incidentLng}
                      onChange={(e) => setIncidentLng(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submittingIncident}
                    className="w-full py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 shadow-lg shadow-red-600/25"
                  >
                    {submittingIncident ? "Alerting Nearest Depot..." : "Submit Incident & Find Nearest Depot"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
