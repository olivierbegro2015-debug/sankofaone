// Guichet numérique des agences (GUDE-PME…): the only screens a desk account sees (V6.1 : rôles, recensement,
// dossiers, contrôle juridique, frais, pilotage). The agent follows the entrepreneur until the company is created
// and handed over; the head (direction nationale) manages organisation, access and the proposed fee grid.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { reportLoadError } from './loadError';
import { ArrowLeft, BarChart3, Building2, Check, ClipboardList, CloudUpload, Copy, Download, FileSignature, FileUp, FlaskConical, History, LoaderCircle, MessageCircle, ShieldCheck, Upload, UserCog, UserMinus, UserPlus, Users, Wallet } from 'lucide-react';
import { request } from './api';
import { userErrorText } from './userError';
import './uxLotDTerms';
import { L } from './appI18n';
import { C5Head, C5Shell } from './v5/Shell';
import { PartnerContractCard } from './PartnerContractCard';
import { PROFESSION_LABELS } from './partnerProfessions';
import { countryName } from './countries';
import { DESK_AGENT_RULES, DESK_HEAD_RULES, DESK_MAX_AGENTS, DESK_REMOVAL_REASONS, deskAgentState, deskHasMore, deskInviteError, deskRemovalError, type DeskAgentState, type DeskAgentStatus, type DeskStage } from './agencyDesk';
import { DESK_ROLES, ROLE_HINTS, ROLE_LABELS, ROLE_UNIT, roleUnitError, teamError, type DeskAction, type InstitutionRole } from './desk/roles';
import type { DeskProfile, UnitRow } from './desk/types';
import { DeskCensusForm } from './desk/DeskCensusForm';
import { DeskCensusList } from './desk/DeskCensusList';
import { DeskCensusDetail } from './desk/DeskCensusDetail';
import { DeskDashboard, SelfCensusPanel } from './desk/DeskDashboard';
import { DeskOrganization } from './desk/DeskOrganization';
import { DeskTariffs } from './desk/DeskTariffs';
import { DeskImport } from './desk/DeskImport';
import { DeskOfflineDrafts } from './desk/DeskOfflineDrafts';
import { deskKeyOf, type CensusDraft } from './desk/offlineCensus';
import { censusDraftCount } from './offlineVault';
import type { UiLang } from './i18n';
import type { DocumentItem, Session } from './types';
import './agencyDesk.css';
import { readFileBase64 } from './fileBase64';

export type Dossier = {
  id: string; businessId: string; businessName: string; legalForm: string; city: string; activity: string; firstName: string; lastName: string; phone: string | null;
  agentName: string; mine: boolean; recordId: string | null; recordStatus: string | null; stage: DeskStage;
  paidAmount: number | null; paidAt: string | null; receiptReference: string | null; signedScanDocumentId: string | null; signedScanAt: string | null;
  handoverExpiresAt: string | null; claimedAt: string | null; createdAt: string;
};
type Agent = { id: string; name: string; email: string; role: InstitutionRole; unitId: string | null; teamId?: string | null; status: DeskAgentStatus; invitedAt: string | null; inviteExpiresAt: string | null; acceptedAt: string | null; createdAt: string; removedAt: string | null; removedReason: string | null; openDossiers: number };
type AgentEvent = { id: string; agentName: string; action: string; reason: string | null; reassigned: number; by: 'HEAD' | 'AGENT'; createdAt: string; details?: { role?: string; from?: string } | null };
type EventPage = { page: number; pageSize: number; total: number; items: AgentEvent[] };
type Tab = 'callbacks' | 'dashboard' | 'dossiers' | 'new' | 'import' | 'organization' | 'tariffs' | 'agents' | 'convention' | 'offline';

const day = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const toB64 = (f: File) => readFileBase64(f, L('Impossible d’ouvrir ce fichier.'));
const message = (e: unknown, fallback: string) => userErrorText(e, L(fallback));

/** Back-office visit: fixtures answer every read (desk/demo.ts), every write is refused; no vault, no convention. */
export type DeskDemo = { role: InstitutionRole; roles: readonly InstitutionRole[]; onRole: (r: InstitutionRole) => void; onExit: () => void };

