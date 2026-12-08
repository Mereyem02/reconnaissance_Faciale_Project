import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Search, ScanFace, Pencil, Trash2 } from 'lucide-react';
import Header from '../components/Header';
import EmployeeModal from '../components/EmployeeModal';
import FaceEnrollment from '../components/FaceEnrollment';
import { Card, Spinner, ErrorBox, Avatar, Badge, Empty, Modal } from '../components/ui';
import { useFetch } from '../hooks/useFetch';
import { useRealtime } from '../hooks/useRealtime';
import { api, errorMessage } from '../lib/api';
import { STATUS_STYLES } from '../lib/format';

export default function Employees() {
  const { data, loading, error, reload } = useFetch('/employees', []);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null); // null | {} (new) | employee
  const [enrolling, setEnrolling] = useState(null);

  useRealtime({ 'employee:updated': reload, 'employee:deleted': reload });

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return (data || []).filter((e) => [e.name, e.matricule, e.department, e.position, e.email].some((v) => v?.toLowerCase().includes(q)));
  }, [data, query]);

  async function remove(e) {
    if (!window.confirm(`Supprimer ${e.name} ? Son historique de présence sera conservé.`)) return;
    try {
      await api.delete(`/employees/${e._id}`);
      toast.success('Employé supprimé');
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div>
      <Header
        title="Employés"
        subtitle={`${data?.length || 0} employé(s) · ${(data || []).filter((e) => e.enrolled).length} visage(s) enregistré(s)`}
        actions={
          <button onClick={() => setEditing({})} className="btn-primary flex items-center gap-2">
            <Plus className="h-4 w-4" /> Ajouter
          </button>
        }
      />

      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input className="input !pl-9" placeholder="Rechercher (nom, matricule, département…)" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {loading && !data?.length ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : filtered.length === 0 ? (
        <Card>
          <Empty>Aucun employé trouvé.</Empty>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((e) => (
            <Card key={e._id} className="p-5">
              <Link to={`/employees/${e._id}`} className="flex items-center gap-4">
                <Avatar name={e.name} photo={e.photo} size="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-900">{e.name}</p>
                  <p className="truncate text-sm text-slate-500">{e.position || '—'}</p>
                  <p className="text-xs text-slate-400">
                    {e.matricule} · {e.department || '—'}
                  </p>
                </div>
                <Badge className={STATUS_STYLES[e.status]}>{e.status}</Badge>
              </Link>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                {e.enrolled ? (
                  <Badge className="bg-emerald-50 text-emerald-700">
                    <ScanFace className="h-3 w-3" /> Visage enregistré
                  </Badge>
                ) : (
                  <Badge className="bg-amber-50 text-amber-700">Visage non enregistré</Badge>
                )}
                <div className="flex gap-1">
                  <IconButton title="Enregistrer le visage" onClick={() => setEnrolling(e)} icon={ScanFace} />
                  <IconButton title="Modifier" onClick={() => setEditing(e)} icon={Pencil} />
                  <IconButton title="Supprimer" onClick={() => remove(e)} icon={Trash2} danger />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {editing && (
        <EmployeeModal
          employee={editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            reload();
            if (!saved.enrolled) setEnrolling(saved);
          }}
        />
      )}
      {enrolling && (
        <Modal title={`Enregistrement du visage — ${enrolling.name}`} onClose={() => setEnrolling(null)}>
          <FaceEnrollment
            employee={enrolling}
            onDone={() => {
              reload();
              setTimeout(() => setEnrolling(null), 1200);
            }}
          />
        </Modal>
      )}
    </div>
  );
}

function IconButton({ icon: Icon, title, onClick, danger }) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`rounded-lg p-2 ${danger ? 'text-slate-400 hover:bg-red-50 hover:text-red-600' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
