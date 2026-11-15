// Back-office : guichets des administrations actives et dossiers transmis (lecture seule, périmètre pays du compte).
import { useEffect, useState } from 'react';
import { ArrowLeft, FlaskConical, Landmark, LoaderCircle } from 'lucide-react';
import { request, setDemoRoute } from './api';
import { StateDesk } from './StateDesk';
import './agencyDesk.css';
import { STATE_DEMO_ROLES, stateDeskDemoRoute, type StateDemoRole } from './stateDeskDemo';
import { countryName } from './countries';
import { FILING_LABEL, deskCounts, type FilingStatus } from './stateDesk';

type DeskRow = { id: string; organization: string; country: string };
type FilingRow = { id: string; reference: string; status: FilingStatus; country: string; organization: string; businessName: string; transmittedAt: string; updatedAt: string; infoRequest: string | null; officialReference: string | null };
const day = (iso: string) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso));

export function AdminStateDesks() {
  const [desks, setDesks] = useState<DeskRow[] | null>(null);
  const [filings, setFilings] = useState<FilingRow[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([request<DeskRow[]>('/v2/admin/state-desk/desks', { fresh: true }), request<FilingRow[]>('/v2/admin/state-desk/filings', { fresh: true })])
      .then(([d, f]) => { setDesks(d); setFilings(f); }).catch(e => { setDesks([]); setError(e instanceof Error ? e.message : 'Chargement impossible.'); });
  }, []);
  const [demo, setDemo] = useState<StateDemoRole | null>(null);
  // Visite en mode test : la route locale est posée avant l'affichage du guichet, et retirée en quittant.
  const openDemo = (r: StateDemoRole) => { setDemoRoute(stateDeskDemoRoute(r)); setDemo(r); };
  const closeDemo = () => { setDemoRoute(null); setDemo(null); };
  useEffect(() => () => setDemoRoute(null), []);
  if (demo) return <div className="pv-box">
    <div className="gd-demo" role="status"><FlaskConical size={18} aria-hidden /><span><strong>Mode test</strong> · Dossiers d’exemple. Rien n’est enregistré et rien n’est envoyé.</span>
      <label className="c5-field">Voir le guichet comme<select className="c5-input" value={demo} onChange={e => openDemo(e.target.value as StateDemoRole)}>{STATE_DEMO_ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
      <button type="button" className="c5-btn secondary small" onClick={closeDemo}><ArrowLeft size={15} />Quitter le mode test</button></div>
    <StateDesk key={demo} />
  </div>;
  if (desks === null) return <p><LoaderCircle className="animate-spin" size={18} /> Chargement…</p>;
  const counts = deskCounts(filings);
  return <div className="pv-box">
    {error && <p role="alert" className="pv-error">{error}</p>}
    <section className="pv-item" style={{ display: 'grid', gap: 8 }}>
      <h3 style={{ margin: 0 }}><FlaskConical size={16} /> Voir le guichet comme un agent de l’État</h3>
      <p className="pv-note" style={{ margin: 0 }}>Visite en mode test, avec des dossiers d’exemple. Tu changes de rôle (agent, validateur, responsable). Rien n’est enregistré ni envoyé.</p>
      <span><button type="button" className="c5-btn small" onClick={() => openDemo('AGENT')}>Ouvrir le guichet de l’État en mode test</button></span>
    </section>
    <p className="pv-note">L’équipe transmet les dossiers validés en interne depuis la file des dossiers. Seule l’administration valide et délivre les documents officiels ; ce tableau est en lecture seule.</p>
    <h3><Landmark size={16} /> Administrations actives · {desks.length}</h3>
    {desks.length === 0 ? <p className="pv-note">Aucune administration n’a encore signé de convention. Elle apparaît ici dès que sa convention est contresignée dans « Partenaires ».</p>
      : <ul className="pv-list">{desks.map(d => <li key={d.id} className="pv-item"><strong>{d.organization}</strong> · {countryName(d.country)} · {filings.filter(f => f.organization === d.organization && f.country === d.country).length} dossier(s)</li>)}</ul>}
    <h3>Dossiers au guichet · {filings.length}</h3>
    <p className="pv-note">{(Object.keys(FILING_LABEL) as FilingStatus[]).map(s => `${FILING_LABEL[s]} : ${counts[s]}`).join(' · ')}</p>
    {filings.length > 0 && <ul className="pv-list">{filings.map(f => <li key={f.id} className="pv-item"><strong>{f.reference}</strong> · {f.businessName} · {f.organization} ({f.country}) · <span className="pv-status">{FILING_LABEL[f.status]}</span> · transmis le {day(f.transmittedAt)}
      {f.status === 'NEEDS_INFO' && f.infoRequest ? <> · demandé : {f.infoRequest}</> : null}{f.officialReference ? <> · n° {f.officialReference}</> : null}</li>)}</ul>}
  </div>;
}