export function AgencyDeskApp({ session, lang, setLang, onLogout, demo }: { session: Session; lang: UiLang; setLang: (l: UiLang) => void; onLogout: () => void; demo?: DeskDemo }) {
  const [profile, setProfile] = useState<DeskProfile | null>(null);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('dossiers');
  const [openId, setOpenId] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  // Mode agent hors connexion : recensements gardés chiffrés sur ce téléphone (rien n'apparaît tant qu'il n'y en a pas).
  const [kept, setKept] = useState(0);
  const [draft, setDraft] = useState<CensusDraft | null>(null);
  const userId = session.user.id;
  useEffect(() => {
    let live = true;
    const count = () => { void censusDraftCount(userId).then(n => { if (live) setKept(n); }); };
    count(); window.addEventListener('one:vault', count);
    return () => { live = false; window.removeEventListener('one:vault', count); };
  }, [userId]);
  const loadUnits = useCallback(async () => { try { setUnits(await request<UnitRow[]>('/v2/desk/units', { fresh: true })); } catch (e) { reportLoadError(e); } }, []);
  const load = useCallback(async () => {
    try { const p = await request<DeskProfile>('/v2/desk/profile', { fresh: true }); setProfile(p); setError(''); setTab(t => t === 'dossiers' && p.actions.includes('stats.view') && p.scope !== 'OWN' ? 'dashboard' : t); await loadUnits(); }
    catch (e) { setError(message(e, 'Chargement impossible.')); }
  }, [loadUnits]);
  useEffect(() => { void load(); }, [load]);
  const head = profile?.isHead ?? session.desk === 'HEAD';
  const desk = profile?.desk;
  const country = desk?.country ?? session.businesses[0]?.country ?? 'CI';
  const can = (a: DeskAction) => profile?.actions.includes(a) ?? false;
  const goTab = (t: Tab) => { setTab(t); setOpenId(null); setDraft(null); if (t === 'new') setFormKey(k => k + 1); window.scrollTo({ top: 0 }); };
  const resume = (d: CensusDraft) => { setDraft(d); setTab('new'); setOpenId(null); setFormKey(k => k + 1); window.scrollTo({ top: 0 }); };
  const deskKey = desk ? deskKeyOf(desk) : '';
  const offline = desk && can('census.create') && !demo ? { userId, deskKey, onDrafts: () => goTab('offline') } : undefined;
  const openCensus = (id: string) => { setOpenId(id); window.scrollTo({ top: 0 }); };
  const navItems: { id: Tab; label: string; icon: typeof Users; show: boolean }[] = [
    { id: 'dashboard', label: 'Tableau de bord', icon: BarChart3, show: can('stats.view') },
    { id: 'callbacks', label: 'À rappeler', icon: Users, show: !demo && Boolean(profile) },
    { id: 'dossiers', label: profile?.scope === 'OWN' ? 'Mes dossiers' : 'Dossiers', icon: ClipboardList, show: true },
    { id: 'import', label: 'Importer un fichier', icon: FileUp, show: can('census.create') && can('dossier.assign') },
    { id: 'organization', label: 'Organisation', icon: Building2, show: can('units.manage') || can('campaigns.manage') || (profile?.scope === 'ALL' && can('stats.view')) },
    { id: 'tariffs', label: 'Frais du guichet', icon: Wallet, show: head || can('payment.record') || profile?.role === 'AUDITOR' },
    { id: 'agents', label: 'Mes agents', icon: Users, show: head },
    { id: 'convention', label: 'Ma convention', icon: FileSignature, show: head && !demo },
    { id: 'offline', label: 'À envoyer', icon: CloudUpload, show: kept > 0 && Boolean(offline) },
  ];
  const nav = <div className="gd-nav">
    {desk && <p className="gd-org"><strong>{desk.organization}</strong>{L(PROFESSION_LABELS[desk.profession] ?? desk.profession)} · {countryName(desk.country)}<br />{L(profile?.roleLabel ?? '')}{profile?.unit ? ` · ${profile.unit.name}` : ''} · {desk.name}</p>}
    {can('census.create') && <button type="button" className="c5-btn gd-primary" onClick={() => goTab('new')}><UserPlus size={16} />{L('+ Recenser un entrepreneur')}</button>}
    {navItems.filter(n => n.show).map(n => <button key={n.id} type="button" className={`c5-link ${tab === n.id && !openId ? 'active' : ''}`} aria-current={tab === n.id ? 'page' : undefined} onClick={() => goTab(n.id)}><n.icon size={17} />{L(n.label)}</button>)}
  </div>;
  return <C5Shell appClass="one-app" active="partner" country={country} onNav={() => goTab('dossiers')} lang={lang} setLang={setLang} signedIn onLogout={onLogout} deskNav={nav}>
    <div className="gd">
      {demo && <div className="pg-test gd-demo" role="status"><FlaskConical size={18} aria-hidden /><span><strong>{L('Mode test')}</strong> · {L('Dossiers d’exemple. Rien n’est enregistré et rien n’est envoyé.')}</span>
        <label className="c5-field">{L('Voir le guichet comme')}<select className="c5-input" value={demo.role} onChange={e => demo.onRole(e.target.value as InstitutionRole)}>{demo.roles.map(r => <option key={r} value={r}>{L(ROLE_LABELS[r])}</option>)}</select></label>
        <button type="button" className="c5-btn secondary small" onClick={demo.onExit}><ArrowLeft size={15} />{L('Quitter le mode test')}</button></div>}
      {error && <p role="alert" className="gd-error">{error}</p>}
      {offline && kept > 0 && tab !== 'offline' && !openId && <p role="status" className="gd-ok gd-kept"><CloudUpload size={16} />{kept} {L('recensement(s) gardé(s) sur ce téléphone, pas encore envoyé(s).')} <button type="button" className="c5-btn secondary small" onClick={() => goTab('offline')}>{L('Voir et envoyer')}</button></p>}
      {!profile ? !error && <p role="status"><LoaderCircle className="animate-spin" size={18} /> {L('Chargement du guichet…')}</p>
        : openId ? <DeskCensusDetail key={openId} id={openId} organization={profile.desk.organization} lang={lang} onBack={() => setOpenId(null)} />
        : tab === 'new' && can('census.create') ? <DeskCensusForm key={formKey} country={country} organization={profile.desk.organization} agentName={profile.desk.name} cohorts={units.filter(u => u.kind === 'COHORT' && u.active)} campaigns={units.filter(u => u.kind === 'CAMPAIGN' && u.active)} onDone={() => goTab('dossiers')} onAgain={() => { setDraft(null); setFormKey(k => k + 1); }} onOpen={openCensus} offline={offline} draft={draft} />
        : tab === 'offline' && offline ? <DeskOfflineDrafts userId={userId} deskKey={deskKey} onResume={resume} onOpen={openCensus} />
        : tab === 'callbacks' ? <SelfCensusPanel />
        : tab === 'dashboard' && can('stats.view') ? <DeskDashboard profile={profile} units={units} />
        : tab === 'import' && can('census.create') && can('dossier.assign') ? <DeskImport campaigns={units.filter(u => u.kind === 'CAMPAIGN' && u.active)} cohorts={units.filter(u => u.kind === 'COHORT' && u.active)} />
        : tab === 'organization' ? <DeskOrganization profile={profile} units={units} onChanged={loadUnits} />
        : tab === 'tariffs' ? <DeskTariffs organization={profile.desk.organization} />
        : tab === 'agents' && head ? <Agents organization={profile.desk.organization} units={units} />
        : tab === 'convention' && head ? <><C5Head eyebrow={L('Guichet numérique')} title={L('Ma convention')} /><PartnerContractCard /></>
        : <DeskCensusList profile={profile} units={units} onOpen={openCensus} onNew={() => goTab('new')} />}
    </div>
  </C5Shell>;
}

