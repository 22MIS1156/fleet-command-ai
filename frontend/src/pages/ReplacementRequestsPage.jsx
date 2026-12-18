import React, { useState, useEffect } from 'react';
import {
  ArrowLeftRight, CheckCircle2, XCircle, Truck, Clock, ShieldAlert,
  Plus, RefreshCw, AlertTriangle, Building2, PackageCheck
} from 'lucide-react';
import { api } from '../services/api';

export default function ReplacementRequestsPage({ setActivePage }) {
  const [requests, setRequests] = useState([]);
  const [depots, setDepots] = useState([]);
  const [buses, setBuses] = useState([]);
  const [filterStatus, setFilterStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newRequest, setNewRequest] = useState({
    bus_id: "BUS_0042",
    tyre_id: "T_BUS_0042_RR",
    tyre_position: "RR",
    reason: "Critical tread depth (2.8mm) below legal minimum and visual sidewall defect.",
    priority: "EMERGENCY"
  });
  const [actionLoading, setActionLoading] = useState(null);
  const [message, setMessage] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [reqData, depData, busData] = await Promise.all([
        api.getReplacementRequests(filterStatus || null),
        api.getDepots(),
        api.getBuses()
      ]);
      setRequests(reqData || []);
      setDepots(depData || []);
      setBuses(busData || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterStatus]);

  const handleApprove = async (reqId, supplyingDepotId) => {
    setActionLoading(reqId);
    try {
      const res = await api.approveReplacement(reqId, "Regional Operations Director", supplyingDepotId);
      setMessage(`Request approved! Stock atomically reserved in ${res.supplying_depot}.`);
      loadData();
    } catch (e) {
      alert(e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (reqId) => {
    const reason = prompt("Enter reason for rejection:");
    if (!reason) return;
    setActionLoading(reqId);
    try {
      await api.rejectReplacement(reqId, "Depot Manager", reason);
      setMessage("Request rejected.");
      loadData();
    } catch (e) {
      alert(e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    try {
      const res = await api.createReplacementRequest(newRequest);
      setShowNewModal(false);
      setMessage(`Replacement request ${res.request_id} created. Bus placed on safety hold.`);
      loadData();
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white">Inter-Depot Tyre Replacement Management</h2>
          <p className="text-xs text-slate-400">
            Multi-depot replacement workflow: Approval, atomic inventory reservation, transfer dispatch, and technician installation.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowNewModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-semibold shadow transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Emergency Request</span>
          </button>
          <button
            onClick={loadData}
            className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-white border border-slate-700 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {message && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 text-xs text-emerald-300 flex items-center justify-between">
          <span>{message}</span>
          <button onClick={() => setMessage(null)} className="text-emerald-400 hover:text-white font-bold">&times;</button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 text-xs">
        {["", "PENDING_APPROVAL", "APPROVED", "RESERVED", "READY_FOR_TRANSFER", "IN_TRANSIT", "RECEIVED", "INSTALLED"].map((st) => (
          <button
            key={st}
            onClick={() => setFilterStatus(st)}
            className={`px-3 py-1.5 rounded-lg border transition font-mono ${
              filterStatus === st
                ? 'bg-blue-600 text-white border-blue-500 font-bold'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:bg-slate-800'
            }`}
          >
            {st || "ALL STATUSES"}
          </button>
        ))}
      </div>

      {/* Replacement Requests Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 font-mono text-[11px] uppercase border-b border-slate-800">
              <tr>
                <th className="p-3">Request ID</th>
                <th className="p-3">Bus & Tyre</th>
                <th className="p-3">Priority</th>
                <th className="p-3">Source Depot</th>
                <th className="p-3">Supplying Depot</th>
                <th className="p-3">Status</th>
                <th className="p-3">Reason</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {requests.length === 0 ? (
                <tr>
                  <td colSpan="8" className="p-8 text-center text-slate-500">
                    No replacement requests found matching filter.
                  </td>
                </tr>
              ) : (
                requests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-800/30 transition">
                    <td className="p-3 font-mono text-blue-400 font-medium">{req.id}</td>
                    <td className="p-3">
                      <span className="font-semibold text-white block">{req.bus_id}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{req.tyre_position} ({req.tyre_id_to_replace})</span>
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        req.priority === 'EMERGENCY'
                          ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                      }`}>
                        {req.priority}
                      </span>
                    </td>
                    <td className="p-3 text-slate-300 font-mono text-[11px]">{req.source_depot_id}</td>
                    <td className="p-3 text-slate-300 font-mono text-[11px]">
                      {req.supplying_depot_id || <span className="text-amber-400 italic">Auto-Searching...</span>}
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[10px] font-bold">
                        {req.status}
                      </span>
                    </td>
                    <td className="p-3 text-slate-400 truncate max-w-[200px]" title={req.reason}>
                      {req.reason}
                    </td>
                    <td className="p-3 text-right space-x-2">
                      {["CREATED", "PENDING_APPROVAL"].includes(req.status) && (
                        <>
                          <button
                            onClick={() => handleApprove(req.id, req.supplying_depot_id)}
                            disabled={actionLoading === req.id}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-semibold transition"
                          >
                            Approve & Reserve
                          </button>
                          <button
                            onClick={() => handleReject(req.id)}
                            disabled={actionLoading === req.id}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-red-400 rounded text-[11px] border border-slate-700 transition"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {["READY_FOR_TRANSFER", "IN_TRANSIT", "RECEIVED"].includes(req.status) && (
                        <button
                          onClick={() => setActivePage("transfer_tracking")}
                          className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded text-[11px] font-semibold transition"
                        >
                          Track Transfer
                        </button>
                      )}
                      {req.status === "INSTALLED" && (
                        <span className="text-emerald-400 font-bold text-[11px] flex items-center gap-1 justify-end">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Installed</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Request Modal */}
      {showNewModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateRequest} className="bg-slate-900 border border-slate-800 rounded-xl p-6 w-full max-w-lg space-y-4">
            <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-2">
              Create Emergency Pre-Departure Replacement Request
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Bus ID</label>
                <select
                  value={newRequest.bus_id}
                  onChange={(e) => {
                    const b = e.target.value;
                    setNewRequest(prev => ({ ...prev, bus_id: b, tyre_id: `T_${b}_${prev.tyre_position}` }));
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white"
                >
                  {buses.map(b => <option key={b.id} value={b.id}>{b.id}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Position</label>
                <select
                  value={newRequest.tyre_position}
                  onChange={(e) => {
                    const pos = e.target.value;
                    setNewRequest(prev => ({ ...prev, tyre_position: pos, tyre_id: `T_${prev.bus_id}_${pos}` }));
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono font-bold"
                >
                  <option value="FL">FL (Front Left)</option>
                  <option value="FR">FR (Front Right)</option>
                  <option value="RL">RL (Rear Left Outer)</option>
                  <option value="RLL">RLL (Rear Left Inner)</option>
                  <option value="RR">RR (Rear Right Outer)</option>
                  <option value="RRR">RRR (Rear Right Inner)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Reason for Replacement</label>
              <textarea
                rows={3}
                value={newRequest.reason}
                onChange={(e) => setNewRequest({ ...newRequest, reason: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded p-2.5 text-xs text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded text-xs font-bold transition"
              >
                Submit Emergency Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
