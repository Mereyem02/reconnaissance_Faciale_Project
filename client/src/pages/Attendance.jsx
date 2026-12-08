import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LogOut, ShieldCheck } from 'lucide-react';
import Header from '../components/Header';
import { Card, Spinner, ErrorBox, Avatar, Badge, Empty } from '../components/ui';
import { useFetch } from '../hooks/useFetch';
import { useRealtime } from '../hooks/useRealtime';
import { api, errorMessage } from '../lib/api';
import { fmtTime } from '../lib/format';

export default function Attendance() {
  const { data, loading, error, reload } = useFetch('/attendance/today');
  const [filter, setFilter] = useState('all');

  useRealtime({ 'attendance:new': reload, 'attendance:updated': reload, 'employee:updated': reload });

  async function checkOut(employeeId) {
    try {
      await api.post('/attendance/check-out', { employeeId });
      toast.success('Sortie enregistrée');
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const rows = data.rows.filter((r) => (filter === 'present' ? r.attendance : filter === 'absent' ? !r.attendance : true));
  const tab = (key, label, count) => (
    <button
      onClick={() => setFilter(key)}
      className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filter === key ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
    >
      {label} <span className="opacity-70">({count})</span>
    </button>
  );

  return (
    <div>
      <Header
        title="Présences du jour"
        subtitle={`${data.present} présent(s) · ${data.absent} absent(s) · ${data.late} retard(s)`}
        actions={
          <>
            {tab('all', 'Tous', data.rows.length)}
            {tab('present', 'Présents', data.present)}
            {tab('absent', 'Absents', data.absent)}
          </>
        }
      />
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <Empty>Aucun employé dans cette catégorie.</Empty>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Employé</th>
                <th className="px-5 py-3">Arrivée</th>
                <th className="px-5 py-3">Sortie</th>
                <th className="px-5 py-3">Vérification</th>
                <th className="px-5 py-3">Dernière zone</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ employee: e, attendance: a }) => (
                <tr key={e._id} className="hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <Link to={`/employees/${e._id}`} className="flex items-center gap-3">
                      <Avatar name={e.name} photo={e.photo} size="h-9 w-9" />
                      <div>
                        <p className="font-medium text-slate-800">{e.name}</p>
                        <p className="text-xs text-slate-400">{e.matricule} · {e.department}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-5 py-3">
                    {a ? (
                      <span className="flex items-center gap-2">
                        {fmtTime(a.checkIn)}
                        {a.late && <Badge className="bg-amber-100 text-amber-700">Retard</Badge>}
                      </span>
                    ) : (
                      <Badge className="bg-slate-100 text-slate-500">Absent</Badge>
                    )}
                  </td>
                  <td className="px-5 py-3">{a?.checkOut ? fmtTime(a.checkOut) : '—'}</td>
                  <td className="px-5 py-3">
                    {a?.livenessVerified && (
                      <span className="flex items-center gap-1 text-emerald-600" title={(a.livenessChallenge || []).join(' → ')}>
                        <ShieldCheck className="h-4 w-4" /> Gestes validés
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-slate-500">{e.lastZone || '—'}</td>
                  <td className="px-5 py-3 text-right">
                    {a && !a.checkOut && (
                      <button onClick={() => checkOut(e._id)} className="btn-secondary !px-3 !py-1 text-xs">
                        <LogOut className="mr-1 inline h-3 w-3" /> Sortie
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