async function downloadDoc(businessId: string, doc: DocumentItem) {
  const file = await request<{ contentBase64: string; mimeType: string }>(`/v2/businesses/${businessId}/documents/${doc.id}/download`);
  const bin = atob(file.contentBase64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: file.mimeType }));
  const a = document.createElement('a'); a.href = url; a.download = doc.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function DocList({ businessId, docs }: { businessId: string; docs: DocumentItem[] }) {
  const [error, setError] = useState('');
  // One download at a time: a double tap does not start a second one.
  const [downloading, setDownloading] = useState<string | null>(null);
  const get = (d: DocumentItem) => { if (downloading) return; setDownloading(d.id); setError(''); void downloadDoc(businessId, d).catch(e => setError(message(e, 'Téléchargement impossible.'))).finally(() => setDownloading(null)); };
  if (!docs.length) return <p className="gd-note">{L('Les documents apparaissent ici dès qu’ils sont prêts.')}</p>;
  return <>
    <ul className="gd-docs">{docs.map(d => <li key={d.id}><span>{d.name}</span><button type="button" className="c5-btn secondary small" disabled={downloading !== null} onClick={() => get(d)}>{downloading === d.id ? <LoaderCircle size={14} className="one-r-spin" /> : <Download size={14} />}{L('Télécharger')}</button></li>)}</ul>
    {error && <p role="alert" className="gd-error">{error}</p>}
  </>;
}

