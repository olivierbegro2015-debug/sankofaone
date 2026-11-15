// Espace des agents de l'État : recevoir, instruire, demander un complément, proposer ; le validateur décide et délivre.
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, Download, FileText, Inbox, Landmark, LoaderCircle, RefreshCw, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { L } from './appI18n';
import { countryName } from './countries';
import { FILING_LABEL, ROLE_LABEL, STATE_DESK_NOTICE, deskCounts, type FilingAction, type FilingStatus } from './stateDesk';
import './stateDesk.css';
import '@/one/v5/plainTerms';

type Desk = { administrationId: string; organization: string; country: string; role: 'AGENT' | 'VALIDATOR'; manager: boolean; name: string };
type Item = { id: string; reference: string; status: FilingStatus; businessName: string; legalForm: string; city: string; transmittedAt: string; assignedName: string | null; proposedName: string | null; updatedAt: string };
type Detail = Item & {
  activity: string; title: string; summary: { label: string; value: string }[]; proposalNote: string | null; infoRequest: string | null; decisionNote: string | null; decidedName: string | null;
  officialReference: string | null; officialDate: string | null; documents: { id: string; name: string; category: string; mimeType: string; size: number; createdAt: string; official: boolean }[];
  events: { actorName: string; actorRole: string; action: string; from: string | null; to: string | null; note: string | null; at: string }[]; actions: FilingAction[]; revision: number;
};
type Agent = { id: string; name: string; email: string; role: 'AGENT' | 'VALIDATOR'; active: boolean; createdAt: string };

const day = (iso: string | null) => iso ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso)) : '';
const when = (iso: string) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
const ACTION_FR: Record<string, string> = { TRANSMIT: 'Dossier transmis par Sankofa One', TAKE: 'Pris en charge', REQUEST_INFO: 'Complément demandé', RESUBMIT: 'Complément renvoyé', PROPOSE: 'Validation proposée', VALIDATE: 'Validé et délivré', REJECT: 'Refusé' };
const FILTERS: { id: string; label: string; statuses: FilingStatus[] }[] = [
  { id: 'todo', label: 'À traiter', statuses: ['RECEIVED', 'IN_PROGRESS'] },
  { id: 'validate', label: 'À valider', statuses: ['PROPOSED'] },
  { id: 'info', label: 'Complément demandé', statuses: ['NEEDS_INFO'] },
  { id: 'done', label: 'Terminés', statuses: ['VALIDATED', 'REJECTED'] },
];
function fileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1] ?? ''); r.onerror = () => reject(new Error('Lecture du fichier impossible.')); r.readAsDataURL(file); });
}

export function StateDesk() {
  const [me, setMe] = useState<{ desk: Desk | null; reason: string | null } | undefined>(undefined);
  const [tab, setTab] = useState<'filings' | 'agents'>('filings');
  useEffect(() => { request<{ desk: Desk | null; reason: string | null }>('/v2/state/me', { fresh: true }).then(setMe).catch(() => setMe({ desk: null, reason: 'NONE' })); }, []);
  if (me === undefined) return <p className="sd-wait"><LoaderCircle className="animate-spin" size={18} /> {L('Chargement…')}</p>;
  if (!me.desk) return <section className="sd-card"><span className="sd-badge"><Landmark size={24} /></span><div><h3>{L('Guichet de l’administration')}</h3>
    <p>{L(me.reason === 'CONVENTION' ? 'Ton espace s’ouvre quand la convention est signée par ton administration et par Legalis Africa.' : 'Espace réservé aux agents d’une administration partenaire.')}</p></div></section>;
  const desk = me.desk;
  return <div className="sd">
    <section className="sd-card" aria-labelledby="sd-title">
      <span className="sd-badge" aria-hidden><Landmark size={26} /></span>
      <div className="sd-id">
        <p className="sd-eyebrow">{L('Guichet numérique de l’État')}</p>
        <h3 id="sd-title">{desk.organization}</h3>
        <p className="sd-meta"><span>{countryName(desk.country)}</span><span>{L(desk.manager ? 'Responsable' : ROLE_LABEL[desk.role])}</span><span>{desk.name}</span></p>
      </div>
      <p className="sd-note"><ShieldCheck size={15} aria-hidden /> {L(STATE_DESK_NOTICE)} {L('La décision finale est prise par un validateur, autre que l’agent qui a traité le dossier.')}</p>
    </section>
    {desk.manager && <div className="ps-tabs" role="tablist" aria-label={L('Guichet')}>
      <button type="button" role="tab" aria-selected={tab === 'filings'} className={tab === 'filings' ? 'on' : ''} onClick={() => setTab('filings')}><Inbox size={16} aria-hidden />{L('Dossiers reçus')}</button>
      <button type="button" role="tab" aria-selected={tab === 'agents'} className={tab === 'agents' ? 'on' : ''} onClick={() => setTab('agents')}><Users size={16} aria-hidden />{L('Mes agents')}</button>
    </div>}
    {tab === 'filings' ? <Filings /> : <Agents />}
  </div>;
}

