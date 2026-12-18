import React, { useState } from 'react';
import { 
  Users, Shield, CheckCircle, XCircle, Key, 
  UserCheck, Building2, Lock, ShieldAlert
} from 'lucide-react';

export default function UserManagementPage() {
  const [users] = useState([
    {
      id: 'usr_admin_01',
      name: 'Dr. Vikram Malhotra',
      email: 'admin@fleetcommand.ai',
      role: 'SYSTEM_ADMINISTRATOR',
      depot: 'All Depots (HQ)',
      status: 'ACTIVE',
      lastLogin: '10 minutes ago'
    },
    {
      id: 'usr_fm_01',
      name: 'Ramesh Sundaram',
      email: 'fleet.manager@fleetcommand.ai',
      role: 'FLEET_MANAGER',
      depot: 'Tamil Nadu Central Command',
      status: 'ACTIVE',
      lastLogin: '25 minutes ago'
    },
    {
      id: 'usr_dm_chennai',
      name: 'K. Balakrishnan',
      email: 'chennai.depot@fleetcommand.ai',
      role: 'DEPOT_MANAGER',
      depot: 'Chennai Central Depot (DEP_CHN_01)',
      status: 'ACTIVE',
      lastLogin: '1 hour ago'
    },
    {
      id: 'usr_dm_coimbatore',
      name: 'S. Shanmugam',
      email: 'coimbatore.depot@fleetcommand.ai',
      role: 'DEPOT_MANAGER',
      depot: 'Coimbatore West Depot (DEP_CBE_01)',
      status: 'ACTIVE',
      lastLogin: '3 hours ago'
    },
    {
      id: 'usr_insp_01',
      name: 'Anand Kumar (Lead Inspector)',
      email: 'inspector.chennai@fleetcommand.ai',
      role: 'SAFETY_INSPECTOR',
      depot: 'Chennai Central Depot',
      status: 'ACTIVE',
      lastLogin: 'Just now'
    },
    {
      id: 'usr_tech_01',
      name: 'Murugan Velu (Chief Tyre Tech)',
      email: 'tech.chennai@fleetcommand.ai',
      role: 'MAINTENANCE_TECHNICIAN',
      depot: 'Chennai Central Depot',
      status: 'ACTIVE',
      lastLogin: '45 minutes ago'
    }
  ]);

  const permissionsMatrix = [
    { feature: 'View Fleet Overview & Real-time Telemetry', admin: true, fm: true, dm: true, insp: true, tech: true },
    { feature: 'AI Tyre Image & Video Inspections', admin: true, fm: true, dm: true, insp: true, tech: true },
    { feature: 'Manual Calibrated Tread Gauge Entry', admin: true, fm: true, dm: true, insp: true, tech: true },
    { feature: 'Pre-Departure Journey Feasibility Gate', admin: true, fm: true, dm: true, insp: true, tech: false },
    { feature: 'Initiate Inter-Depot Replacement Request', admin: true, fm: true, dm: true, insp: true, tech: false },
    { feature: 'Approve / Reject Replacement Requests', admin: true, fm: true, dm: true, insp: false, tech: false },
    { feature: 'Dispatch & Receive Inter-Depot Transfers', admin: true, fm: true, dm: true, insp: false, tech: false },
    { feature: 'Log Physical Tyre Installation & Lift Safety Hold', admin: true, fm: false, dm: true, insp: false, tech: true },
    { feature: 'Manage Depot Master & Inventory Thresholds', admin: true, fm: true, dm: true, insp: false, tech: false },
    { feature: 'System Configuration & Model Retraining', admin: true, fm: false, dm: false, insp: false, tech: false },
  ];

  const getRoleBadge = (role) => {
    switch (role) {
      case 'SYSTEM_ADMINISTRATOR':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/30">System Admin</span>;
      case 'FLEET_MANAGER':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">Fleet Manager</span>;
      case 'DEPOT_MANAGER':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">Depot Manager</span>;
      case 'SAFETY_INSPECTOR':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">Safety Inspector</span>;
      case 'MAINTENANCE_TECHNICIAN':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Technician</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-300">{role}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
          <Users className="w-7 h-7 text-indigo-400" />
          User Management & Role-Based Access Control (RBAC)
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Enforce strict operational governance across fleet managers, depot superintendents, inspectors, and tyre technicians.
        </p>
      </div>

      {/* Users Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-indigo-400" />
            Configured System Operators
          </h2>
          <span className="text-xs text-slate-400">
            {users.length} Active Accounts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/70 text-xs uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Operator Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Assigned Role</th>
                <th className="py-3 px-4">Depot Jurisdiction</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Last Login</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3.5 px-4 font-semibold text-white flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-indigo-300">
                      {u.name.charAt(0)}
                    </div>
                    {u.name}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-400">
                    {u.email}
                  </td>
                  <td className="py-3.5 px-4">
                    {getRoleBadge(u.role)}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-300">
                    {u.depot}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {u.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right text-xs text-slate-400">
                    {u.lastLogin}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Permissions Matrix */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Lock className="w-4 h-4 text-indigo-400" />
            Security & Authority Matrix
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Separation of duties: only technicians can log physical torque and installations, while only depot managers can approve inter-depot stock requisitions.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Operational Capability</th>
                <th className="py-3 px-4 text-center">Admin</th>
                <th className="py-3 px-4 text-center">Fleet Mgr</th>
                <th className="py-3 px-4 text-center">Depot Mgr</th>
                <th className="py-3 px-4 text-center">Inspector</th>
                <th className="py-3 px-4 text-center">Technician</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {permissionsMatrix.map((p, idx) => (
                <tr key={idx} className="hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-medium text-slate-200">
                    {p.feature}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {p.admin ? <CheckCircle className="w-4 h-4 text-emerald-400 mx-auto" /> : <XCircle className="w-4 h-4 text-slate-600 mx-auto" />}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {p.fm ? <CheckCircle className="w-4 h-4 text-emerald-400 mx-auto" /> : <XCircle className="w-4 h-4 text-slate-600 mx-auto" />}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {p.dm ? <CheckCircle className="w-4 h-4 text-emerald-400 mx-auto" /> : <XCircle className="w-4 h-4 text-slate-600 mx-auto" />}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {p.insp ? <CheckCircle className="w-4 h-4 text-emerald-400 mx-auto" /> : <XCircle className="w-4 h-4 text-slate-600 mx-auto" />}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {p.tech ? <CheckCircle className="w-4 h-4 text-emerald-400 mx-auto" /> : <XCircle className="w-4 h-4 text-slate-600 mx-auto" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
