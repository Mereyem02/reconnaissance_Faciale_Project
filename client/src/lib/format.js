export const fmtTime = (d) => (d ? new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '--:--');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
export const fmtDay = (key) =>
  new Date(`${key}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' });

export const ALERT_LABELS = {
  SPOOF_ATTEMPT: 'Tentative de fraude',
  UNKNOWN_FACE: 'Visage inconnu',
  UNAUTHORIZED_ZONE: 'Zone non autorisée',
  MULTIPLE_FACES: 'Plusieurs visages',
  DROWSINESS: 'Somnolence',
  MANUAL: 'Signalement manuel',
};

export const SEVERITY_STYLES = {
  critical: 'bg-red-100 text-red-700 ring-red-200',
  warning: 'bg-amber-100 text-amber-700 ring-amber-200',
  info: 'bg-sky-100 text-sky-700 ring-sky-200',
};

export const STATUS_STYLES = {
  Présent: 'bg-emerald-100 text-emerald-700',
  Absent: 'bg-slate-100 text-slate-600',
  Sorti: 'bg-indigo-100 text-indigo-700',
};
