import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { 
  Bell, AlertTriangle, ShieldAlert, CheckCircle2, 
  Trash2, RefreshCw, Filter, Check, Clock, Bus
} from 'lucide-react';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread' | 'safety'

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getNotifications();
      setNotifications(data);
    } catch (err) {
      setError(err.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (id) => {
    try {
      await api.markNotificationRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (err) {
      console.error(err);
    }
  };

  const filteredNotifications = notifications.filter(n => {
    if (filter === 'unread') return !n.is_read;
    if (filter === 'safety') return n.category === 'SAFETY_HOLD' || n.category === 'DEFECT_ALERT';
    return true;
  });

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'SAFETY_HOLD':
      case 'DEFECT_ALERT':
        return <ShieldAlert className="w-5 h-5 text-red-400 shrink-0" />;
      case 'STOCK_SHORTAGE':
      case 'REPLACEMENT_NEEDED':
        return <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />;
      default:
        return <Bell className="w-5 h-5 text-indigo-400 shrink-0" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <Bell className="w-7 h-7 text-indigo-400" />
            Notification & Safety Alert Center
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time automated alerts for tyre defects, depot stock shortages, and emergency safety holds.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleMarkAllAsRead}
            className="flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm font-medium border border-slate-700 transition"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Mark All as Read
          </button>
          <button
            onClick={fetchNotifications}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-700 transition"
            title="Refresh Alerts"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
            filter === 'all' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
            filter === 'unread' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          Unread ({notifications.filter(n => !n.is_read).length})
        </button>
        <button
          onClick={() => setFilter('safety')}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
            filter === 'safety' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          Critical Safety Alerts
        </button>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {loading ? (
          <div className="py-12 text-center text-slate-500 bg-slate-900 rounded-xl border border-slate-800">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
            Loading real-time notifications...
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="py-12 text-center text-slate-500 bg-slate-900 rounded-xl border border-slate-800">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-80" />
            No notifications in this view.
          </div>
        ) : (
          filteredNotifications.map((notif) => (
            <div
              key={notif.id}
              className={`p-4 rounded-xl border transition flex items-start justify-between gap-4 ${
                !notif.is_read
                  ? 'bg-slate-900/90 border-indigo-500/40 shadow-lg shadow-indigo-950/20'
                  : 'bg-slate-900/40 border-slate-800/80'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5">
                  {getCategoryIcon(notif.category)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className={`text-sm font-semibold ${!notif.is_read ? 'text-white' : 'text-slate-300'}`}>
                      {notif.title}
                    </h3>
                    {!notif.is_read && (
                      <span className="w-2 h-2 rounded-full bg-indigo-500 inline-block" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {notif.message}
                  </p>
                  <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(notif.created_at).toLocaleString()}
                    </span>
                    {notif.bus_id && (
                      <span className="flex items-center gap-1 font-mono text-indigo-300">
                        <Bus className="w-3 h-3" />
                        {notif.bus_id}
                      </span>
                    )}
                    <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 text-[10px]">
                      {notif.category}
                    </span>
                  </div>
                </div>
              </div>

              {!notif.is_read && (
                <button
                  onClick={() => handleMarkAsRead(notif.id)}
                  className="px-2.5 py-1 text-xs text-indigo-400 hover:text-white hover:bg-indigo-600/30 rounded border border-indigo-500/30 transition shrink-0"
                >
                  Mark read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
