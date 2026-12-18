import React, { useState, useEffect } from 'react';
import { Building2, MapPin, Phone, User, Package, Plus, Search, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';

export default function DepotManagementPage() {
  const [depots, setDepots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [altTestDepot, setAltTestDepot] = useState("DEPOT_CHENNAI");
  const [altResults, setAltResults] = useState([]);
  const [searchingAlt, setSearchingAlt] = useState(false);

  const [newDepot, setNewDepot] = useState({
    id: "DEPOT_ERODE",
    name: "Erode Industrial Bus Terminal Depot",
    address: "Bhavani Main Road, Erode, Tamil Nadu 638004",
    latitude: 11.3410,
    longitude: 77.7172,
    contact_number: "+91 424 222 1900",
    manager_name: "K. Mohanraj",
    storage_capacity: 400
  });

  const loadDepots = async () => {
    setLoading(true);
    try {
      const data = await api.getDepots();
      setDepots(data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepots();
  }, []);

  const handleTestDiscovery = async () => {
    setSearchingAlt(true);
    try {
      const res = await api.getDepotsNearRoute(altTestDepot, "295/80 R22.5");
      setAltResults(res || []);
    } catch (e) {
      console.error(e);
    } finally {
      setSearchingAlt(false);
    }
  };

  const handleCreateDepot = async (e) => {
    e.preventDefault();
    try {
      await api.createDepot(newDepot);
      setShowAddModal(false);
      loadDepots();
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white">Multi-Depot Operations & Discovery Network</h2>
          <p className="text-xs text-slate-400">
            State-wide depot inventory hubs, geolocation coordinates, and automatic route-proximity replacement discovery.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow transition"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Register New Depot</span>
        </button>
      </div>

      {/* Alternative Depot Discovery Tool Box */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-indigo-900/50 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-white">Alternative Depot Discovery Engine</h3>
          </div>
          <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded font-mono">
            AUTOMATIC ROUTE-PROXIMITY RANKING
          </span>
        </div>
        <p className="text-xs text-slate-300">
          Simulate local stock shortage at any depot (e.g. Chennai Depot stock = 0). The engine scans all active alternative depots along highway corridors and ranks them by route proximity and live inventory.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-[11px] text-slate-400 mb-1">Simulated Shortage Depot</label>
            <select
              value={altTestDepot}
              onChange={(e) => setAltTestDepot(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white"
            >
              {depots.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.id})</option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={handleTestDiscovery}
              disabled={searchingAlt}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold shadow transition"
            >
              {searchingAlt ? "Scanning Network..." : "Discover Alternative Depots"}
            </button>
          </div>
        </div>

        {altResults.length > 0 && (
          <div className="pt-3 border-t border-slate-800/80 space-y-2">
            <h4 className="text-xs font-bold text-indigo-300">
              Ranked Alternative Depots with Compatible 295/80 R22.5 Available Stock:
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {altResults.map((alt) => (
                <div key={alt.depot_id} className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{alt.depot_name}</span>
                    <span className="text-[10px] font-mono text-emerald-400 font-bold">Rank #{alt.recommendation_rank}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Available Stock:</span>
                    <span className="font-mono font-bold text-emerald-400">{alt.compatible_stock_available} tyres</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Route Proximity:</span>
                    <span className="font-mono text-blue-400">{alt.distance_from_route_km} km</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Est. Transfer Time:</span>
                    <span className="font-mono text-slate-300">{alt.estimated_transfer_hours} hrs</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Depots Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {depots.map((d) => (
          <div key={d.id} className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3.5 shadow-sm">
            <div className="flex items-start justify-between border-b border-slate-800 pb-2">
              <div>
                <span className="text-[10px] font-mono text-blue-400 uppercase">{d.id}</span>
                <h3 className="text-sm font-bold text-white leading-tight mt-0.5">{d.name}</h3>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                {d.operating_status}
              </span>
            </div>

            <div className="text-xs space-y-1.5 text-slate-300">
              <div className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                <span className="text-slate-400 truncate">{d.address}</span>
              </div>
              <div className="flex items-center gap-2">
                <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Manager: <strong className="text-white">{d.manager_name}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="font-mono text-slate-400">{d.contact_number}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80 text-xs">
              <div className="bg-slate-950 p-2 rounded">
                <span className="text-[10px] text-slate-500 block">Available Stock</span>
                <span className="font-mono font-bold text-emerald-400 text-sm">
                  {d.available_inventory} tyres
                </span>
              </div>
              <div className="bg-slate-950 p-2 rounded">
                <span className="text-[10px] text-slate-500 block">Total Capacity</span>
                <span className="font-mono font-bold text-white text-sm">
                  {d.storage_capacity} max
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Depot Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateDepot} className="bg-slate-900 border border-slate-800 rounded-xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-2">Register New Transport Hub</h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Depot Code / ID</label>
              <input
                type="text"
                value={newDepot.id}
                onChange={(e) => setNewDepot({ ...newDepot, id: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Depot Name</label>
              <input
                type="text"
                value={newDepot.name}
                onChange={(e) => setNewDepot({ ...newDepot, name: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Full Address</label>
              <input
                type="text"
                value={newDepot.address}
                onChange={(e) => setNewDepot({ ...newDepot, address: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={newDepot.latitude}
                  onChange={(e) => setNewDepot({ ...newDepot, latitude: parseFloat(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={newDepot.longitude}
                  onChange={(e) => setNewDepot({ ...newDepot, longitude: parseFloat(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white font-mono"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Manager Name</label>
              <input
                type="text"
                value={newDepot.manager_name}
                onChange={(e) => setNewDepot({ ...newDepot, manager_name: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Contact Phone</label>
              <input
                type="text"
                value={newDepot.contact_number}
                onChange={(e) => setNewDepot({ ...newDepot, contact_number: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white font-mono"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded text-xs transition"
              >
                Save Depot
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