export function PaperSignature({ item, docs, onDone }: { item: Dossier; docs: DocumentItem[]; onDone: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function upload(file?: File) {
    if (!file) return;
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) { setError(L('Choisis une photo (JPEG, PNG) ou un PDF.')); return; }
    if (file.size > 5 * 1024 * 1024) { setError(L('Fichier trop lourd (5 Mo maximum).')); return; }
    setBusy(true); setError('');
    try {
      const doc = await request<DocumentItem>(`/v2/businesses/${item.businessId}/documents`, { method: 'POST', body: JSON.stringify({ name: `Actes signés au guichet - ${file.name}`.slice(0, 170), category: 'Juridique', mimeType: file.type, contentBase64: await toB64(file) }) });
      await request(`/v2/desk/dossiers/${item.id}/signed-scan`, { method: 'POST', body: JSON.stringify({ documentId: doc.id }) });
      await onDone();
    } catch (x) { setError(message(x, 'Envoi impossible.')); }
    finally { setBusy(false); }
  }
  return <section className="c5-panel" style={{ display: 'grid', gap: 10 }}>
    <h2 className="c5-panel-title">{L('Signature sur papier')}</h2>
    <p className="gd-note">{L('Le contrôle juridique a validé le dossier. Imprime les actes, fais-les signer par l’entrepreneur au guichet, puis envoie le scan. Le dépôt se fait seulement après.')}</p>
    <DocList businessId={item.businessId} docs={docs} />
    <label className="c5-btn" style={{ justifySelf: 'start', cursor: busy ? 'wait' : 'pointer' }}><Upload size={16} />{busy ? L('Envoi…') : L('Envoyer le scan des actes signés')}<input type="file" accept="application/pdf,image/png,image/jpeg" hidden disabled={busy} onChange={e => void upload(e.target.files?.[0])} /></label>
    {error && <p role="alert" className="gd-error">{error}</p>}
  </section>;
}