function Filings() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [filter, setFilter] = useState('todo');
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { setError(''); request<{ items: Item[] }>('/v2/state/filings', { fresh: true }).then(r => setItems(r.items)).catch(e => { setItems([]); setError(e instanceof Error ? e.message : 'Chargement impossible.'); }); }, []);
  useEffect(load, [load]);
  if (open) return <FilingDetail id={open} onBack={() => { setOpen(null); load(); }} />;
  const counts = deskCounts(items ?? []);
  const current = FILTERS.find(f => f.id === filter)!;
  const shown = (items ?? []).filter(i => current.statuses.includes(i.status));
  return <section className="sd-panel">
    <div className="sd-filters" role="tablist" aria-label={L('Dossiers')}>{FILTERS.map(f => { const n = f.statuses.reduce((a, s) => a + counts[s], 0); return <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} className={filter === f.id ? 'on' : ''} onClick={() => setFilter(f.id)}>{L(f.label)}<b>{n}</b></button>; })}
      <button type="button" className="sd-refresh" onClick={load} aria-label={L('Actualiser')}><RefreshCw size={15} /></button></div>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {items === null ? <p className="sd-wait"><LoaderCircle className="animate-spin" size={18} /> {L('Chargement…')}</p>
      : shown.length === 0 ? <p className="sd-empty">{L('Aucun dossier ici pour le moment.')}</p>
      : <ul className="sd-list">{shown.map(i => <li key={i.id}><button type="button" onClick={() => setOpen(i.id)}>
          <span className="sd-ref">{i.reference}</span>
          <span className="sd-main"><strong>{i.businessName}</strong><small>{[i.legalForm, i.city, `${L('reçu le')} ${day(i.transmittedAt)}`].filter(Boolean).join(' · ')}{i.assignedName ? ` · ${L('suivi par')} ${i.assignedName}` : ''}</small></span>
          <span className={`sd-status s-${i.status.toLowerCase()}`}>{L(FILING_LABEL[i.status])}</span>
        </button></li>)}</ul>}
  </section>;
}

function FilingDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [reference, setReference] = useState('');
  const [date, setDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const load = useCallback(() => { request<Detail>(`/v2/state/filings/${id}`, { fresh: true }).then(setD).catch(e => setError(e instanceof Error ? e.message : 'Chargement impossible.')); }, [id]);
  useEffect(load, [load]);
  async function act(action: FilingAction) {
    if (!d) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const fileBase64Value = action === 'VALIDATE' && file ? await fileBase64(file) : undefined;
      await request(`/v2/state/filings/${id}/action`, { method: 'POST', body: JSON.stringify({ action, note, reference, date, confirmed, revision: d.revision, ...(fileBase64Value ? { fileBase64: fileBase64Value } : {}) }) });
      setNotice(L(action === 'VALIDATE' ? 'Dossier validé. Le document officiel est envoyé à l’entrepreneur.' : action === 'REJECT' ? 'Refus enregistré. L’entrepreneur est prévenu.' : action === 'REQUEST_INFO' ? 'Demande envoyée à l’entrepreneur.' : 'Étape enregistrée.'));
      setNote(''); setConfirmed(false); setFile(null); load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Action impossible.'); }
    finally { setBusy(false); }
  }
  async function download(doc: Detail['documents'][number]) {
    setError('');
    try {
      const f = await request<{ contentBase64: string; mimeType: string; name: string }>(`/v2/state/filings/${id}/documents/${doc.id}`, { fresh: true });
      const bin = atob(f.contentBase64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: f.mimeType })); const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { setError(e instanceof Error ? e.message : 'Téléchargement impossible.'); }
  }
  if (!d) return <section className="sd-panel"><button type="button" className="sd-back" onClick={onBack}><ArrowLeft size={16} /> {L('Retour')}</button>{error ? <p role="alert" className="pv-error">{error}</p> : <p className="sd-wait"><LoaderCircle className="animate-spin" size={18} /> {L('Chargement…')}</p>}</section>;
  const has = (a: FilingAction) => d.actions.includes(a);
  const canDecide = has('VALIDATE') || has('REJECT');
  return <section className="sd-panel">
    <button type="button" className="sd-back" onClick={onBack}><ArrowLeft size={16} /> {L('Tous les dossiers')}</button>
    <header className="sd-head"><div><p className="sd-eyebrow">{d.reference}</p><h3>{d.businessName}</h3><p className="sd-sub">{[d.legalForm, d.activity, d.city].filter(Boolean).join(' · ')}</p></div><span className={`sd-status s-${d.status.toLowerCase()}`}>{L(FILING_LABEL[d.status])}</span></header>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {notice && <p role="status" className="sd-ok"><BadgeCheck size={15} /> {notice}</p>}

    {d.status === 'VALIDATED' && <p className="sd-ok"><BadgeCheck size={15} /> {L('Validé et délivré')} · n° {d.officialReference} · {day(d.officialDate)}{d.decidedName ? ` · ${d.decidedName}` : ''}</p>}
    {d.status === 'REJECTED' && <p className="sd-ko">{L('Refusé')}{d.decidedName ? ` · ${d.decidedName}` : ''} : {d.decisionNote}</p>}
    {d.status === 'NEEDS_INFO' && <p className="sd-wait-box">{L('En attente du complément demandé')} : {d.infoRequest}</p>}
    {d.proposalNote && d.status === 'PROPOSED' && <p className="sd-wait-box"><strong>{L('Proposition de')} {d.proposedName}</strong> : {d.proposalNote}</p>}

    <div className="sd-grid">
      <div className="sd-box"><h4>{L('Le dossier')}</h4>
        <dl className="sd-dl">{d.summary.map(s => <div key={s.label}><dt>{L(s.label)}</dt><dd>{s.value}</dd></div>)}</dl></div>
      <div className="sd-box"><h4>{L('Pièces et documents')} · {d.documents.length}</h4>
        <ul className="sd-docs">{d.documents.map(doc => <li key={doc.id}><FileText size={16} aria-hidden /><span>{doc.name}<small>{doc.official ? L('Délivré par ton administration') : L(doc.category)} · {Math.max(1, Math.round(doc.size / 1024))} Ko</small></span><button type="button" className="c5-btn secondary small" onClick={() => void download(doc)}><Download size={14} /> {L('Ouvrir')}</button></li>)}</ul></div>
    </div>

    {d.actions.length > 0 && <div className="sd-box sd-act"><h4>{L(canDecide ? 'Décision finale' : 'Traiter le dossier')}</h4>
      {has('TAKE') && <Button disabled={busy} onClick={() => void act('TAKE')}>{L('Je prends ce dossier')}</Button>}
      {(has('REQUEST_INFO') || has('PROPOSE') || has('REJECT')) && <label className="sd-field">{L('Ta note')}<textarea rows={3} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} placeholder={L('Ce que tu as vérifié, ce qui manque ou le motif.')} /></label>}
      {has('VALIDATE') && <div className="sd-validate">
        <label className="sd-field">{L('Numéro délivré (RCCM ou autre)')}<input maxLength={80} value={reference} onChange={e => setReference(e.target.value)} /></label>
        <label className="sd-field">{L('Date de délivrance')}<input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={e => setDate(e.target.value)} /></label>
        <label className="sd-field">{L('Document officiel délivré (PDF, 5 Mo maximum)')}<input type="file" accept="application/pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
        <label className="sd-check"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /><span>{L('Je valide ce dossier au nom de mon administration. Le document joint est délivré par elle.')}</span></label>
      </div>}
      <div className="sd-buttons">
        {has('PROPOSE') && <Button disabled={busy} onClick={() => void act('PROPOSE')}>{L('Proposer la validation')}</Button>}
        {has('VALIDATE') && <Button disabled={busy || !confirmed || !file} onClick={() => void act('VALIDATE')}><BadgeCheck size={16} /> {L('Valider et délivrer')}</Button>}
        {has('REQUEST_INFO') && <Button variant="outline" disabled={busy} onClick={() => void act('REQUEST_INFO')}>{L('Demander un complément')}</Button>}
        {has('REJECT') && <Button variant="outline" disabled={busy} onClick={() => void act('REJECT')}>{L('Refuser')}</Button>}
      </div>
    </div>}
    {d.status === 'PROPOSED' && !canDecide && <p className="sd-empty">{L('Un validateur de ton administration, autre que toi, prend la décision finale.')}</p>}

    <div className="sd-box"><h4>{L('Journal')}</h4>
      <ol className="sd-journal">{d.events.map((e, k) => <li key={k}><time>{when(e.at)}</time><span><strong>{L(ACTION_FR[e.action] ?? e.action)}</strong> · {e.actorName} ({L(ROLE_LABEL[e.actorRole as 'AGENT'] ?? e.actorRole)}){e.note ? ` — ${e.note}` : ''}</span></li>)}</ol></div>
  </section>;
}

