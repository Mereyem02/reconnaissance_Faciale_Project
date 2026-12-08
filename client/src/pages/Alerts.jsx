import { useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2 } from 'lucide-react';
import Header from '../components/Header';
import { Card, Spinner, ErrorBox, Avatar, Badge, Empty, Modal } from '../components/ui';
import { useFetch } from '../hooks/useFetch';
import { useRealtime } from '../hooks/useRealtime';
import { api, errorMessage } from '../lib/api';
import { fmtDateTime, ALERT_LABELS, SEVERITY_STYLES } from '../lib/format';

export default function Alerts() {
  const [status, setStatus] = useState('false');
  const [type, setType] = useState('');
  const query = new URLSearchParams({ limit: '200', ...(status ? { resolved: status } : {}), ...(type ? { type } : {}) });
  const { data, loading, error, reload, setData } = useFetch(`/alerts?${query}`, []);
  const [preview, setPreview] = useState(null);

  useRealtime({ 'alert:new': reload });

  async function resolve(a) {
    try {
      await api.patch(`/alerts/${a._id}/resolve`);
      toast.success('Alerte traitée');
      setData((list) => (status === 'false' ? list.filter((x) => x._id !== a._id) : list.map((x) => (x._id === a._id ? { ...x, resolved: true } : x))));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div>
      <Header
        title="Alertes de sécurité"
        subtitle="Fraudes au pointage, visages inconnus, accès non autorisés"
        actions={
          <>
            <select className="input !w-auto" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Tous les types</option>
              {Object.entries(ALERT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="false">Non traitées</option>
              <option value="true">Traitées</option>
              <option value="">Toutes</option>
            </select>
          </>
        }
      />
      <Card className="overflow-hidden">
        {loading && !data?.length ? (
          <Spinner />
        ) : error ? (
          <div className="p-4">
            <ErrorBox message={error} onRetry={reload} />
          </div>
        ) : data.length === 0 ? (
          <Empty>Aucune alerte.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.map((a) => (
              <li key={a._id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                {a.snapshot ? (
                  <button onClick={() => setPreview(a)} className="!p-0" aria-label="Voir la capture">
                    <img src={a.snapshot} alt="Capture" className="h-14 w-20 rounded-lg object-cover ring-1 ring-slate-200" />
                  </button>
                ) : (
                  <Avatar name={a.employee?.name || '?'} photo={a.employee?.photo} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Badge className={SEVERITY_STYLES[a.severity]}>{ALERT_LABELS[a.type]}</Badge>
                    {a.resolved && <Badge className="bg-emerald-50 text-emerald-700">Traitée</Badge>}
                  </div>
                  <p className="text-sm text-slate-800">{a.message}</p>
                  <p className="text-xs text-slate-400">
                    {a.camera || '—'}
                    {a.zone ? ` · ${a.zone}` : ''} · {fmtDateTime(a.createdAt)}
                  </p>
                </div>
                {!a.resolved && (
                  <button onClick={() => resolve(a)} className="btn-secondary flex items-center gap-1 !py-1.5 text-sm">
                    <CheckCircle2 className="h-4 w-4" /> Traiter
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      {preview && (
        <Modal title={ALERT_LABELS[preview.type]} onClose={() => setPreview(null)}>
          <img src={preview.snapshot} alt="Capture" className="w-full rounded-xl" />
          <p className="mt-3 text-sm text-slate-600">{preview.message}</p>
        </Modal>
      )}
    </div>
  );
}