export function Handover({ item, docs, canAct }: { item: Dossier; docs: DocumentItem[]; canAct: boolean }) {
  const [link, setLink] = useState<{ url: string; expiresAt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  if (item.claimedAt) return <section className="c5-panel"><p className="gd-ok"><Check size={16} />{L('Entreprise remise à')} {item.firstName} {item.lastName} {L('le')} {day(item.claimedAt)}. {L('Il la gère maintenant depuis son propre compte.')}</p></section>;
  async function create() {
    setBusy(true); setError(''); setCopied(false);
    try { const r = await request<{ path: string; expiresAt: string }>(`/v2/desk/dossiers/${item.id}/handover`, { method: 'POST', body: '{}' }); setLink({ url: `${window.location.origin}${r.path}`, expiresAt: r.expiresAt }); }
    catch (x) { setError(message(x, 'Lien impossible à créer.')); }
    finally { setBusy(false); }
  }
  const text = link ? `${L('Bonjour')} ${item.firstName}, ${L('ton entreprise')} ${item.businessName} ${L('est créée. Récupère-la avec tes documents ici :')} ${link.url}` : '';
  const phone = (item.phone ?? '').replace(/\D/g, '');
  return <section className="c5-panel" style={{ display: 'grid', gap: 12 }}>
    <h2 className="c5-panel-title">{L('L’entreprise est créée : remise à l’entrepreneur')}</h2>
    <p className="gd-note">{L('Remets-lui ses documents imprimés ou par WhatsApp. Tu peux aussi lui donner un lien : il crée son compte, tape le numéro de sa pièce d’identité et retrouve son entreprise et ses documents.')}</p>
    {canAct && <DocList businessId={item.businessId} docs={docs} />}
    {canAct && <div className="c5-actions gd-noprint"><button type="button" className="c5-btn" disabled={busy} onClick={() => void create()}>{busy ? L('Création…') : L(link ? 'Créer un nouveau lien' : 'Créer le lien de remise')}</button></div>}
    {link && <>
      <p className="gd-link">{link.url}</p>
      <p className="gd-note">{L('Valable jusqu’au')} {day(link.expiresAt)}. {L('Un nouveau lien remplace l’ancien.')}</p>
      <div className="c5-actions gd-noprint">
        <button type="button" className="c5-btn secondary" onClick={() => void navigator.clipboard?.writeText(link.url).then(() => setCopied(true))}><Copy size={15} />{L(copied ? 'Lien copié' : 'Copier le lien')}</button>
        <a className="c5-btn secondary" href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><MessageCircle size={15} />{L('Envoyer par WhatsApp')}</a>
        <button type="button" className="c5-btn secondary" onClick={() => window.print()}>{L('Imprimer')}</button>
      </div>
    </>}
    {error && <p role="alert" className="gd-error">{error}</p>}
  </section>;
}

function Rules({ items }: { items: readonly string[] }) {
  return <ol className="gd-rules">{items.map((r, i) => <li key={r}><b>{i + 1}</b><span>{L(r)}</span></li>)}</ol>;
}

const STATE_LABELS: Record<DeskAgentState, string> = { PENDING: 'Invitation en attente', EXPIRED: 'Invitation expirée', ACTIVE: 'Accès actif', REMOVED: 'Accès retiré', DECLINED: 'Invitation refusée', CANCELLED: 'Invitation annulée' };
const EVENT_LABELS: Record<string, string> = { INVITED: 'Invitation envoyée', ACCEPTED: 'Invitation acceptée', DECLINED: 'Invitation refusée', CANCELLED: 'Invitation annulée', REMOVED: 'Accès retiré', ROLE_CHANGED: 'Rôle changé', TEAM_CHANGED: 'Équipe changée' };
const reasonLabel = (id: string | null) => L(DESK_REMOVAL_REASONS.find(r => r.id === id)?.label ?? '');

function Agents({ organization, units }: { organization: string; units: UnitRow[] }) {
  const [items, setItems] = useState<Agent[] | null>(null);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  // V6.3 C-06 : the access journal is read page by page from the server.
  const [eventPage, setEventPage] = useState({ page: 1, total: 0 });
  const [email, setEmail] = useState('');
  const [confirmMember, setConfirmMember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [removing, setRemoving] = useState<Agent | null>(null);
  const [role, setRole] = useState<InstitutionRole>('INTAKE_AGENT');
  const [unitId, setUnitId] = useState('');
  const [editing, setEditing] = useState<Agent | null>(null);
  const unitOf = (id: string | null) => units.find(u => u.id === id);
  const load = useCallback(() => {
    request<Agent[]>('/v2/desk/agents', { fresh: true }).then(setItems).catch(e => { setItems([]); setError(message(e, 'Chargement impossible.')); });
    request<EventPage>('/v2/desk/agents/events', { fresh: true, body: JSON.stringify({ page: 1 }) }).then(r => { setEvents(r.items); setEventPage({ page: 1, total: r.total }); }).catch(e => { reportLoadError(e); setEvents([]); });
  }, []);
  const moreEvents = () => {
    const page = eventPage.page + 1;
    request<EventPage>('/v2/desk/agents/events', { fresh: true, body: JSON.stringify({ page }) }).then(r => { setEvents(x => [...x, ...r.items.filter(i => !x.some(y => y.id === i.id))]); setEventPage({ page, total: r.total }); }).catch(reportLoadError);
  };
  useEffect(load, [load]);
  const now = Date.now();
  const withState = (items ?? []).map(a => ({ ...a, state: deskAgentState({ status: a.status, inviteExpiresAt: a.inviteExpiresAt }, now) }));
  const active = withState.filter(a => a.state === 'ACTIVE');
  const pending = withState.filter(a => a.state === 'PENDING');
  const past = withState.filter(a => a.state !== 'ACTIVE' && a.state !== 'PENDING');
  const seats = active.length + pending.length;
  async function invite(e: FormEvent) {
    e.preventDefault(); setError(''); setDone('');
    const err = deskInviteError({ email, confirmMember }, seats) || roleUnitError(role, unitOf(unitId) ?? null);
    if (err) { setError(L(err)); return; }
    setBusy(true);
    try { await request('/v2/desk/agents', { method: 'POST', body: JSON.stringify({ email: email.trim(), confirmMember, role, unitId: unitId || undefined }) }); setEmail(''); setConfirmMember(false); setDone(L('Invitation envoyée. L’agent doit l’accepter depuis son compte dans les 7 jours.')); load(); }
    catch (x) { setError(message(x, 'Invitation impossible.')); }
    finally { setBusy(false); }
  }
  async function cancel(a: Agent) {
    setError(''); setDone('');
    try { await request(`/v2/desk/agents/${a.id}/cancel`, { method: 'POST', body: '{}' }); setDone(L('Invitation annulée.')); load(); }
    catch (x) { setError(message(x, 'Action impossible.')); }
  }
  if (editing) return <ChangeRole agent={editing} units={units} onBack={() => setEditing(null)} onDone={() => { setEditing(null); setDone(L('Rôle changé.')); load(); }} />;
  if (removing) return <RemoveAgent agent={removing} others={active.filter(a => a.id !== removing.id)} onBack={() => setRemoving(null)} onDone={n => { setRemoving(null); setDone(`${L('Accès retiré.')} ${n} ${L('dossier(s) en cours confié(s).')}`); load(); }} />;
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L('Mes agents')} sub={`${seats} / ${DESK_MAX_AGENTS} ${L('agents ou invitations')}`} />
    <section className="c5-panel" style={{ display: 'grid', gap: 10 }}>
      <h2 className="c5-panel-title"><ShieldCheck size={17} /> {L('Les règles du responsable')}</h2>
      <Rules items={DESK_HEAD_RULES} />
    </section>
    <form className="c5-panel" style={{ display: 'grid', gap: 12 }} onSubmit={invite}>
      <h2 className="c5-panel-title"><UserPlus size={17} /> {L('Inviter un agent')}</h2>
      <label className="c5-field">{L('Adresse e-mail du compte SANKOFA ONE de l’agent')}<input className="c5-input" type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>
      <RolePicker role={role} unitId={unitId} units={units} onRole={setRole} onUnit={setUnitId} />
      <label className="gd-check"><input type="checkbox" checked={confirmMember} onChange={e => setConfirmMember(e.target.checked)} /><span>{L('Je confirme que cette personne travaille pour')} {organization} {L('et que ce compte lui est réservé.')}</span></label>
      <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}><UserPlus size={16} />{busy ? L('Envoi…') : L('Envoyer l’invitation')}</button></div>
    </form>
    {error && <p role="alert" className="gd-error">{error}</p>}
    {done && <p role="status" className="gd-ok"><Check size={16} />{done}</p>}
    {items === null ? <p role="status"><LoaderCircle className="animate-spin" size={18} /></p> : <>
      <AgentGroup title="Agents actifs" empty="Aucun agent actif pour le moment." items={active} render={a => <><div><strong>{a.name}</strong><small>{L(ROLE_LABELS[a.role] ?? a.role)}{unitOf(a.unitId) ? ` · ${unitOf(a.unitId)?.name ?? ''}` : ''} · {a.email} · {L('depuis le')} {day(a.acceptedAt ?? a.createdAt)} · {a.openDossiers} {L('dossier(s) en cours')}</small></div><span className="c5-actions">{units.some(u => u.kind === 'TEAM' && u.active) && <TeamPicker agent={a} units={units} onDone={msg => { setError(''); setDone(msg); load(); }} onError={setError} />}<button type="button" className="c5-btn secondary small" onClick={() => { setError(''); setDone(''); setEditing(a); }}><UserCog size={15} />{L('Changer le rôle')}</button><button type="button" className="c5-btn secondary small" onClick={() => { setError(''); setDone(''); setRemoving(a); }}><UserMinus size={15} />{L('Retirer l’accès')}</button></span></>} />
      {pending.length > 0 && <AgentGroup title="Invitations en attente" empty="" items={pending} render={a => <><div><strong>{a.name}</strong><small>{L(ROLE_LABELS[a.role] ?? a.role)} · {a.email} · {L('valable jusqu’au')} {day(a.inviteExpiresAt)}</small></div><button type="button" className="c5-btn secondary small" onClick={() => void cancel(a)}>{L('Annuler l’invitation')}</button></>} />}
      {past.length > 0 && <details className="c5-panel"><summary className="c5-panel-title">{L('Anciens agents et invitations')} ({past.length})</summary>
        <ul className="gd-list" style={{ marginTop: 10 }}>{past.map(a => <li key={a.id} className="gd-item"><div><strong>{a.name}</strong><small>{a.email} · {L(STATE_LABELS[a.state])}{a.removedAt ? ` ${L('le')} ${day(a.removedAt)}` : ''}{a.removedReason ? ` · ${reasonLabel(a.removedReason)}` : ''}</small></div></li>)}</ul>
      </details>}
      <details className="c5-panel"><summary className="c5-panel-title"><History size={16} /> {L('Journal des accès')} ({Math.max(eventPage.total, events.length)})</summary>
        {events.length === 0 ? <p className="gd-note" style={{ marginTop: 10 }}>{L('Rien pour le moment.')}</p>
          : <ul className="gd-docs" style={{ marginTop: 10 }}>{events.map(ev => <li key={ev.id}><span><strong>{L(EVENT_LABELS[ev.action] ?? ev.action)}</strong> · {ev.agentName}{ev.reason ? ` · ${reasonLabel(ev.reason)}` : ''}{ev.action === 'REMOVED' ? ` · ${ev.reassigned} ${L('dossier(s) confié(s)')}` : ''}{ev.action === 'ROLE_CHANGED' && ev.details?.role ? ` · ${L(ROLE_LABELS[ev.details.role as InstitutionRole] ?? ev.details.role)}` : ''}</span><small>{day(ev.createdAt)} · {L(ev.by === 'HEAD' ? 'par toi' : 'par l’agent')}</small></li>)}</ul>}
        {deskHasMore(eventPage.page, eventPage.total) && <div className="c5-actions" style={{ marginTop: 10 }}><button type="button" className="c5-btn secondary small" onClick={moreEvents}>{L('Afficher plus')}</button></div>}
      </details>
    </>}
  </>;
}

