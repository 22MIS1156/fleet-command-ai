import React, { useState, useEffect } from 'react';
import { Truck, CheckCircle2, PackageCheck, Wrench, Clock, RefreshCw, AlertTriangle } from 'lucide-react';
import { api } from '../services/api';

export default function TransferTrackingPage() {
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [installModal, setInstallModal] = useState(null); // transfer item to install
  const [techName, setTechName] = useState("Master Technician V. Murugan");
  const [serialNo, setSerialNo] = useState("T_APOLLO_NEW_98412");
  const [installNotes, setInstallNotes] = useState("New radial tyre mounted, wheel nuts torqued to 550 Nm, cold pressure set to 125 PSI.");
  const [message, setMessage] = useState(null);

  const loadTransfers = async () => {
    setLoading(true);
    try {
      const data = await api.getTransfers();
      setTransfers(data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransfers();
  }, []);

  const handleDispatch = async (transferId) => {
    setActionLoading(transferId);
    try {
      await api.dispatchTransfer(transferId);
      setMessage(`Transfer ${transferId} dispatched. Status updated to IN_TRANSIT.`);
      loadTransfers();
    } catch (e) {
      alert(e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReceive = async (transferId) => {
    setActionLoading(transferId);
    try {
      await api.receiveTransfer(transferId);
      setMessage(`Transfer ${transferId} received at destination depot. Ready for bus mounting.`);
      loadTransfers();
    } catch (e) {
      alert(e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleInstallSubmit = async (e) => {
    e.preventDefault();
    if (!installModal) return;
    setActionLoading(installModal.id);
    try {
      const res = await api.installReplacement(installModal.request_id, {
        technician_name: techName,
        new_tyre_serial: serialNo,
        notes: installNotes
      });
      setMessage(`Tyre installed on bus! Safety hold lifted. Readiness: ${res.bus_readiness}`);
      setInstallModal(null);
      loadTransfers();
    } catch (e) {
      alert(e.message);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white">Inter-Depot Transfer Tracking & Installation</h2>
          <p className="text-xs text-slate-400">
            End-to-end logistics tracking: Dispatch from supplying depot, receipt at destination depot, and technician physical wheel mounting.
          </p>
        </div>
        <button
          onClick={loadTransfers}
          className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-white border border-slate-700 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {message && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 text-xs text-emerald-300 flex items-center justify-between">
          <span>{message}</span>
          <button onClick={() => setMessage(null)} className="text-emerald-400 font-bold">&times;</button>
        </div>
      )}

      {/* Transfers Grid / Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {transfers.length === 0 ? (
          <div className="col-span-full p-12 text-center text-slate-500 bg-slate-900/60 border border-slate-800 rounded-xl">
            No inter-depot tyre transfers currently recorded.
          </div>
        ) : (
          transfers.map((trf) => (
            <div key={trf.id} className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div>
                  <span className="text-[10px] font-mono text-slate-500 uppercase block">Tracking No.</span>
                  <span className="text-xs font-bold font-mono text-blue-400">{trf.tracking_number}</span>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                  trf.status === 'INSTALLED_ON_BUS'
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                    : (trf.status === 'RECEIVED'
                        ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/30')
                }`}>
                  {trf.status}
                </span>
              </div>

              {/* Depots Route */}
              <div className="flex items-center justify-between text-xs bg-slate-950 p-2.5 rounded-lg border border-slate-800/80">
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-mono">From</span>
                  <span className="font-semibold text-white">{trf.source_depot_id}</span>
                </div>
                <Truck className="w-4 h-4 text-slate-500" />
                <div className="text-right">
                  <span className="text-[10px] text-slate-500 block uppercase font-mono">To</span>
                  <span className="font-semibold text-white">{trf.destination_depot_id}</span>
                </div>
              </div>

              {/* Timestamps & Info */}
              <div className="text-xs space-y-1 text-slate-400">
                <div className="flex justify-between">
                  <span>Quantity:</span>
                  <span className="font-mono text-white font-bold">{trf.quantity} tyre(s)</span>
                </div>
                <div className="flex justify-between">
                  <span>Carrier:</span>
                  <span className="text-slate-300">{trf.carrier_info}</span>
                </div>
                {trf.dispatched_at && (
                  <div className="flex justify-between text-[11px]">
                    <span>Dispatched:</span>
                    <span className="font-mono text-slate-300">{new Date(trf.dispatched_at).toLocaleTimeString()}</span>
                  </div>
                )}
                {trf.received_at && (
                  <div className="flex justify-between text-[11px]">
                    <span>Received:</span>
                    <span className="font-mono text-slate-300">{new Date(trf.received_at).toLocaleTimeString()}</span>
                  </div>
                )}
                {trf.technician_name && (
                  <div className="flex justify-between text-[11px] pt-1 border-t border-slate-800 text-emerald-400">
                    <span>Mounted By:</span>
                    <span className="font-semibold">{trf.technician_name}</span>
                  </div>
                )}
              </div>

              {/* Action Buttons based on state */}
              <div className="pt-2 border-t border-slate-800 flex justify-end gap-2">
                {trf.status === "CREATED" && (
                  <button
                    onClick={() => handleDispatch(trf.id)}
                    disabled={actionLoading === trf.id}
                    className="w-full py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded text-xs font-semibold shadow transition"
                  >
                    Mark as Dispatched
                  </button>
                )}
                {trf.status === "IN_TRANSIT" && (
                  <button
                    onClick={() => handleReceive(trf.id)}
                    disabled={actionLoading === trf.id}
                    className="w-full py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs font-semibold shadow transition"
                  >
                    Confirm Delivery Received
                  </button>
                )}
                {trf.status === "RECEIVED" && (
                  <button
                    onClick={() => setInstallModal(trf)}
                    className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-bold shadow transition flex items-center justify-center gap-1.5"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Log Technician Installation</span>
                  </button>
                )}
                {trf.status === "INSTALLED_ON_BUS" && (
                  <div className="w-full text-center py-1 text-xs text-emerald-400 font-bold flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Installed on Bus</span>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Technician Installation Modal */}
      {installModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleInstallSubmit} className="bg-slate-900 border border-slate-800 rounded-xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-2 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-emerald-400" />
              <span>Record Wheel Technician Installation</span>
            </h3>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Assigned Technician Name</label>
              <input
                type="text"
                value={techName}
                onChange={(e) => setTechName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white"
                required
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">New Tyre Serial / Barcode</label>
              <input
                type="text"
                value={serialNo}
                onChange={(e) => setSerialNo(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-white font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Installation & Torque Verification Notes</label>
              <textarea
                rows={3}
                value={installNotes}
                onChange={(e) => setInstallNotes(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded p-2.5 text-xs text-white"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setInstallModal(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionLoading === installModal.id}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded text-xs transition"
              >
                Confirm Installation & Release Bus
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
