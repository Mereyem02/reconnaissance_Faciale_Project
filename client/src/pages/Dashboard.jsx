import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, UserCheck, UserX, Clock, ShieldAlert, Footprints } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import Header from '../components/Header';
import StatCard from '../components/StatCard';
import { Card, Spinner, ErrorBox, Badge, Avatar, Empty } from '../components/ui';
import { useFetch } from '../hooks/useFetch';
import { useRealtime } from '../hooks/useRealtime';
import { fmtDay, fmtTime, ALERT_LABELS, SEVERITY_STYLES } from '../lib/format';

export default function Dashboard() {
  const stats = useFetch('/stats/overview');
  const alerts = useFetch('/alerts?resolved=false&limit=6', []);
  const [feed, setFeed] = useState([]);

  const push = (item) => setFeed((f) => [item, ...f].slice(0, 12));
  useRealtime({
    'attendance:new': (r) => {
      push({ id: r._id, at: r.checkIn, text: `${r.employee?.name} a pointé (${r.late ? 'en retard' : "à l'heure"})`, tone: 'green' });
      stats.reload();
    },
    'movement:new': (m) => push({ id: m._id, at: m.at, text: `${m.label} : ${m.fromZone || '—'} → ${m.toZone}`, tone: m.authorized ? 'slate' : 'red' }),
    'alert:new': (a) => {
      push({ id: a._id, at: a.createdAt, text: a.message, tone: 'red' });
      alerts.setData((list) => [a, ...(list || [])].slice(0, 6));
      stats.reload();
    },
  });

  if (stats.loading && !stats.data) return <Spinner />;
  if (stats.error) return <ErrorBox message={stats.error} onRetry={stats.reload} />;
  const s = stats.data;

  return (
    <div>
      <Header title="Tableau de bord" subtitle={new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard title="Employés" value={s.totalEmployees} hint={`${s.enrolled} visage(s) enregistré(s)`} icon={Users} />
        <StatCard title="Présents" value={s.presentToday} icon={UserCheck} tone="green" />
        <StatCard title="Absents" value={s.absentToday} icon={UserX} tone="slate" />
        <StatCard title="Retards" value={s.lateToday} icon={Clock} tone="amber" />
        <StatCard title="Alertes ouvertes" value={s.openAlerts} icon={ShieldAlert} tone="red" />
        <StatCard title="Mouvements" value={s.movementsToday} hint="aujourd'hui" icon={Footprints} tone="indigo" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="p-6 xl:col-span-2">
          <h2 className="mb-4 font-semibold text-slate-900">Présences — 7 derniers jours</h2>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={s.attendanceTrend.map((d) => ({ ...d, label: fmtDay(d.day) }))}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="present" name="Présents" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                <Bar dataKey="absent" name="Absents" stackId="a" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-slate-900">Activité en temps réel</h2>
          {feed.length === 0 ? (
            <Empty>Les pointages, mouvements et alertes apparaîtront ici en direct.</Empty>
          ) : (
            <ul className="space-y-3">
              {feed.map((f) => (
                <li key={f.id} className="flex gap-3 text-sm">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${{ green: 'bg-emerald-500', red: 'bg-red-500', slate: 'bg-slate-400' }[f.tone]}`} />
                  <span className="flex-1 text-slate-700">{f.text}</span>
                  <span className="text-xs text-slate-400">{fmtTime(f.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-6 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Dernières alertes non traitées</h2>
          <Link to="/alerts" className="text-sm font-medium text-blue-600 hover:underline">
            Tout voir
          </Link>
        </div>
        {!alerts.data?.length ? (
          <Empty>Aucune alerte ouverte 🎉</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {alerts.data.map((a) => (
              <li key={a._id} className="flex items-center gap-4 py-3">
                <Avatar name={a.employee?.name || '?'} photo={a.employee?.photo} size="h-9 w-9" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">{a.message}</p>
                  <p className="text-xs text-slate-400">{a.camera || '—'} · {fmtTime(a.createdAt)}</p>
                </div>
                <Badge className={SEVERITY_STYLES[a.severity]}>{ALERT_LABELS[a.type]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
