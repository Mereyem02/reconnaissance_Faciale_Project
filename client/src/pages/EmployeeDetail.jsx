import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, MapPin } from 'lucide-react';
import Header from '../components/Header';
import { Card, Spinner, ErrorBox, Avatar, Badge, Empty } from '../components/ui';
import { useFetch } from '../hooks/useFetch';
import { useRealtime } from '../hooks/useRealtime';
import { fmtTime, fmtDateTime, fmtDay, ALERT_LABELS, SEVERITY_STYLES, STATUS_STYLES } from '../lib/format';

export default function EmployeeDetail() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(`/employees/${id}`);

  useRealtime({
    'movement:new': (m) => String(m.employee?._id) === id && reload(),
    'attendance:new': (a) => String(a.employee?._id) === id && reload(),
  });

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const { employee: e, attendance, movements, alerts } = data;

  return (
    <div>
      <Link to="/employees" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" /> Employés
      </Link>
      <Card className="mb-6 flex flex-wrap items-center gap-6 p-6">
        <Avatar name={e.name} photo={e.photo} size="h-20 w-20" />
        <div className="flex-1">
          <Header title={e.name} subtitle={`${e.position || '—'} · ${e.department || '—'} · ${e.matricule}`} />
          <div className="-mt-3 flex flex-wrap gap-2">
            <Badge className={STATUS_STYLES[e.status]}>{e.status}</Badge>
            <Badge className="bg-slate-100 text-slate-600">Risque : {e.riskLevel}</Badge>
            <Badge className={e.enrolled ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}>
              {e.enrolled ? 'Visage enregistré' : 'Visage non enregistré'}
            </Badge>
            {e.lastZone && (
              <Badge className="bg-indigo-50 text-indigo-700">
                <MapPin className="h-3 w-3" /> {e.lastZone} · {fmtTime(e.lastSeenAt)}
              </Badge>
            )}
          </div>
        </div>
        <div className="text-sm text-slate-500">
          <p>{e.email}</p>
          <p>Zones autorisées : {e.authorizedZones?.length ? e.authorizedZones.join(', ') : 'toutes'}</p>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-slate-900">Historique de présence</h2>
          {attendance.length === 0 ? (
            <Empty>Aucun pointage.</Empty>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {attendance.map((a) => (
                <li key={a._id} className="flex items-center justify-between py-2">
                  <span className="capitalize text-slate-700">{fmtDay(a.day)}</span>
                  <span className="flex items-center gap-2">
                    {fmtTime(a.checkIn)} → {a.checkOut ? fmtTime(a.checkOut) : '…'}
                    {a.late && <Badge className="bg-amber-100 text-amber-700">Retard</Badge>}
                    {a.livenessVerified && <ShieldCheck className="h-4 w-4 text-emerald-500" title="Gestes validés" />}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-slate-900">Mouvements récents</h2>
          {movements.length === 0 ? (
            <Empty>Aucun mouvement enregistré.</Empty>
          ) : (
            <ol className="relative space-y-4 border-l border-slate-200 pl-5 text-sm">
              {movements.map((m) => (
                <li key={m._id}>
                  <span className={`absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full ${m.authorized ? 'bg-indigo-500' : 'bg-red-500'}`} />
                  <p className="text-slate-700">
                    {m.fromZone || '—'} → <strong>{m.toZone}</strong> <span className="text-slate-400">({m.direction})</span>
                  </p>
                  <p className="text-xs text-slate-400">
                    {m.camera} · {fmtDateTime(m.at)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-slate-900">Alertes</h2>
          {alerts.length === 0 ? (
            <Empty>Aucune alerte.</Empty>
          ) : (
            <ul className="space-y-3 text-sm">
              {alerts.map((a) => (
                <li key={a._id} className="rounded-lg border border-slate-100 p-3">
                  <div className="mb-1 flex items-center justify-between">
                    <Badge className={SEVERITY_STYLES[a.severity]}>{ALERT_LABELS[a.type]}</Badge>
                    <span className="text-xs text-slate-400">{fmtDateTime(a.createdAt)}</span>
                  </div>
                  <p className="text-slate-700">{a.message}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