function Agents() {
  const [items, setItems] = useState<Agent[] | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'AGENT' | 'VALIDATOR'>('AGENT');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(() => { request<Agent[]>('/v2/state/agents', { fresh: true }).then(setItems).catch(e => { setItems([]); setError(e instanceof Error ? e.message : 'Chargement impossible.'); }); }, []);
  useEffect(load, [load]);
  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { await request('/v2/state/agents', { method: 'POST', body: JSON.stringify({ email, role }) }); setEmail(''); load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Ajout impossible.'); }
    finally { setBusy(false); }
  }
  async function remove(a: Agent) {
    if (!confirm(`${L('Retirer l’accès de')} ${a.name} ?`)) return;
    setError('');
    try { await request(`/v2/state/agents/${a.id}/deactivate`, { method: 'POST', body: '{}' }); load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Action impossible.'); }
  }
  return <section className="sd-panel">
    <form className="sd-box sd-add" onSubmit={add}>
      <h4><UserPlus size={16} aria-hidden /> {L('Ajouter un agent')}</h4>
      <p className="sd-sub">{L('La personne crée d’abord son compte Sankofa One avec son adresse de travail.')}</p>
      <label className="sd-field">{L('Adresse e-mail')}<input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="sd-field">{L('Rôle')}<select value={role} onChange={e => setRole(e.target.value as 'AGENT' | 'VALIDATOR')}><option value="AGENT">{L('Agent : traite les dossiers')}</option><option value="VALIDATOR">{L('Validateur : décide et délivre')}</option></select></label>
      <Button type="submit" disabled={busy}>{L('Ajouter')}</Button>
    </form>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {items === null ? <p className="sd-wait"><LoaderCircle className="animate-spin" size={18} /> {L('Chargement…')}</p>
      : items.length === 0 ? <p className="sd-empty">{L('Aucun agent pour le moment. Ajoute au moins un validateur ou un agent : la décision finale se fait à deux.')}</p>
      : <ul className="sd-list sd-agents">{items.map(a => <li key={a.id} className={a.active ? '' : 'off'}><div><span className="sd-main"><strong>{a.name}</strong><small>{a.email} · {L(ROLE_LABEL[a.role])}{a.active ? '' : ` · ${L('Accès retiré')}`}</small></span>
          {a.active && <button type="button" className="c5-btn secondary small" onClick={() => void remove(a)}>{L('Retirer')}</button>}</div></li>)}</ul>}
  </section>;
}
