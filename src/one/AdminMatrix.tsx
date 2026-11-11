// V5.1 § 10 — back-office view of the country × service × channel matrix (versioned, read-only).
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { CHANNELS, CHANNEL_STATE_LABEL, SERVICES, SERVICE_STATE_LABEL, type MatrixRow } from './capabilityMatrix';
import { downloadCsv } from './downloadCsv';

const tone = (s: string) => s === 'VALIDATED' || s === 'ACTIVE' ? '' : s === 'UNAVAILABLE' || s === 'NONE' ? 'muted' : 'warm';

export function AdminMatrix() {
  const [m, setM] = useState<{ version: string; rows: MatrixRow[] } | null>(null);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState('');
  useEffect(() => { request<{ version: string; rows: MatrixRow[] }>('/v2/admin/matrix').then(setM).catch(e => setErr(e instanceof Error ? e.message : 'Tableau indisponible.')); }, []);
  if (err) return <div className="one-r-error" role="alert">{err}</div>;
  if (!m) return <p className="c5-note">{L('Chargement…')}</p>;
  const rows = m.rows.filter(r => !filter || `${r.name} ${r.code}`.toLowerCase().includes(filter.toLowerCase()));
  return <section className="c5-panel">
    <div className="c5-panel-head"><div><h2 className="c5-panel-title">{L('Pays × services × canaux')}</h2><p className="c5-note">{m.version} · {L('Aucun dépôt automatique : le dépôt est fait par l’équipe, sous mandat. WhatsApp reste en démonstration tant qu’aucun message réel n’a été traité.')}</p></div>
      <button type="button" className="c5-btn secondary small" onClick={() => void downloadCsv('matrix').catch(e => setErr(e.message))}><Download size={14} />{L('Exporter en CSV')}</button></div>
    <input className="c5-input" type="search" placeholder={L('Filtrer un pays')} value={filter} onChange={e => setFilter(e.target.value)} aria-label={L('Filtrer un pays')} />
    <div className="c5-table-wrap"><table className="c5-table c5-matrix">
      <thead><tr><th>{L('Pays')}</th>{SERVICES.map(([k, l]) => <th key={k}>{L(l)}</th>)}{CHANNELS.map(([k, l]) => <th key={k}>{L(l)}</th>)}</tr></thead>
      <tbody>{rows.map(r => <tr key={r.code}><td><strong>{r.name}</strong><small className="c5-td-sub">{r.legalBase === 'OHADA' ? 'OHADA' : L('Droit national')} · {L(r.tier === 'EXECUTION' ? 'Exécution' : r.tier === 'ACCOMPAGNEMENT' ? 'Accompagnement' : 'Information')}</small></td>
        {SERVICES.map(([k]) => <td key={k}><span className={`c5-badge ${tone(r.services[k])}`}>{L(SERVICE_STATE_LABEL[r.services[k]])}</span></td>)}
        {CHANNELS.map(([k]) => <td key={k}><span className={`c5-badge ${tone(r.channels[k])}`}>{L(CHANNEL_STATE_LABEL[r.channels[k]])}</span></td>)}</tr>)}</tbody>
    </table></div>
  </section>;
}