/** Équipe d'un agent actif : organise le travail et les chiffres, ne change pas ce qu'il voit (journalisé). */
function TeamPicker({ agent, units, onDone, onError }: { agent: Agent; units: UnitRow[]; onDone: (msg: string) => void; onError: (msg: string) => void }) {
  const [busy, setBusy] = useState(false);
  const unit = units.find(u => u.id === agent.unitId) ?? null;
  const teams = units.filter(u => u.kind === 'TEAM' && (u.active || u.id === agent.teamId) && (u.id === agent.teamId || !teamError(u, unit, units)));
  async function change(teamId: string) {
    setBusy(true);
    try { await request(`/v2/desk/agents/${agent.id}/team`, { method: 'POST', body: JSON.stringify({ teamId: teamId || null }) }); onDone(L('Équipe enregistrée.')); }
    catch (x) { onError(message(x, 'Action impossible.')); }
    finally { setBusy(false); }
  }
  return <label className="gd-team"><span className="sr-only">{L('Équipe de')} {agent.name}</span><select className="c5-input" value={agent.teamId ?? ''} disabled={busy} onChange={e => void change(e.target.value)} aria-label={`${L('Équipe de')} ${agent.name}`}><option value="">{L('Sans équipe')}</option>{teams.map(t => <option key={t.id} value={t.id}>{t.name}{!t.active ? ` (${L('archivée')})` : ''}</option>)}</select></label>;
}

