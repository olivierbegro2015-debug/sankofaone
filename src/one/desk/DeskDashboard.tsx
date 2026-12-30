// Tableau de bord du guichet (national, régional ou site selon le rôle) : chiffres calculés par deskIndicators,
// les mêmes que l'export ; aucune donnée personnelle.
import { useEffect, useState } from 'react';
import { BarChart3, Download, LoaderCircle } from 'lucide-react';
import { request } from '../api';
import { SeriesCard } from '../DataAnalysisCharts';
import '../dataAnalysis.css';
import { useServerFn } from '@tanstack/react-start';
import { INCOME_BANDS } from '../selfCensus';
import '../censusTerms';
import { OTHER_GROUPS } from '../selfCensus';
import { listSelfCensusForDesk, markSelfCensusCallback, assignSelfCensusCallback, type SelfCensusDesk } from '../selfCensus.functions';
import { callbackOverdue } from '../censusCallback';
import '../lotBTerms';
import { L } from '../appI18n';
import { fcfa } from '../money';
import { C5Head } from '../v5/Shell';
import { FLOW } from './flow';
import { ABANDON_REASONS, SECTORS } from './census';
import { errorText, saveCsv, type DeskProfile, type StatsView, type UnitRow } from './types';

export function DeskDashboard({ profile, units }: { profile: DeskProfile; units: UnitRow[] }) {
  const [regionId, setRegionId] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [cohortId, setCohortId] = useState('');
  const [teamId, setTeamId] = useState('');
  const filters = { regionId: regionId || undefined, campaignId: campaignId || undefined, cohortId: cohortId || undefined, teamId: teamId || undefined };
  const [view, setView] = useState<StatsView | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    setView(null);
    setError('');
    request<StatsView>('/v2/desk/stats', { fresh: true, body: JSON.stringify(filters) })
      .then(v => { if (live) { setView(v); setError(''); } }).catch(e => { if (live) setError(errorText(e, L('Chargement impossible.'))); });
    return () => { live = false; };
  }, [regionId, campaignId, cohortId, teamId, retry]); // eslint-disable-line react-hooks/exhaustive-deps -- filters derive from these
  async function exportStats() {
    try { const r = await request<{ name: string; csv: string }>('/v2/desk/export', { fresh: true, body: JSON.stringify({ kind: 'stats', ...filters }) }); saveCsv(r.name, r.csv); }
    catch (e) { setError(errorText(e, L('Export impossible.'))); }
  }
  const title = profile.scope === 'ALL' ? 'Pilotage national' : profile.scope === 'REGION' ? 'Pilotage de ma région' : 'Pilotage de mon site';
  const k = view?.indicators;
  const name = (id: string, kind: 'unit' | 'agent') => !id ? L(kind === 'unit' ? 'Non rattaché' : '—') : kind === 'unit' ? view?.names.units[id] ?? id : view?.names.agents[id] ?? L('Agent');
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L(title)} sub={view ? `${L('Chiffres du')} ${new Date(view.generatedAt).toLocaleString('fr-FR')}` : undefined} />
    <div className="gd-inline">
      {profile.scope === 'ALL' && units.some(u => u.kind === 'REGION') && <label className="c5-field">{L('Région')}<select className="c5-input" value={regionId} onChange={e => setRegionId(e.target.value)}><option value="">{L('Toutes')}</option>{units.filter(u => u.kind === 'REGION').map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
      {units.some(u => u.kind === 'CAMPAIGN') && <label className="c5-field">{L('Campagne')}<select className="c5-input" value={campaignId} onChange={e => { setCampaignId(e.target.value); setCohortId(''); }}><option value="">{L('Toutes')}</option>{units.filter(u => u.kind === 'CAMPAIGN').map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
      {campaignId && units.some(u => u.kind === 'COHORT' && u.parentId === campaignId) && <label className="c5-field">{L('Groupe de bénéficiaires')}<select className="c5-input" value={cohortId} onChange={e => setCohortId(e.target.value)}><option value="">{L('Tous')}</option>{units.filter(u => u.kind === 'COHORT' && u.parentId === campaignId).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
      {units.some(u => u.kind === 'TEAM') && <label className="c5-field">{L('Équipe')}<select className="c5-input" value={teamId} onChange={e => setTeamId(e.target.value)}><option value="">{L('Toutes')}</option>{units.filter(u => u.kind === 'TEAM').map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
      {profile.actions.includes('export') && <button type="button" className="c5-btn secondary" onClick={() => void exportStats()}><Download size={15} />{L('Exporter les chiffres')}</button>}
    </div>
    {error && <p role="alert" className="gd-error">{error}</p>}
    {error && !view && <button type="button" className="c5-btn secondary small" onClick={() => setRetry(n => n + 1)}>{L('Réessayer')}</button>}
    {!k ? !error && <p role="status"><LoaderCircle className="animate-spin" size={18} /> {L('Calcul des chiffres…')}</p> : <>
      <div className="gd-kpis">
        <Kpi label="Entrepreneurs recensés" value={k.census} />
        <Kpi label="Activités informelles" value={k.informal} />
        <Kpi label="Dossiers ouverts" value={k.opened} />
        <Kpi label="Dossiers incomplets" value={k.incomplete} />
        <Kpi label="Dossiers déposés" value={k.transmitted} />
        <Kpi label="Entreprises immatriculées" value={k.registered} />
        <Kpi label="Taux de transformation" value={`${k.conversionPercent} %`} />
        <Kpi label="Dossiers en retard" value={k.late} warn={k.late > 0} />
      </div>
      {k.trend && <div className="da-grid"><SeriesCard title="Recensements par mois" series={k.trend.census} /><SeriesCard title="Dossiers ouverts par mois" series={k.trend.opened} /><SeriesCard title="Immatriculations par mois" series={k.trend.registered} /><SeriesCard title="Abandons par mois" series={k.trend.abandoned} /></div>}
      <section className="c5-panel" style={{ display: 'grid', gap: 8 }}><h2 className="c5-panel-title"><BarChart3 size={17} /> {L('Dossiers par étape')}</h2>
        <ul className="gd-bars">{FLOW.map(f => { const n = k.byStatus[f.id]; const max = Math.max(1, ...Object.values(k.byStatus)); return <li key={f.id}><span>{L(f.label)}</span><i style={{ width: `${(n / max) * 100}%` }} /><b>{n}</b></li>; })}</ul>
      </section>
      <section className="c5-panel" style={{ display: 'grid', gap: 8 }}><h2 className="c5-panel-title">{L('Délais moyens entre étapes')}</h2>
        <ul className="gd-docs">{k.delays.map(d => <li key={d.label}><span>{L(d.label)}</span><small>{d.averageDays === null ? L('pas encore de donnée') : `${d.averageDays} ${L('jour(s)')} · ${d.dossiers} ${L('dossier(s)')}`}</small></li>)}</ul>
      </section>
      <section className="c5-panel" style={{ display: 'grid', gap: 8 }}><h2 className="c5-panel-title">{L('Montants')}</h2>
        <ul className="gd-docs">
          <li><span>{L('Pris en charge par l’agence')}</span><strong>{fcfa(k.amounts.agencyFinanced)}</strong></li>
          <li><span>{L('Engagé par l’agence (à régler)')}</span><span>{fcfa(k.amounts.agencyEngaged)}</span></li>
          <li><span>{L('Justifié par l’agence (réglé)')}</span><span>{fcfa(k.amounts.agencyJustified)}</span></li>
          <li><span>{L('Payé par les entrepreneurs')}</span><span>{fcfa(k.amounts.entrepreneurPaid)}</span></li>
          <li><span>{L('Restant dû par les entrepreneurs')}</span><span>{fcfa(k.amounts.entrepreneurDue)}</span></li>
          <li><span>{L('Exonéré par la convention')}</span><span>{fcfa(k.amounts.waived)}</span></li>
          <li><span>{L('Coût moyen par dossier ouvert')}</span><span>{fcfa(k.amounts.averageCost)}</span></li>
        </ul>
      </section>
      <div className="gd-grid">
        <Groups title="Par région" rows={k.byRegion.map(g => ({ ...g, label: name(g.key, 'unit') }))} />
        <Groups title="Par site" rows={k.bySite.map(g => ({ ...g, label: name(g.key, 'unit') }))} />
        <Groups title="Par secteur" rows={k.bySector.map(g => ({ ...g, label: L(SECTORS.find(s => s.id === g.key)?.label ?? 'Non renseigné') }))} />
        <Groups title="Par campagne" rows={k.byCampaign.map(g => ({ ...g, label: g.key ? name(g.key, 'unit') : L('Hors campagne') }))} />
        <Groups title="Par agent" rows={k.byAgent.map(g => ({ ...g, label: name(g.key, 'agent') }))} />
        {units.some(u => u.kind === 'TEAM') && <Groups title="Par équipe" rows={k.byTeam.map(g => ({ ...g, label: g.key ? name(g.key, 'unit') : L('Sans équipe') }))} />}
        {units.some(u => u.kind === 'COHORT') && <Groups title="Par groupe de bénéficiaires" rows={k.byCohort.map(g => ({ ...g, label: g.key ? name(g.key, 'unit') : L('Campagne, sans groupe') }))} />}
      </div>
      <div className="gd-grid">
        <section className="c5-panel"><h2 className="c5-panel-title">{L('Accompagnement')}</h2><ul className="gd-docs"><li><span>{L('Depuis 3 mois')}</span><b>{k.followed.months3}</b></li><li><span>{L('Depuis 6 mois')}</span><b>{k.followed.months6}</b></li><li><span>{L('Depuis 12 mois')}</span><b>{k.followed.months12}</b></li></ul></section>
        <section className="c5-panel"><h2 className="c5-panel-title">{L('Abandons')} · {k.abandoned.total}</h2><ul className="gd-docs">{ABANDON_REASONS.map(a => <li key={a.id}><span>{L(a.label)}</span><b>{k.abandoned.reasons[a.id] ?? 0}</b></li>)}</ul></section>
        <section className="c5-panel"><h2 className="c5-panel-title">{L('Anomalies')}</h2><ul className="gd-docs"><li><span>{L('Doublons confirmés')}</span><b>{k.anomalies.duplicates}</b></li><li><span>{L('Doublons possibles à vérifier')}</span><b>{k.anomalies.suspected}</b></li></ul></section>
      </div>
      <p className="gd-note">{L('« En retard » compare chaque dossier à des repères internes du guichet ; ce ne sont pas des délais officiels.')}</p>
    </>}
    <SelfCensusPanel />
  </>;
}

const INCOME_LABEL = Object.fromEntries(INCOME_BANDS.map(b => [b.id, b.label]));
export function SelfCensusPanel() {
  const list = useServerFn(listSelfCensusForDesk);
  const [d, setD] = useState<SelfCensusDesk | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const assign = useServerFn(assignSelfCensusCallback);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const assignTo = (id: string) => { setBusy(id); setNote(''); void assign({ data: { id, userId: choices[id] ?? '' } }).then(r => { if (!r.ok) setNote(L(r.message ?? 'Enregistrement impossible. Réessaie.')); setRetry(n => n + 1); }).catch(e => setNote(errorText(e, L('Enregistrement impossible. Réessaie.')))).finally(() => setBusy('')); };
  const mark = useServerFn(markSelfCensusCallback);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const done = (id: string) => { setBusy(id); setNote('');
    void mark({ data: { id } }).then(r => { if (r.ok) setD(x => x ? { ...x, callbacks: x.callbacks.filter(c => c.id !== id) } : x); else { setNote(L(r.message ?? 'Enregistrement impossible. Réessaie.')); setRetry(n => n + 1); } })
      .catch(e => setNote(errorText(e, L('Enregistrement impossible. Réessaie.')))).finally(() => setBusy('')); };
  useEffect(() => { let live = true; setError(''); void list().then(value => { if (live) setD(value); }).catch(e => { if (live) setError(errorText(e, L('Chargement impossible.'))); }); return () => { live = false; }; }, [retry]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <section className="c5-panel"><h2 className="c5-panel-title">{L('Auto-recensements du secteur informel (PNRI)')}</h2>{error ? <><p role="alert" className="gd-error">{error}</p><button type="button" className="c5-btn secondary small" onClick={() => setRetry(n => n + 1)}>{L('Réessayer')}</button></> : <p role="status">{L('Chargement…')}</p>}</section>;
  return <section className="c5-panel" data-testid="self-census-panel"><h2 className="c5-panel-title">{L('Auto-recensements du secteur informel (PNRI)')}</h2>
    <div className="gd-kpis"><Kpi label="Auto-déclarés" value={d.total} /><Kpi label="Par le site" value={d.web ?? L('moins de 10')} /><Kpi label="Par WhatsApp" value={d.whatsapp ?? L('moins de 10')} /><Kpi label="Fiches partagées" value={d.shared.length} /><Kpi label="À rappeler" value={d.callbacks.length} warn={d.callbacks.length > 0} /></div>
    {d.callbacks.length > 0 && <section data-testid="census-callbacks"><h3>{L('À rappeler')} · {d.callbacks.length}</h3>
      <ul className="gd-docs">{d.callbacks.map(c => <li key={c.id}><span>{c.firstName} · {c.activity} · {c.commune}<br /><small>{L('À préciser')} : {c.unknown.map(u => L(u)).join(', ')} · {c.channel === 'WEB' ? L('site') : 'WhatsApp'} · {new Date(c.at).toLocaleDateString('fr-FR')}</small><br /><small>{c.contact ? <>{L('Accepte d’être rappelé')} : <a href={`tel:${c.contact}`}>{c.contact}</a></> : L('N’a pas accepté d’être appelé : aucun numéro montré.')}</small><br /><small>{L('Conseiller')} : {c.assigneeName || L('Non attribué')} · {L('À traiter avant')} : {new Date(c.dueAt).toLocaleString()} · {L('24 heures après la création du rappel')}{callbackOverdue(c.dueAt) && <> · <strong>{L('En retard')}</strong></>}</small></span>
        {d.canAssign && <div><label className="c5-field">{L('Conseiller')}<select className="c5-input" aria-label={`${L('Conseiller')} · ${c.firstName}`} value={choices[c.id] ?? c.assignee ?? ''} onChange={e => setChoices(x => ({ ...x, [c.id]: e.target.value }))}><option value="">{L('Choisis un conseiller.')}</option>{d.advisers.map(a => <option key={a.userId} value={a.userId}>{a.name}</option>)}</select></label><button type="button" className="c5-btn secondary small" disabled={busy === c.id || !choices[c.id]} onClick={() => assignTo(c.id)}>{L('Attribuer le rappel')}</button></div>}
        <button type="button" className="c5-btn secondary small" disabled={busy === c.id} onClick={() => done(c.id)}>{L('Rappel fait')}</button></li>)}</ul>
      {note && <p role="alert" className="gd-error">{note}</p>}
      <p className="gd-note">{L('Ces personnes ont répondu « Je ne sais pas » et ont accepté que le guichet voie leur fiche. Si elles répondent encore « Je ne sais pas » plus tard, le rappel revient.')}</p></section>}
    <ul className="gd-docs">{d.byPath.map(([k, n]) => <li key={k}><span>{L(k)}</span><b>{n}</b></li>)}</ul>
    <ul className="gd-docs">{d.byIncome.map(([k, n]) => <li key={k}><span>{L(INCOME_LABEL[k] ?? (k === OTHER_GROUPS ? k : '—'))}</span><b>{n}</b></li>)}</ul>
    <ul className="gd-docs">{d.byCommune.map(([k, n]) => <li key={k}><span>{k === OTHER_GROUPS ? L(k) : k}</span><b>{n}</b></li>)}</ul>
    <div className="gd-grid">
      <section><h3>{L('Par sexe')} · {d.demographics.consented ?? L('moins de 10')} {L('accord(s)')}</h3><ul className="gd-docs">{d.demographics.bySex.map(([k, n]) => <li key={k}><span>{L(k)}</span><b>{n}</b></li>)}{d.demographics.sexUnanswered !== null && <li><span>{L('Non renseigné')}</span><b>{d.demographics.sexUnanswered}</b></li>}</ul></section>
      <section><h3>{L('Par tranche d’âge')}</h3><ul className="gd-docs">{d.demographics.byAge.map(([k, n]) => <li key={k}><span>{L(k)}</span><b>{n}</b></li>)}{d.demographics.ageUnanswered !== null && <li><span>{L('Non renseigné')}</span><b>{d.demographics.ageUnanswered}</b></li>}</ul></section>
    </div>
    {d.shared.length > 0 && <ul className="gd-docs">{d.shared.map((r, i) => <li key={i}><span>{r.firstName} · {r.activity} · {r.commune}</span><small>{L(r.path)} · {r.channel === 'WEB' ? L('site') : 'WhatsApp'} · {new Date(r.at).toLocaleDateString('fr-FR')}</small></li>)}</ul>}
    <p className="gd-note">{L('Fiches déclarées par les entrepreneurs eux-mêmes : à confirmer au guichet. Seules les personnes qui ont dit oui apparaissent nominativement.')}</p>
  </section>;
}

function Kpi({ label, value, warn }: { label: string; value: number | string; warn?: boolean }) {
  return <div className={`gd-kpi ${warn ? 'warn' : ''}`}><b>{value}</b><span>{L(label)}</span></div>;
}
function Groups({ title, rows }: { title: string; rows: { key: string; label: string; census: number; registered: number }[] }) {
  if (!rows.length) return null;
  return <section className="c5-panel"><h2 className="c5-panel-title">{L(title)}</h2>
    <ul className="gd-docs">{rows.slice(0, 12).map(r => <li key={r.key || 'none'}><span>{r.label}</span><small>{r.census} {L('recensés')} · {r.registered} {L('immatriculés')}</small></li>)}</ul>
  </section>;
}
