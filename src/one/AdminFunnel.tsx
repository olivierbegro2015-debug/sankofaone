// V5.1 § 12 — management funnel (staff only): informal → formalised → active, per country, channel and intent.
// Figures come from funnelReport (funnel.ts): tests excluded, PENDING ≠ paid, APPROVED ≠ registered.
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { downloadCsv } from './downloadCsv';
import { request } from './api';
import { L } from './appI18n';
import { countryName } from './countries';
import type { FunnelReport } from './funnel';

const INTENT_LABEL: Record<string, string> = { ALREADY_OPERATING: 'J’exerce déjà', NEW_ACTIVITY: 'Créer une activité', ALREADY_REGISTERED: 'Déjà enregistrée', 'non renseigné': 'Non renseigné' };
const CHANNEL_LABEL: Record<string, string> = { web: 'Web', mobile: 'Mobile', whatsapp: 'WhatsApp', partner: 'Partenaire', 'non renseigné': 'Non renseigné' };

export function AdminFunnel() {
  const [r, setR] = useState<FunnelReport | null>(null); const [err, setErr] = useState('');
  useEffect(() => { request<FunnelReport>('/v2/admin/funnel').then(setR).catch(e => setErr(e instanceof Error ? e.message : L('Entonnoir indisponible.'))); }, []);
  if (err) return <div className="one-r-error" role="alert">{err}</div>;
  if (!r) return <p className="c5-note">{L('Chargement…')}</p>;
  const max = Math.max(1, ...r.stages.map(s => s.count));
  return <>
    <section className="c5-panel">
      <div className="c5-panel-head"><h2 className="c5-panel-title">{L('Entonnoir informel → formalisé → actif')}</h2><button type="button" className="c5-btn secondary small" onClick={() => void downloadCsv('funnel').catch(e => setErr(e.message))}><Download size={14} />{L('Exporter en CSV')}</button></div>
      <ul className="adb-bars">{r.stages.map(s => <li key={s.id}><span>{L(s.label)}</span><i style={{ width: `${(s.count / max) * 100}%` }} /><b>{s.count}</b></li>)}</ul>
      <p className="c5-note">{L('Données réelles uniquement')} · {r.excludedTests} {L('lignes de test exclues')} · {r.version}</p>
    </section>
    <div className="c5-cards c5-counters">{r.rates.map(x => <div key={x.id} className="c5-card c5-counter"><span>{L(x.label)}</span><strong>{x.value === null ? '—' : `${x.value} %`}</strong></div>)}</div>
    <div className="c5-split">
      <section className="c5-panel"><h2 className="c5-panel-title">{L('Par intention')}</h2>
        <div className="c5-rows">{r.byIntent.map(x => <div key={x.key} className="c5-row"><span>{L(INTENT_LABEL[x.key] ?? x.key)}</span><span>{x.selected} {L('choix')} · {x.businesses} {L('activités')}</span></div>)}</div></section>
      <section className="c5-panel"><h2 className="c5-panel-title">{L('Par canal')}</h2>
        <div className="c5-rows">{r.byChannel.map(x => <div key={x.key} className="c5-row"><span>{L(CHANNEL_LABEL[x.key] ?? x.key)}</span><span>{x.diagnostics} {L('diagnostics')} · {x.businesses} {L('activités')}</span></div>)}</div></section>
    </div>
    <section className="c5-panel"><h2 className="c5-panel-title">{L('Par pays')}</h2>
      {!r.byCountry.length ? <p className="c5-note">{L('Aucune donnée pour le moment.')}</p> : <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>{L('Pays')}</th><th>{L('Diagnostics')}</th><th>{L('Activités')}</th><th>{L('Dossiers')}</th><th>{L('Payés')}</th><th>{L('Immatriculés')}</th></tr></thead>
        <tbody>{r.byCountry.map(c => <tr key={c.key}><td>{countryName(c.key)}</td><td>{c.diagnostics}</td><td>{c.businesses}</td><td>{c.dossiers}</td><td>{c.paid}</td><td>{c.registered}</td></tr>)}</tbody>
      </table></div>}
    </section>
  </>;
}
