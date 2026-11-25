// Organisation du guichet : régions, sites ou antennes, équipes d'agents, campagnes et leurs groupes de bénéficiaires (rien n'est supprimé, on archive).
import { useEffect, useState, type FormEvent } from 'react';
import { Archive, Building2, Flag, MapPin, Plus, RotateCcw, Users, UsersRound } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import { C5Head } from '../v5/Shell';
import { campaignDetailsError, unitError, type UnitKind } from './roles';
import { day, errorText, type AidUsage, type DeskProfile, type UnitRow } from './types';
import { CampaignSharingPanel } from './DeskSharing';
import { AidPolicyFields, CampaignAidPanel, aidFromForm, emptyAid, type AidForm } from './DeskAid';

const KIND_LABEL: Record<UnitKind, string> = { REGION: 'Région', SITE: 'Site ou antenne', TEAM: 'Équipe', CAMPAIGN: 'Campagne', COHORT: 'Groupe de bénéficiaires' };
const byCampaigns = (k: UnitKind) => k === 'CAMPAIGN' || k === 'COHORT';

export function DeskOrganization({ profile, units, onChanged }: { profile: DeskProfile; units: UnitRow[]; onChanged: () => Promise<void> }) {
  const canUnits = profile.actions.includes('units.manage');
  const canCampaigns = profile.actions.includes('campaigns.manage');
  const [kind, setKind] = useState<UnitKind>(canUnits ? 'REGION' : 'CAMPAIGN');
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [d, setD] = useState({ territory: '', lead: '', partner: '', startOn: '', endOn: '', target: '', funding: '', eligibility: '' });
  const [aid, setAid] = useState<AidForm>(emptyAid());
  const [usage, setUsage] = useState<AidUsage[]>([]);
  const canSeeAid = canCampaigns || profile.actions.includes('stats.view');
  const loadUsage = () => canSeeAid ? request<AidUsage[]>('/v2/desk/aid', { fresh: true }).then(u => { setUsage(u); setError(''); }).catch(() => { setUsage([]); setError(L('Lecture impossible.')); }) : Promise.resolve();
  useEffect(() => { void loadUsage(); }, [units.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const regions = units.filter(u => u.kind === 'REGION'), sites = units.filter(u => u.kind === 'SITE'), campaigns = units.filter(u => u.kind === 'CAMPAIGN'), teams = units.filter(u => u.kind === 'TEAM'), cohorts = units.filter(u => u.kind === 'COHORT');
  const parentOptions = kind === 'SITE' ? regions : kind === 'CAMPAIGN' || kind === 'TEAM' ? [...regions, ...sites] : kind === 'COHORT' ? campaigns : [];
  const nameOf = (id: string | null) => units.find(u => u.id === id)?.name ?? '';
  async function create(e: FormEvent) {
    e.preventDefault(); setError('');
    const parent = units.find(u => u.id === parentId) ?? null;
    const policy = aidFromForm(aid);
    const details = { ...d, target: d.target === '' ? undefined : Number(d.target), ...(policy.mode !== 'NONE' ? { aid: policy } : {}) };
    const err = unitError({ kind, name, parent }) || (kind === 'CAMPAIGN' ? campaignDetailsError(Object.fromEntries(Object.entries(details).filter(([, v]) => v !== '' && v !== undefined))) : '');
    if (err) { setError(L(err)); return; }
    setBusy(true);
    try { await request('/v2/desk/units', { method: 'POST', body: JSON.stringify({ kind, name, parentId: parentId || undefined, details }) }); setName(''); setParentId(''); setAid(emptyAid()); await onChanged(); }
    catch (x) { setError(errorText(x, L('Enregistrement impossible.'))); }
    finally { setBusy(false); }
  }
  async function toggle(u: UnitRow) {
    setError('');
    try { await request(`/v2/desk/units/${u.id}`, { method: 'POST', body: JSON.stringify({ active: !u.active }) }); await onChanged(); }
    catch (x) { setError(errorText(x, L('Action impossible.'))); }
  }
  const editable = (u: UnitRow) => byCampaigns(u.kind) ? canCampaigns : canUnits;
  const List = ({ title, icon, rows }: { title: string; icon: typeof MapPin; rows: UnitRow[] }) => { const Icon = icon; return <section className="c5-panel" style={{ display: 'grid', gap: 8 }}>
    <h2 className="c5-panel-title"><Icon size={17} /> {L(title)} ({rows.length})</h2>
    {rows.length === 0 ? <p className="gd-note">{L('Rien pour le moment.')}</p> : <ul className="gd-list">{rows.map(u => <li key={u.id} className="gd-item">
      <div><strong>{u.name}{!u.active ? ` · ${L('archivé')}` : ''}</strong><small>{u.parentId ? `${nameOf(u.parentId)} · ` : ''}{u.kind === 'CAMPAIGN' ? [u.details.territory, u.details.startOn && `${L('du')} ${day(u.details.startOn)}`, u.details.endOn && `${L('au')} ${day(u.details.endOn)}`, u.details.target !== undefined && `${L('objectif')} ${u.details.target}`, u.details.funding, u.details.partner].filter(Boolean).join(' · ') : `${L('créé le')} ${day(u.createdAt)}`}</small></div>
      {editable(u) && <button type="button" className="c5-btn secondary small" onClick={() => void toggle(u)}>{u.active ? <><Archive size={14} />{L('Archiver')}</> : <><RotateCcw size={14} />{L('Réactiver')}</>}</button>}
    </li>)}</ul>}
  </section>; };
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L('Organisation du guichet')} sub={L('Régions, sites, équipes, campagnes et groupes de bénéficiaires. Chaque dossier y est rattaché par l’agent qui recense.')} />
    {(canUnits || canCampaigns) && <form className="c5-panel" style={{ display: 'grid', gap: 12 }} onSubmit={create}>
      <h2 className="c5-panel-title"><Plus size={17} /> {L('Ajouter')}</h2>
      <div className="gd-counters">{(['REGION', 'SITE', 'TEAM', 'CAMPAIGN', 'COHORT'] as UnitKind[]).filter(k => byCampaigns(k) ? canCampaigns : canUnits).filter(k => k !== 'COHORT' || campaigns.some(c => c.active)).map(k => <button key={k} type="button" className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => { setKind(k); setParentId(''); }}>{L(KIND_LABEL[k])}</button>)}</div>
      {kind === 'TEAM' && <p className="gd-note">{L('Une équipe regroupe des agents pour organiser le travail et suivre leurs chiffres. Elle ne change pas ce que chacun peut voir.')}</p>}
      {kind === 'COHORT' && <p className="gd-note">{L('Un groupe de bénéficiaires range les entrepreneurs d’une campagne (par exemple une promotion, un marché ou un quartier).')}</p>}
      <div className="gd-grid">
        <label className="c5-field">{L('Nom')}<input className="c5-input" required maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>
        {kind !== 'REGION' && <label className="c5-field">{L(kind === 'SITE' ? 'Région du site' : kind === 'COHORT' ? 'Campagne du groupe' : 'Rattachée à')}<select className="c5-input" value={parentId} onChange={e => setParentId(e.target.value)}>{(kind === 'CAMPAIGN' || kind === 'TEAM') && canUnits && <option value="">{L('Tout le guichet')}</option>}{!(kind === 'CAMPAIGN' || kind === 'TEAM') || !canUnits ? <option value="">{L('Choisis')}</option> : null}{parentOptions.filter(u => u.active).map(u => <option key={u.id} value={u.id}>{L(KIND_LABEL[u.kind])} · {u.name}</option>)}</select></label>}
      </div>
      {kind === 'CAMPAIGN' && <div className="gd-grid">
        <label className="c5-field">{L('Territoire')}<input className="c5-input" maxLength={400} value={d.territory} onChange={e => setD({ ...d, territory: e.target.value })} /></label>
        <label className="c5-field">{L('Responsable')}<input className="c5-input" maxLength={400} value={d.lead} onChange={e => setD({ ...d, lead: e.target.value })} /></label>
        <label className="c5-field">{L('Partenaire opérationnel')}<input className="c5-input" maxLength={400} value={d.partner} onChange={e => setD({ ...d, partner: e.target.value })} /></label>
        <label className="c5-field">{L('Début')}<input className="c5-input" type="date" value={d.startOn} onChange={e => setD({ ...d, startOn: e.target.value })} /></label>
        <label className="c5-field">{L('Fin')}<input className="c5-input" type="date" value={d.endOn} onChange={e => setD({ ...d, endOn: e.target.value })} /></label>
        <label className="c5-field">{L('Objectif (entrepreneurs)')}<input className="c5-input" type="number" min={0} value={d.target} onChange={e => setD({ ...d, target: e.target.value })} /></label>
        <label className="c5-field">{L('Financement')}<input className="c5-input" maxLength={400} value={d.funding} onChange={e => setD({ ...d, funding: e.target.value })} /></label>
        <label className="c5-field">{L('Qui peut en profiter')}<input className="c5-input" maxLength={400} value={d.eligibility} onChange={e => setD({ ...d, eligibility: e.target.value })} /></label>
      </div>}
      {kind === 'CAMPAIGN' && <AidPolicyFields value={aid} onChange={setAid} />}
      {error && <p role="alert" className="gd-error">{error}</p>}
      <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}><Plus size={16} />{busy ? L('Enregistrement…') : L('Ajouter')}</button></div>
    </form>}
    <List title="Régions" icon={MapPin} rows={regions} />
    <List title="Sites et antennes" icon={Building2} rows={sites} />
    <List title="Équipes" icon={Users} rows={teams} />
    <List title="Campagnes" icon={Flag} rows={campaigns} />
    {canSeeAid && <CampaignAidPanel campaigns={campaigns} usage={usage} canEdit={canCampaigns} onChanged={async () => { await onChanged(); await loadUsage(); }} />}
    {(profile.actions.includes('sharing.manage') || profile.actions.includes('stats.view')) && <CampaignSharingPanel campaigns={campaigns} />}
    {(cohorts.length > 0 || campaigns.length > 0) && <List title="Groupes de bénéficiaires" icon={UsersRound} rows={cohorts} />}
  </>;
}
