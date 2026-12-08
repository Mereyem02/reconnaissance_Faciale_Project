import { useMemo, useState } from 'react';
import { CalendarCheck, Footprints, ShieldAlert } from 'lucide-react';
import Header from '../components/Header';
import FaceRecognition from '../components/FaceRecognition';
import { Card, Empty } from '../components/ui';
import { fmtTime } from '../lib/format';

const PRESETS = {
  'Entrée principale': 'Entrée, Hall, Sortie',
  Atelier: 'Atelier, Stock',
  Laboratoire: 'Laboratoire',
};
const SETTINGS_KEY = 'facetrack.camera';

const loadSettings = () => {
  try {
    return { camera: 'Entrée principale', zones: PRESETS['Entrée principale'], attendance: true, movement: true, security: true, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return { camera: 'Entrée principale', zones: PRESETS['Entrée principale'], attendance: true, movement: true, security: true };
  }
};

const KIND_STYLES = {
  attendance: 'bg-emerald-500',
  movement: 'bg-indigo-500',
  alert: 'bg-red-500',
  error: 'bg-red-300',
  info: 'bg-slate-400',
};

export default function LiveMonitoring() {
  const [settings, setSettings] = useState(loadSettings);
  const [log, setLog] = useState([]);

  const update = (patch) =>
    setSettings((s) => {
      const next = { ...s, ...patch };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      return next;
    });

  const zones = useMemo(
    () => settings.zones.split(',').map((z) => z.trim()).filter(Boolean),
    [settings.zones]
  );

  const toggle = (key, label, Icon) => (
    <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${settings[key] ? 'border-blue-200 bg-blue-50' : 'border-slate-200'}`}>
      <input type="checkbox" className="h-4 w-4 accent-blue-600" checked={settings[key]} onChange={(e) => update({ [key]: e.target.checked })} />
      <Icon className="h-4 w-4 text-slate-500" />
      {label}
    </label>
  );

  return (
    <div>
      <Header title="Surveillance en direct" subtitle="Détection, reconnaissance et suivi des visages en temps réel" />
      <div className="grid gap-6 2xl:grid-cols-3">
        <div className="2xl:col-span-2">
          <FaceRecognition
            camera={settings.camera}
            zones={zones}
            attendance={settings.attendance}
            movement={settings.movement}
            security={settings.security}
            onEvent={(e) => setLog((l) => [{ ...e, id: `${Date.now()}-${Math.random()}` }, ...l].slice(0, 60))}
          />
        </div>

        <div className="space-y-6">
          <Card className="space-y-4 p-5">
            <h2 className="font-semibold text-slate-900">Configuration de la caméra</h2>
            <label className="block">
              <span className="label">Emplacement</span>
              <input
                className="input"
                list="camera-presets"
                value={settings.camera}
                onChange={(e) => update({ camera: e.target.value, ...(PRESETS[e.target.value] ? { zones: PRESETS[e.target.value] } : {}) })}
              />
              <datalist id="camera-presets">
                {Object.keys(PRESETS).map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>
            <label className="block">
              <span className="label">Zones de l'image (de gauche à droite)</span>
              <input className="input" value={settings.zones} onChange={(e) => update({ zones: e.target.value })} />
              <span className="mt-1 block text-xs text-slate-400">Un passage d'une zone à l'autre est enregistré comme mouvement.</span>
            </label>
            <div className="grid gap-2">
              {toggle('attendance', 'Pointage avec vérification gestuelle', CalendarCheck)}
              {toggle('movement', 'Journal des mouvements', Footprints)}
              {toggle('security', 'Alertes (inconnus, fraude, somnolence)', ShieldAlert)}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-slate-900">Journal de la session</h2>
            {log.length === 0 ? (
              <Empty>Démarrez la caméra pour voir les événements.</Empty>
            ) : (
              <ul className="max-h-96 space-y-2 overflow-y-auto pr-1">
                {log.map((e) => (
                  <li key={e.id} className="flex gap-3 text-sm">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${KIND_STYLES[e.kind]}`} />
                    <span className="flex-1 text-slate-700">{e.text}</span>
                    <span className="text-xs text-slate-400">{fmtTime(e.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
