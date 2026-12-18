import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { 
  History, Search, Filter, ShieldCheck, AlertTriangle, 
  XCircle, RefreshCw, Calendar, Disc, Wrench, Eye, ArrowRight
} from 'lucide-react';

export default function MaintenanceHistoryPage({ onNavigate }) {
  const [inspections, setInspections] = useState([]);
  const [replacements, setReplacements] = useState([]);
  const [activeTab, setActiveTab] = useState('inspections'); // 'inspections' | 'replacements'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedClassification, setSelectedClassification] = useState('');
  
  // Selected inspection modal
  const [selectedInspection, setSelectedInspection] = useState(null);

  useEffect(() => {
    fetchHistory();
  }, [selectedClassification]);

  const fetchHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const [inspData, repData] = await Promise.all([
        api.getInspectionHistory(undefined, selectedClassification || undefined),
        api.getReplacementRequests()
      ]);
      setInspections(inspData);
      setReplacements(repData.filter(r => r.status === 'INSTALLED' || r.status === 'APPROVED'));
    } catch (err) {
      setError(err.message || 'Failed to fetch history logs');
    } finally {
      setLoading(false);
    }
  };

  const filteredInspections = inspections.filter(i => {
    return i.bus_id?.toLowerCase().includes(search.toLowerCase()) ||
           i.tyre_position?.toLowerCase().includes(search.toLowerCase()) ||
           i.inspector_id?.toLowerCase().includes(search.toLowerCase());
  });

  const filteredReplacements = replacements.filter(r => {
    return r.bus_id?.toLowerCase().includes(search.toLowerCase()) ||
           r.tyre_position?.toLowerCase().includes(search.toLowerCase()) ||
           r.id?.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <History className="w-7 h-7 text-indigo-400" />
            Maintenance & Inspection History
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Complete compliance audit trail, physical replacements, and automated inspection records.
          </p>
        </div>
        <button
          onClick={fetchHistory}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm font-medium border border-slate-700 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Logs
        </button>
      </div>

      {/* Tab Switcher */}
      <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('inspections')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
            activeTab === 'inspections'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          <Disc className="w-4 h-4" />
          Tyre Inspections ({inspections.length})
        </button>
        <button
          onClick={() => setActiveTab('replacements')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
            activeTab === 'replacements'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          <Wrench className="w-4 h-4" />
          Replacement Installations ({replacements.length})
        </button>
      </div>

      {/* Search and Filters */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search by bus ID, tyre position, or inspector..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-9 pr-4 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {activeTab === 'inspections' && (
          <select
            value={selectedClassification}
            onChange={(e) => setSelectedClassification(e.target.value)}
            className="bg-slate-950 border border-slate-700 text-slate-300 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Classifications</option>
            <option value="GOOD">Good</option>
            <option value="DEFECTIVE">Defective</option>
            <option value="NEEDS_MANUAL_INSPECTION">Needs Inspection</option>
          </select>
        )}
      </div>

      {/* Content Table: Inspections Tab */}
      {activeTab === 'inspections' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/70 text-xs uppercase text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Inspection ID</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Bus ID</th>
                  <th className="py-3 px-4">Wheel Position</th>
                  <th className="py-3 px-4">AI Classification</th>
                  <th className="py-3 px-4">Confidence</th>
                  <th className="py-3 px-4">Tread Depth</th>
                  <th className="py-3 px-4">Inspector</th>
                  <th className="py-3 px-4 text-right">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-sans">
                {loading ? (
                  <tr>
                    <td colSpan="9" className="py-8 text-center text-slate-500">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
                      Loading inspection logs...
                    </td>
                  </tr>
                ) : filteredInspections.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="py-8 text-center text-slate-500">
                      No inspection logs found.
                    </td>
                  </tr>
                ) : (
                  filteredInspections.map((insp) => (
                    <tr 
                      key={insp.id}
                      className="hover:bg-slate-800/40 transition cursor-pointer"
                      onClick={() => setSelectedInspection(insp)}
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-white">
                        {insp.id}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-400">
                        {new Date(insp.created_at).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-white">
                        {insp.bus_id}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-indigo-300">
                        {insp.tyre_position}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          insp.classification === 'GOOD' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' :
                          insp.classification === 'DEFECTIVE' ? 'bg-red-500/10 text-red-400 border border-red-500/30' :
                          'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                        }`}>
                          {insp.classification}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-300">
                        {(insp.confidence * 100).toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-4 font-mono text-emerald-400">
                        {insp.tread_depth_mm ? `${insp.tread_depth_mm} mm` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-400">
                        {insp.inspector_id || 'System'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedInspection(insp);
                          }}
                          className="p-1.5 bg-slate-800 hover:bg-indigo-600/30 hover:text-indigo-400 text-slate-300 rounded-md transition"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Content Table: Replacements Tab */}
      {activeTab === 'replacements' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/70 text-xs uppercase text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Request ID</th>
                  <th className="py-3 px-4">Bus ID</th>
                  <th className="py-3 px-4">Wheel Position</th>
                  <th className="py-3 px-4">Target Tyre Size</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">New Tyre Serial</th>
                  <th className="py-3 px-4">Technician</th>
                  <th className="py-3 px-4">Installed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-sans">
                {filteredReplacements.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-8 text-center text-slate-500">
                      No replacement history records found.
                    </td>
                  </tr>
                ) : (
                  filteredReplacements.map((rep) => (
                    <tr key={rep.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-white">
                        {rep.id}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-white">
                        {rep.bus_id}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-indigo-300">
                        {rep.tyre_position}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                        {rep.tyre_size}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          rep.status === 'INSTALLED' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' :
                          'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30'
                        }`}>
                          {rep.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-emerald-400 font-semibold">
                        {rep.new_tyre_serial || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-300">
                        {rep.technician_name || 'Assigned Technician'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-400">
                        {rep.installed_at ? new Date(rep.installed_at).toLocaleString() : 'Pending'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Inspection Detail Modal */}
      {selectedInspection && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Disc className="w-6 h-6 text-indigo-400" />
                  Inspection Record: {selectedInspection.id}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Bus: {selectedInspection.bus_id} • Position: {selectedInspection.tyre_position}
                </p>
              </div>
              <button
                onClick={() => setSelectedInspection(null)}
                className="text-slate-400 hover:text-white p-2 rounded-lg bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-500">Classification</p>
                  <p className={`text-base font-bold mt-1 ${
                    selectedInspection.classification === 'GOOD' ? 'text-emerald-400' : 'text-red-400'
                  }`}>
                    {selectedInspection.classification}
                  </p>
                </div>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-500">Prediction Confidence</p>
                  <p className="text-base font-mono font-bold text-white mt-1">
                    {(selectedInspection.confidence * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-500">Measured Tread Depth</p>
                  <p className="text-base font-mono font-bold text-emerald-400 mt-1">
                    {selectedInspection.tread_depth_mm ? `${selectedInspection.tread_depth_mm} mm` : 'Not Measured'}
                  </p>
                </div>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-500">Inspector ID</p>
                  <p className="text-base font-mono text-slate-300 mt-1">
                    {selectedInspection.inspector_id || 'System Auto'}
                  </p>
                </div>
              </div>

              {selectedInspection.notes && (
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs text-slate-300">
                  <strong className="text-white block mb-1">Inspector Notes:</strong>
                  {selectedInspection.notes}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                onClick={() => setSelectedInspection(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