function RolePicker({ role, unitId, units, onRole, onUnit }: { role: InstitutionRole; unitId: string; units: UnitRow[]; onRole: (r: InstitutionRole) => void; onUnit: (id: string) => void }) {
  const need = ROLE_UNIT[role];
  const options = units.filter(u => u.active && (need === 'SITE' ? u.kind === 'SITE' : need === 'REGION' ? u.kind === 'REGION' : u.kind === 'REGION' || u.kind === 'SITE'));
  return <div className="gd-grid">
    <label className="c5-field">{L('Rôle')}<select className="c5-input" value={role} onChange={e => { onRole(e.target.value as InstitutionRole); onUnit(''); }}>{DESK_ROLES.map(r => <option key={r} value={r}>{L(ROLE_LABELS[r])}</option>)}</select><small className="gd-note">{L(ROLE_HINTS[role])}</small></label>
    {need !== 'NONE' && <label className="c5-field">{L(need === 'REGION' ? 'Sa région' : need === 'SITE' ? 'Son site' : need === 'REGION_OR_SITE' ? 'Sa région ou son site' : 'Rattaché à (facultatif)')}<select className="c5-input" value={unitId} onChange={e => onUnit(e.target.value)}><option value="">{L(need === 'OPTIONAL' ? 'Tout le guichet' : 'Choisis')}</option>{options.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select>{need !== 'OPTIONAL' && options.length === 0 && <small className="gd-note">{L('Crée d’abord une région ou un site dans « Organisation ».')}</small>}</label>}
  </div>;
}

function ChangeRole({ agent, units, onBack, onDone }: { agent: Agent; units: UnitRow[]; onBack: () => void; onDone: () => void }) {
  const [role, setRole] = useState<InstitutionRole>(agent.role);
  const [unitId, setUnitId] = useState(agent.unitId ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    const err = roleUnitError(role, units.find(u => u.id === unitId) ?? null);
    if (err) { setError(L(err)); return; }
    setBusy(true);
    try { await request(`/v2/desk/agents/${agent.id}/role`, { method: 'POST', body: JSON.stringify({ role, unitId: unitId || undefined }) }); onDone(); }
    catch (x) { setError(message(x, 'Action impossible.')); setBusy(false); }
  }
  return <>
    <button type="button" className="c5-btn secondary small" onClick={onBack}><ArrowLeft size={15} />{L('Retour aux agents')}</button>
    <C5Head eyebrow={L('Mes agents')} title={`${L('Rôle de')} ${agent.name}`} sub={agent.email} />
    <form className="c5-panel" style={{ display: 'grid', gap: 12 }} onSubmit={submit}>
      <RolePicker role={role} unitId={unitId} units={units} onRole={setRole} onUnit={setUnitId} />
      <p className="gd-note">{L('Si ce rôle ne suit pas de dossiers, confie d’abord ses dossiers en cours à un autre agent. Le changement est noté dans le journal des accès.')}</p>
      {error && <p role="alert" className="gd-error">{error}</p>}
      <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}><Check size={16} />{busy ? L('Enregistrement…') : L('Enregistrer le rôle')}</button><button type="button" className="c5-btn secondary" onClick={onBack}>{L('Annuler')}</button></div>
    </form>
  </>;
}

function AgentGroup({ title, empty, items, render }: { title: string; empty: string; items: Agent[]; render: (a: Agent) => ReactNode }) {
  return <section style={{ display: 'grid', gap: 8 }}>
    <h2 className="c5-panel-title">{L(title)} ({items.length})</h2>
    {items.length === 0 ? <p className="gd-note">{L(empty)}</p> : <ul className="gd-list">{items.map(a => <li key={a.id} className="gd-item">{render(a)}</li>)}</ul>}
  </section>;
}

