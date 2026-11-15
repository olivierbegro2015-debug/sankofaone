// Dossiers du guichet : recherche côté serveur sur tous les dossiers autorisés, filtres, pages et export selon le rôle.
import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Download, LoaderCircle, Search, UserPlus } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import { C5Head } from '../v5/Shell';
import { FLOW, flowLabel } from './flow';
import { SECTORS } from './census';
import { RISKS } from './followup';
import { errorText, saveCsv, type CensusPage, type DeskProfile, type UnitRow } from './types';

type Filters = { q: string; status: string; regionId: string; siteId: string; campaignId: string; cohortId: string; teamId: string; sector: string; abandoned: boolean; duplicates: boolean };
const EMPTY: Filters = { q: '', status: '', regionId: '', siteId: '', campaignId: '', cohortId: '', teamId: '', sector: '', abandoned: false, duplicates: false };

export function DeskCensusList({ profile, units, onOpen, onNew }: { profile: DeskProfile; units: UnitRow[]; onOpen: (id: string) => void; onNew: () => void }) {
  const [f, setF] = useState<Filters>(EMPTY);
  const [typed, setTyped] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CensusPage | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const body = useCallback((p: number) => ({ page: p, pageSize: 25, q: f.q, status: f.status || undefined, regionId: f.regionId || undefined, siteId: f.siteId || undefined, campaignId: f.campaignId || undefined, cohortId: f.cohortId || undefined, teamId: f.teamId || undefined, sector: f.sector || undefined, abandoned: f.abandoned || undefined, duplicates: f.duplicates || undefined }), [f]);
  useEffect(() => {
    let live = true;
    setBusy(true);
    request<CensusPage>('/v2/desk/census', { fresh: true, body: JSON.stringify(body(page)) })
      .then(d => { if (live) { setData(d); setError(''); } })
      .catch(e => { if (live) { setError(errorText(e, L('Chargement impossible.'))); setData(d => d ?? { page: 1, pageSize: 25, total: 0, counters: {}, items: [] }); } })
      .finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [body, page]);
  const set = (patch: Partial<Filters>) => { setF(p => ({ ...p, ...patch })); setPage(1); };
  const regions = units.filter(u => u.kind === 'REGION'), sites = units.filter(u => u.kind === 'SITE' && (!f.regionId || u.parentId === f.regionId)), campaigns = units.filter(u => u.kind === 'CAMPAIGN'), cohorts = units.filter(u => u.kind === 'COHORT' && u.parentId === f.campaignId), teams = units.filter(u => u.kind === 'TEAM');
  const unitName = (id: string | null) => units.find(u => u.id === id)?.name ?? '';
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const all = data ? Object.values(data.counters).reduce((s, n) => s + n, 0) : 0;
  async function exportList() {
    try { const r = await request<{ name: string; csv: string }>('/v2/desk/export', { fresh: true, body: JSON.stringify({ kind: 'dossiers', regionId: f.regionId || undefined, siteId: f.siteId || undefined, campaignId: f.campaignId || undefined, cohortId: f.cohortId || undefined, teamId: f.teamId || undefined }) }); saveCsv(r.name, r.csv); }
    catch (e) { setError(errorText(e, L('Export impossible.'))); }
  }
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L(profile.scope === 'OWN' ? 'Mes dossiers' : 'Dossiers du guichet')} sub={L(profile.scope === 'OWN' ? 'Les entrepreneurs que tu as recensés ou qui te sont confiés.' : 'Tous les dossiers de ton périmètre, pas seulement les plus récents.')} />
    <div className="c5-actions">
      {profile.actions.includes('census.create') && <button type="button" className="c5-btn" onClick={onNew}><UserPlus size={16} />{L('+ Recenser un entrepreneur')}</button>}
      {profile.actions.includes('export') && <button type="button" className="c5-btn secondary" onClick={() => void exportList()}><Download size={15} />{L('Exporter (tableau)')}</button>}
    </div>
    <form className="gd-inline" onSubmit={e => { e.preventDefault(); set({ q: typed.trim() }); }}>
      <label className="c5-field"><span><Search size={13} /> {L('Chercher : nom, référence, téléphone, activité, commune')}</span><input className="c5-input" value={typed} maxLength={60} onChange={e => setTyped(e.target.value)} /></label>
      <button className="c5-btn secondary" type="submit">{L('Chercher')}</button>
    </form>
    <div className="gd-counters" role="group" aria-label={L('Filtrer par étape')}>
      <button type="button" className={!f.status ? 'on' : ''} onClick={() => set({ status: '' })}>{L('Toutes les étapes')} · {all}</button>
      {FLOW.filter(s => (data?.counters[s.id] ?? 0) > 0 || f.status === s.id).map(s => <button key={s.id} type="button" className={f.status === s.id ? 'on' : ''} onClick={() => set({ status: s.id })}>{L(s.label)} · {data?.counters[s.id] ?? 0}</button>)}
    </div>
    <div className="gd-grid">
      {profile.scope === 'ALL' && regions.length > 0 && <label className="c5-field">{L('Région')}<select className="c5-input" value={f.regionId} onChange={e => set({ regionId: e.target.value, siteId: '' })}><option value="">{L('Toutes')}</option>{regions.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
      {profile.scope !== 'SITE' && profile.scope !== 'OWN' && sites.length > 0 && <label className="c5-field">{L('Site')}<select className="c5-input" value={f.siteId} onChange={e => set({ siteId: e.target.value })}><option value="">{L('Tous')}</option>{sites.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
      {campaigns.length > 0 && <label className="c5-field">{L('Campagne')}<select className="c5-input" value={f.campaignId} onChange={e => set({ campaignId: e.target.value, cohortId: '' })}><option value="">{L('Toutes')}</option>{campaigns.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
      {cohorts.length > 0 && <label className="c5-field">{L('Groupe de bénéficiaires')}<select className="c5-input" value={f.cohortId} onChange={e => set({ cohortId: e.target.value })}><option value="">{L('Tous')}</option>{cohorts.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
      {teams.length > 0 && profile.scope !== 'OWN' && <label className="c5-field">{L('Équipe')}<select className="c5-input" value={f.teamId} onChange={e => set({ teamId: e.target.value })}><option value="">{L('Toutes')}</option>{teams.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
      <label className="c5-field">{L('Secteur')}<select className="c5-input" value={f.sector} onChange={e => set({ sector: e.target.value })}><option value="">{L('Tous')}</option>{SECTORS.map(s => <option key={s.id} value={s.id}>{L(s.label)}</option>)}</select></label>
    </div>
    <div className="gd-counters">
      <button type="button" className={f.duplicates ? 'on' : ''} aria-pressed={f.duplicates} onClick={() => set({ duplicates: !f.duplicates })}>{L('Doublons possibles')}</button>
      <button type="button" className={f.abandoned ? 'on' : ''} aria-pressed={f.abandoned} onClick={() => set({ abandoned: !f.abandoned })}>{L('Dossiers arrêtés')}</button>
    </div>
    {error && <p role="alert" className="gd-error">{error}</p>}
    {!data ? <p role="status"><LoaderCircle className="animate-spin" size={18} /> {L('Chargement…')}</p>
      : data.items.length === 0 ? <section className="c5-panel"><p className="gd-note">{L(f.q || f.status || f.abandoned || f.duplicates ? 'Aucun dossier ne correspond.' : 'Aucun entrepreneur recensé pour le moment.')}</p></section>
      : <ul className="gd-list" aria-busy={busy}>{data.items.map(i => <li key={i.id} className="gd-item">
        <div><strong>{i.name} <small>· {i.reference}</small></strong><small>{i.trade} · {i.commune} · {i.city}{profile.scope !== 'OWN' && i.agentName ? ` · ${L('Agent')} : ${i.agentName}` : ''}{i.siteId ? ` · ${unitName(i.siteId)}` : ''}</small></div>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {i.late && <span className="c5-badge warm"><AlertTriangle size={12} /> {L('En retard')}</span>}
          {i.risks.length > 0 && <span className="c5-badge warm" title={i.risks.map(r => L(RISKS[r])).join(' · ')}><AlertTriangle size={12} /> {L('Risque')} : {L(RISKS[i.risks[0]!])}{i.risks.length > 1 ? ` +${i.risks.length - 1}` : ''}</span>}
          {i.duplicateSuspects > 0 && !i.duplicateOf && <span className="c5-badge warm">{L('Doublon possible')}</span>}
          {i.duplicateOf && <span className="c5-badge">{L('Doublon')}</span>}
          {i.abandoned && <span className="c5-badge">{L('Arrêté')}</span>}
          <span className={`c5-badge ${['IMMATRICULATION_CONFIRMEE', 'DOCUMENTS_REMIS', 'ACCOMPAGNEMENT_ACTIF'].includes(i.status) ? 'accent' : 'warm'}`}>{L(flowLabel(i.status))}</span>
          <button type="button" className="c5-btn secondary small" onClick={() => onOpen(i.id)}>{L('Ouvrir')} →</button>
        </span>
      </li>)}</ul>}
    {data && data.total > data.pageSize && <div className="c5-actions" role="navigation" aria-label={L('Pages')}>
      <button type="button" className="c5-btn secondary small" disabled={page <= 1 || busy} onClick={() => setPage(page - 1)}><ChevronLeft size={15} />{L('Précédent')}</button>
      <span className="gd-note">{L('Page')} {page} / {pages} · {data.total} {L('dossiers')}</span>
      <button type="button" className="c5-btn secondary small" disabled={page >= pages || busy} onClick={() => setPage(page + 1)}>{L('Suivant')}<ChevronRight size={15} /></button>
    </div>}
  </>;
}
