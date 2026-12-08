import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, ScanFace, CalendarCheck, ShieldAlert, BarChart3, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV = [
  { to: '/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { to: '/live', label: 'Surveillance en direct', icon: ScanFace },
  { to: '/attendance', label: 'Présences', icon: CalendarCheck },
  { to: '/employees', label: 'Employés', icon: Users },
  { to: '/alerts', label: 'Alertes sécurité', icon: ShieldAlert },
  { to: '/reports', label: 'Rapports', icon: BarChart3 },
];

export default function Sidebar({ openAlerts = 0 }) {
  const { admin, logout } = useAuth();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-slate-900 text-slate-300">
      <div className="flex items-center gap-3 px-6 py-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
          <ScanFace className="h-6 w-6" />
        </div>
        <div>
          <p className="font-semibold text-white">FaceTrack</p>
          <p className="text-xs text-slate-400">Présence & sécurité</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            <span className="flex-1">{label}</span>
            {to === '/alerts' && openAlerts > 0 && (
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white">{openAlerts}</span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <p className="truncate text-sm font-medium text-white">{admin?.nom}</p>
        <p className="mb-3 truncate text-xs text-slate-400">{admin?.identifiant}</p>
        <button onClick={logout} className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">
          <LogOut className="h-4 w-4" /> Déconnexion
        </button>
      </div>
    </aside>
  );
}