function RemoveAgent({ agent, others, onBack, onDone }: { agent: Agent; others: Agent[]; onBack: () => void; onDone: (reassigned: number) => void }) {
  const [reason, setReason] = useState('');
  const [reassignTo, setReassignTo] = useState('HEAD');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const heir = reassignTo === 'HEAD' ? L('toi') : others.find(o => o.id === reassignTo)?.name ?? '';
  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    const err = deskRemovalError({ reason, reassignTo }, new Set(others.map(o => o.id)));
    if (err) { setError(L(err)); return; }
    setBusy(true);
    try { const r = await request<{ reassigned: number }>(`/v2/desk/agents/${agent.id}/deactivate`, { method: 'POST', body: JSON.stringify({ reason, reassignTo }) }); onDone(r.reassigned); }
    catch (x) { setError(message(x, 'Action impossible.')); setBusy(false); }
  }
  return <>
    <button type="button" className="c5-btn secondary small" onClick={onBack}><ArrowLeft size={15} />{L('Retour aux agents')}</button>
    <C5Head eyebrow={L('Mes agents')} title={`${L('Retirer l’accès de')} ${agent.name}`} sub={agent.email} />
    <form className="c5-panel" style={{ display: 'grid', gap: 12 }} onSubmit={submit}>
      <label className="c5-field">{L('Pourquoi retires-tu cet accès ?')}<select className="c5-input" value={reason} onChange={e => setReason(e.target.value)}>
        <option value="">{L('Choisis')}</option>{DESK_REMOVAL_REASONS.map(r => <option key={r.id} value={r.id}>{L(r.label)}</option>)}
      </select></label>
      <label className="c5-field">{L('Qui reprend ses dossiers en cours ?')}<select className="c5-input" value={reassignTo} onChange={e => setReassignTo(e.target.value)}>
        <option value="HEAD">{L('Moi, le responsable')}</option>{others.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select></label>
      <ul className="gd-docs">
        <li><span>{L('Son accès au guichet s’arrête tout de suite.')}</span></li>
        <li><span>{agent.openDossiers} {L('dossier(s) en cours passe(nt) à')} {heir}.</span></li>
        <li><span>{L('Les dossiers déjà remis aux entrepreneurs ne changent pas.')}</span></li>
        <li><span>{L('Le retrait est noté dans le journal des accès.')}</span></li>
      </ul>
      {error && <p role="alert" className="gd-error">{error}</p>}
      <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}><UserMinus size={16} />{busy ? L('Retrait…') : L('Retirer l’accès maintenant')}</button><button type="button" className="c5-btn secondary" onClick={onBack}>{L('Annuler')}</button></div>
    </form>
  </>;
}

/** Shown in the invited person's own space: they read the agent rules and accept or decline themselves. */
export function DeskInvitation({ invite, onAccepted, onLater }: { invite: { id: string; organization: string; country: string; expiresAt: string }; onAccepted: () => void; onLater: () => void }) {
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [declined, setDeclined] = useState(false);
  async function act(action: 'accept' | 'decline') {
    if (action === 'accept' && !ok) { setError(L('Lis et accepte les règles du guichet pour continuer.')); return; }
    setBusy(true); setError('');
    try { await request(`/v2/desk/invitations/${invite.id}/${action}`, { method: 'POST', body: JSON.stringify({ rulesAccepted: ok }) }); if (action === 'accept') onAccepted(); else setDeclined(true); }
    catch (x) { setError(message(x, 'Action impossible.')); }
    finally { setBusy(false); }
  }
  if (declined) return <section className="c5-panel"><p className="gd-ok"><Check size={16} />{L('Invitation refusée. Ton responsable est prévenu.')}</p></section>;
  return <section className="c5-panel gd" aria-label={L('Invitation au guichet numérique')}>
    <h2 className="c5-panel-title"><Users size={17} /> {invite.organization} {L('t’invite comme agent de son guichet numérique')}</h2>
    <p className="gd-note">{countryName(invite.country)} · {L('Valable jusqu’au')} {day(invite.expiresAt)}</p>
    <Rules items={DESK_AGENT_RULES} />
    <label className="gd-check"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /><span>{L('J’ai lu ces règles et je les accepte.')}</span></label>
    {error && <p role="alert" className="gd-error">{error}</p>}
    <div className="c5-actions">
      <button type="button" className="c5-btn" disabled={busy} onClick={() => void act('accept')}><Check size={16} />{L('Accepter et ouvrir le guichet')}</button>
      <button type="button" className="c5-btn secondary" disabled={busy} onClick={() => void act('decline')}>{L('Refuser')}</button>
      <button type="button" className="c5-btn secondary" disabled={busy} onClick={onLater}>{L('Plus tard')}</button>
    </div>
  </section>;
}
