import React, { useState, useEffect } from 'react';
import { Package, Plus, AlertTriangle, Disc, RefreshCw, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';

export default function DepotInventoryPage({ selectedDepot }) {
  const [depots, setDepots] = useState([]);
  const [currentDepot, setCurrentDepot] = useState(selectedDepot || "DEPOT_CHENNAI");
  const [inventory, setInventory] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  const [newItem, setNewItem] = useState({
    id: `INV_${Date.now().toString().slice(-6)}`,
    depot_id: "DEPOT_CHENNAI",
    tyre_brand: "Apollo",
    tyre_model: "EnduRace RA",
    tyre_size: "295/80 R22.5",
    tyre_type: "Tubeless Radial",
    total_quantity: 10,
    min_stock_level: 3
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [depList, ov] = await Promise.all([
        api.getDepots(),
        api.getInventoryOverview()
      ]);
      setDepots(depList || []);
      setOverview(ov || null);
      const activeDepotId = currentDepot || depList?.[0]?.id || "DEPOT_CHENNAI";
      const invData = await api.getDepotInventory(activeDepotId);
      setInventory(invData || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedDepot) {
      setCurrentDepot(selectedDepot);
    }
  }, [selectedDepot]);

  useEffect(() => {
    loadData();
  }, [currentDepot]);

  const handleAddStock = async (e) => {
    e.preventDefault();
    try {
      await api.addInventory({ ...newItem, depot_id: currentDepot });
      setShowAddModal(false);
      loadData();
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white">Depot Tyre Inventory & Stock Allocation</h2>
          <p className="text-xs text-slate-400">
            Real-time multi-depot inventory tracking. Available stock = Total stock - Reserved stock. Zero negative stock permitted.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Stock Item</span>
          </button>
          <button
            onClick={loadData}
            className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-white border border-slate-700 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Overview Stat Cards */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-500 uppercase font-mono block">State Total Tyres</span>
            <span className="text-xl font-bold text-white font-mono">{overview.total_tyres}</span>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-500 uppercase font-mono block">Available to Reserve</span>
            <span className="text-xl font-bold text-emerald-400 font-mono">{overview.available_tyres}</span>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-500 uppercase font-mono block">Currently Reserved</span>
            <span className="text-xl font-bold text-amber-400 font-mono">{overview.reserved_tyres}</span>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
            <span className="text-[10px] text-slate-500 uppercase font-mono block">Low Stock Alerts</span>
            <span className="text-xl font-bold text-red-400 font-mono">{overview.low_stock_alerts_count}</span>
          </div>
        </div>
      )}

      {/* Depot Selector Tab Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3 text-xs">
        <span className="text-slate-400 mr-2 font-medium">Select Depot View:</span>
        {depots.map(d => (
          <button
            key={d.id}
            onClick={() => setCurrentDepot(d.id)}
            className={`px-3 py-1.5 rounded-lg border font-mono transition ${
              currentDepot === d.id
                ? 'bg-blue-600 text-white border-blue-500 font-bold'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:bg-slate-800'
            }`}
          >
            {d.name.split(' ')[0]} ({d.id})
          </button>
        ))}
      </div>

      {/* Inventory Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 font-mono text-[11px] uppercase border-b border-slate-800">
              <tr>
                <th className="p-3">Item ID</th>
                <th className="p-3">Brand & Model</th>
                <th className="p-3">Size Specification</th>
                <th className="p-3">Type</th>
                <th className="p-3 text-center">Total Stock</th>
                <th className="p-3 text-center">Reserved</th>
                <th className="p-3 text-center">Available Stock</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {inventory.length === 0 ? (
                <tr>
                  <td colSpan="8" className="p-8 text-center text-slate-500">
                    No tyres in stock for this depot. Use "Add Stock Item" to register tyres.
                  </td>
                </tr>
              ) : (
                inventory.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-800/30 transition">
                    <td className="p-3 font-mono text-blue-400 font-medium">{inv.id}</td>
                    <td className="p-3">
                      <span className="font-semibold text-white block">{inv.tyre_brand}</span>
                      <span className="text-[10px] text-slate-400">{inv.tyre_model}</span>
                    </td>
                    <td className="p-3 font-mono text-slate-200">{inv.tyre_size}</td>
                    <td className="p-3 text-slate-400">{inv.tyre_type}</td>
                    <td className="p-3 text-center font-mono font-bold text-white">{inv.total_quantity}</td>
                    <td className="p-3 text-center font-mono text-amber-400 font-semibold">{inv.reserved_quantity}</td>
                    <td className="p-3 text-center font-mono text-emerald-400 font-bold text-sm">
                      {inv.available_quantity}
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        inv.available_quantity === 0
                          ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                          : (inv.available_quantity <= inv.min_stock_level
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                              : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30')
                      }`}>
                        {inv.available_quantity === 0 ? 'OUT OF STOCK' : (inv.available_quantity <= inv.min_stock_level ? 'LOW STOCK' : 'IN STOCK')}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Stock Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleAddStock} className="bg-slate-900 border border-slate-800 rounded-xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-2">Add Depot Tyre Inventory</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Brand</label>
                <input
                  type="text"
                  value={newItem.tyre_brand}
                  onChange={(e) => setNewItem({ ...newItem, tyre_brand: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Model</label>
                <input
                  type="text"
                  value={newItem.tyre_model}
                  onChange={(e) => setNewItem({ ...newItem, tyre_model: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Size Specification</label>
              <input
                type="text"
                value={newItem.tyre_size}
                onChange={(e) => setNewItem({ ...newItem, tyre_size: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white font-mono"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Initial Quantity</label>
                <input
                  type="number"
                  value={newItem.total_quantity}
                  onChange={(e) => setNewItem({ ...newItem, total_quantity: parseInt(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Min Threshold</label>
                <input
                  type="number"
                  value={newItem.min_stock_level}
                  onChange={(e) => setNewItem({ ...newItem, min_stock_level: parseInt(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white font-mono"
                  required
                />
              </div>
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
                Add Inventory
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
