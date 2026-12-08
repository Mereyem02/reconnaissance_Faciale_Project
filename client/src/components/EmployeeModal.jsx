import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '../lib/api';
import { Modal } from './ui';

const EMPTY = { matricule: '', name: '', email: '', department: '', position: '', authorizedZones: '', riskLevel: 'Faible' };

export default function EmployeeModal({ employee, onClose, onSaved }) {
  const editing = Boolean(employee?._id);
  const [form, setForm] = useState(() =>
    editing ? { ...EMPTY, ...employee, authorizedZones: (employee.authorizedZones || []).join(', ') } : EMPTY
  );
  const [photo, setPhoto] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    const body = new FormData();
    for (const key of Object.keys(EMPTY)) body.append(key, form[key] ?? '');
    if (photo) body.append('photo', photo);
    try {
      const res = editing ? await api.put(`/employees/${employee._id}`, body) : await api.post('/employees', body);
      toast.success(editing ? 'Employé mis à jour' : 'Employé ajouté');
      onSaved(res.data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const field = (key, label, props = {}) => (
    <label className="block">
      <span className="label">{label}</span>
      <input className="input" value={form[key]} onChange={set(key)} {...props} />
    </label>
  );

  return (
    <Modal title={editing ? `Modifier ${employee.name}` : 'Nouvel employé'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {field('matricule', 'Matricule', { required: true, placeholder: 'LH-005' })}
          {field('name', 'Nom complet', { required: true })}
          {field('email', 'Email', { required: true, type: 'email' })}
          {field('department', 'Département')}
          {field('position', 'Poste')}
          <label className="block">
            <span className="label">Niveau de risque</span>
            <select className="input" value={form.riskLevel} onChange={set('riskLevel')}>
              <option>Faible</option>
              <option>Moyen</option>
              <option>Élevé</option>
            </select>
          </label>
        </div>
        {field('authorizedZones', 'Zones autorisées (séparées par des virgules, vide = toutes)', { placeholder: 'Entrée, Atelier, Sortie' })}
        <label className="block">
          <span className="label">Photo (JPEG/PNG, 3 Mo max)</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" className="input" onChange={(e) => setPhoto(e.target.files[0] || null)} />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Annuler
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
