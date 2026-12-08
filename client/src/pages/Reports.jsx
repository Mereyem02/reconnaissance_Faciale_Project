import { useEffect, useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import Header from '../components/Header';
import { Card, Spinner, ErrorBox, Empty } from '../components/ui';
import { api, errorMessage } from '../lib/api';

const isoDay = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function workingDays(from, to) {
  let n = 0;
  for (let d = new Date(`${from}T12:00:00`); d <= new Date(`${to}T12:00:00`); d.setDate(d.getDate() + 1)) {
    if (d.getDay() !== 0) n += 1; // Monday–Saturday
  }
  return n;
}

const avgTime = (dates) => {
  if (!dates.length) return '—';
  const mins = dates.reduce((s, d) => s + d.getHours() * 60 + d.getMinutes(), 0) / dates.length;
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(Math.round(mins % 60)).padStart(2, '0')}`;
};

export default function Reports() {
  const [from, setFrom] = useState(() => isoDay(new Date(Date.now() - 6 * 86400000)));
  const [to, setTo] = useState(() => isoDay(new Date()));
  const [state, setState] = useState({ loading: true, error: null, employees: [], records: [] });

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.all([api.get('/employees'), api.get('/attendance', { params: { from, to } })])
      .then(([e, a]) => !cancelled && setState({ loading: false, error: null, employees: e.data, records: a.data }))
      .catch((err) => !cancelled && setState((s) => ({ ...s, loading: false, error: errorMessage(err) })));
    return () => {
      cancelled = true;
    };
  }, [from, to]);

  const days = workingDays(from, to);
  const rows = useMemo(
    () =>
      state.employees.map((e) => {
        const recs = state.records.filter((r) => String(r.employee?._id) === String(e._id));
        const present = recs.length;
        return {
          id: e._id,
          matricule: e.matricule,
          name: e.name,
          department: e.department || '—',
          present,
          absent: Math.max(0, days - present),
          late: recs.filter((r) => r.late).length,
          rate: days ? Math.round((present / days) * 100) : 0,
          avgIn: avgTime(recs.map((r) => new Date(r.checkIn))),
        };
      }),
    [state, days]
  );

  const columns = ['Matricule', 'Nom', 'Département', 'Jours présents', 'Absences', 'Retards', 'Taux', 'Arrivée moy.'];
  const toArray = (r) => [r.matricule, r.name, r.department, r.present, r.absent, r.late, `${r.rate}%`, r.avgIn];

  async function exportPdf() {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Rapport de présence', 14, 18);
    doc.setFontSize(10);
    doc.text(`Période : ${from} au ${to} (${days} jours ouvrés)`, 14, 26);
    autoTable(doc, { startY: 32, head: [columns], body: rows.map(toArray), styles: { fontSize: 9 }, headStyles: { fillColor: [37, 99, 235] } });
    doc.save(`presence_${from}_${to}.pdf`);
  }

  function exportCsv() {
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [columns, ...rows.map(toArray)].map((r) => r.map(esc).join(';')).join('\n');
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `presence_${from}_${to}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <Header
        title="Rapports"
        subtitle={`${days} jour(s) ouvré(s) sur la période`}
        actions={
          <>
            <input type="date" className="input !w-auto" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            <input type="date" className="input !w-auto" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
            <button onClick={exportCsv} disabled={!rows.length} className="btn-secondary flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4" /> CSV
            </button>
            <button onClick={exportPdf} disabled={!rows.length} className="btn-primary flex items-center gap-2">
              <FileDown className="h-4 w-4" /> PDF
            </button>
          </>
        }
      />
      {state.loading ? (
        <Spinner />
      ) : state.error ? (
        <ErrorBox message={state.error} />
      ) : rows.length === 0 ? (
        <Card>
          <Empty>Aucune donnée.</Empty>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="mb-4 font-semibold text-slate-900">Taux de présence par employé</h2>
            <div className="h-72">
              <ResponsiveContainer>
                <BarChart data={rows}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => `${v}%`} />
                  <Bar dataKey="rate" name="Présence" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  {columns.map((c) => (
                    <th key={c} className="px-5 py-3">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    {toArray(r).map((v, i) => (
                      <td key={i} className="px-5 py-3 text-slate-700">
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </div>
  );
}
