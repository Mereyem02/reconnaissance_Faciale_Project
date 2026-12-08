import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import toast from 'react-hot-toast';
import Sidebar from './Sidebar';
import { api } from '../lib/api';
import { useRealtime } from '../hooks/useRealtime';
import { ALERT_LABELS } from '../lib/format';

export default function Layout() {
  const [openAlerts, setOpenAlerts] = useState(0);

  useEffect(() => {
    api.get('/alerts', { params: { resolved: false, limit: 500 } }).then((res) => setOpenAlerts(res.data.length)).catch(() => {});
  }, []);

  // Live notifications on every page.
  useRealtime({
    'alert:new': (a) => {
      setOpenAlerts((n) => n + 1);
      const fn = a.severity === 'critical' ? toast.error : toast;
      fn(`${ALERT_LABELS[a.type] || a.type} — ${a.message}`, { id: a._id, duration: 6000 });
    },
    'alert:resolved': () => setOpenAlerts((n) => Math.max(0, n - 1)),
    'attendance:new': (r) => toast.success(`${r.employee?.name || 'Employé'} a pointé son arrivée`, { id: r._id }),
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar openAlerts={openAlerts} />
      <main className="ml-64 p-8">
        <Outlet />
      </main>
    </div>
  );
}
