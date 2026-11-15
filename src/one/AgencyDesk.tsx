// Guichet numérique des agences (GUDE-PME…): the only screens a desk account sees. The agent registers the
// entrepreneur, records the payment made at the desk, fills the dossier, uploads the acts signed on paper and
// hands the company over once it is created. The head sees every dossier of the agency and manages access.
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { reportLoadError } from './loadError';
import { ArrowLeft, Check, ClipboardList, Copy, Download, FileSignature, History, LoaderCircle, MessageCircle, Plus, Search, ShieldCheck, Upload, UserMinus, UserPlus, Users } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { C5Head, C5Shell } from './v5/Shell';
import { DossierExpress } from './v5/DossierExpress';
import { DossierTrack } from './v5/DossierTrack';
import { PartnerContractCard } from './PartnerContractCard';
import { PROFESSION_LABELS } from './partnerProfessions';
import { countryName } from './countries';
import { DESK_AGENT_RULES, DESK_FORM_LABELS, DESK_HEAD_RULES, DESK_LEGAL_FORMS, DESK_MAX_AGENTS, DESK_REMOVAL_REASONS, DESK_STAGES, deskAgentState, deskEntrepreneurError, deskInviteError, deskReceiptError, deskRemovalError, type DeskAgentState, type DeskAgentStatus, type DeskRole, type DeskStage } from './agencyDesk';
import type { UiLang } from './i18n';
import type { DocumentItem, RecordItem, Session, Workspace } from './types';
import './agencyDesk.css';

type Desk = { applicationId: string; organization: string; country: string; profession: string; role: DeskRole; name: string };
type Dossier = {
  id: string; businessId: string; businessName: string; legalForm: string; city: string; activity: string; firstName: string; lastName: string; phone: string | null;
  agentName: string; mine: boolean; recordId: string | null; recordStatus: string | null; stage: DeskStage;
  paidAmount: number | null; paidAt: string | null; receiptReference: string | null; signedScanDocumentId: string | null; signedScanAt: string | null;
  handoverExpiresAt: string | null; claimedAt: string | null; createdAt: string;
};
type Agent = { id: string; name: string; email: string; status: DeskAgentStatus; invitedAt: string | null; inviteExpiresAt: string | null; acceptedAt: string | null; createdAt: string; removedAt: string | null; removedReason: string | null; openDossiers: number };
type AgentEvent = { id: string; agentName: string; action: string; reason: string | null; reassigned: number; by: 'HEAD' | 'AGENT'; createdAt: string };
type Tab = 'dossiers' | 'new' | 'agents' | 'convention';

const money = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;
const day = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const toB64 = (f: File) => new Promise<string>((ok, ko) => { const r = new FileReader(); r.onerror = () => ko(new Error(L('Impossible d’ouvrir ce fichier.'))); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.readAsDataURL(f); });
const message = (e: unknown, fallback: string) => e instanceof Error ? e.message : L(fallback);
const stageLabel = (s: DeskStage) => L(DESK_STAGES.find(x => x.id === s)?.label ?? s);

export function AgencyDeskApp({ session, lang, setLang, onLogout }: { session: Session; lang: UiLang; setLang: (l: UiLang) => void; onLogout: () => void }) {
  const [desk, setDesk] = useState<Desk | null>(null);
  const [fee, setFee] = useState(20_000);
  const [items, setItems] = useState<Dossier[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('dossiers');
  const [openId, setOpenId] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { const r = await request<{ desk: Desk; fee: number; total?: number; items: Dossier[] }>('/v2/desk/dossiers', { fresh: true }); setDesk(r.desk); setFee(r.fee); setItems(r.items); setTotal(r.total ?? r.items.length); setError(''); }
    catch (e) { setError(message(e, 'Chargement impossible.')); setItems([]); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const head = desk?.role === 'HEAD' || session.desk === 'HEAD';
  const country = desk?.country ?? session.businesses[0]?.country ?? 'CI';
  const open = items?.find(i => i.id === openId) ?? null;
  const goTab = (t: Tab) => { setTab(t); setOpenId(null); window.scrollTo({ top: 0 }); };
  const navItems: { id: Tab; label: string; icon: typeof Users; show: boolean }[] = [
    { id: 'dossiers', label: head ? 'Tous les dossiers' : 'Mes dossiers', icon: ClipboardList, show: true },
    { id: 'new', label: 'Nouvel entrepreneur', icon: Plus, show: true },
    { id: 'agents', label: 'Mes agents', icon: Users, show: head },
    { id: 'convention', label: 'Ma convention', icon: FileSignature, show: head },
  ];
  const nav = <div className="gd-nav">
    {desk && <p className="gd-org"><strong>{desk.organization}</strong>{L(PROFESSION_LABELS[desk.profession] ?? desk.profession)} · {countryName(desk.country)}<br />{L(head ? 'Responsable du guichet' : 'Agent du guichet')} · {desk.name}</p>}
    {navItems.filter(n => n.show).map(n => <button key={n.id} type="button" className={`c5-link ${tab === n.id ? 'active' : ''}`} aria-current={tab === n.id ? 'page' : undefined} onClick={() => goTab(n.id)}><n.icon size={17} />{L(n.label)}</button>)}
  </div>;
  return <C5Shell appClass="one-app" active="partner" country={country} onNav={() => goTab('dossiers')} lang={lang} setLang={setLang} signedIn onLogout={onLogout} deskNav={nav}>
    <div className="gd">
      {error && <p role="alert" className="gd-error">{error}</p>}
      {items === null ? <p role="status"><LoaderCircle className="animate-spin" size={18} /> {L('Chargement du guichet…')}</p>
        : open ? <DossierDetail key={open.id} item={open} fee={fee} lang={lang} onBack={() => setOpenId(null)} onChanged={load} />
        : tab === 'new' ? <NewEntrepreneur fee={fee} onCreated={async d => { await load(); setTab('dossiers'); setOpenId(d.id); }} />
        : tab === 'agents' && head ? <Agents organization={desk?.organization ?? ''} />
        : tab === 'convention' && head ? <><C5Head eyebrow={L('Guichet numérique')} title={L('Ma convention')} /><PartnerContractCard /></>
        : <>{total > items.length && <p className="gd-note" role="status">{L('Tu vois les')} {items.length} {L('dossiers les plus récents sur')} {total}.</p>}<DossierList items={items} head={head} onOpen={id => { setOpenId(id); window.scrollTo({ top: 0 }); }} onNew={() => goTab('new')} /></>}
    </div>
  </C5Shell>;
}

function DossierList({ items, head, onOpen, onNew }: { items: Dossier[]; head: boolean; onOpen: (id: string) => void; onNew: () => void }) {
  const [stage, setStage] = useState<DeskStage | 'ALL'>('ALL');
  const [q, setQ] = useState('');
  const counts = useMemo(() => Object.fromEntries(DESK_STAGES.map(s => [s.id, items.filter(i => i.stage === s.id).length])) as Record<DeskStage, number>, [items]);
  const needle = q.trim().toLowerCase();
  const shown = items.filter(i => (stage === 'ALL' || i.stage === stage) && (!needle || `${i.firstName} ${i.lastName} ${i.businessName} ${i.agentName}`.toLowerCase().includes(needle)));
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L(head ? 'Tous les dossiers du guichet' : 'Mes dossiers')} sub={L('Tu fais tout pour l’entrepreneur, jusqu’à la création de son entreprise.')} />
    <div className="c5-actions"><button type="button" className="c5-btn" onClick={onNew}><UserPlus size={16} />{L('Nouvel entrepreneur')}</button></div>
    <div className="gd-counters" role="group" aria-label={L('Filtrer par étape')}>
      <button type="button" className={stage === 'ALL' ? 'on' : ''} onClick={() => setStage('ALL')}>{L('Tous')} · {items.length}</button>
      {DESK_STAGES.map(s => <button key={s.id} type="button" className={stage === s.id ? 'on' : ''} onClick={() => setStage(s.id)}>{L(s.label)} · {counts[s.id]}</button>)}
    </div>
    <label className="c5-field"><span><Search size={13} /> {L('Chercher un entrepreneur ou une entreprise')}</span><input className="c5-input" value={q} onChange={e => setQ(e.target.value)} /></label>
    {shown.length === 0 ? <section className="c5-panel"><p className="gd-note">{L(items.length ? 'Aucun dossier à cette étape.' : 'Aucun dossier pour le moment. Commence par « Nouvel entrepreneur ».')}</p></section>
      : <ul className="gd-list">{shown.map(i => <li key={i.id} className="gd-item">
        <div><strong>{i.firstName} {i.lastName}</strong><small>{i.businessName} · {L(DESK_FORM_LABELS[i.legalForm as keyof typeof DESK_FORM_LABELS] ?? i.legalForm)} · {i.city}{head ? ` · ${L('Agent')} : ${i.agentName}` : ''}</small></div>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span className={`c5-badge ${i.stage === 'CREATED' || i.stage === 'HANDED_OVER' ? 'accent' : 'warm'}`}>{stageLabel(i.stage)}</span><button type="button" className="c5-btn secondary small" onClick={() => onOpen(i.id)}>{L('Ouvrir')} →</button></span>
      </li>)}</ul>}
  </>;
}

function NewEntrepreneur({ fee, onCreated }: { fee: number; onCreated: (d: Dossier) => Promise<void> }) {
  const [f, setF] = useState({ firstName: '', lastName: '', phone: '', companyName: '', legalForm: 'SARLU', activity: '', city: '' });
  const [paperMandate, setPaperMandate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    const input = { ...f, phone: f.phone.trim() || undefined, paperMandate };
    const err = deskEntrepreneurError(input);
    if (err) { setError(L(err)); return; }
    setBusy(true);
    try { await onCreated(await request<Dossier>('/v2/desk/dossiers', { method: 'POST', body: JSON.stringify(input) })); }
    catch (x) { setError(message(x, 'Enregistrement impossible.')); }
    finally { setBusy(false); }
  }
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L('Nouvel entrepreneur')} sub={L('L’entrepreneur est devant toi : tu remplis tout pour lui.')} />
    <form className="c5-panel" onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
      <div className="gd-grid">
        <label className="c5-field">{L('Prénom')}<input className="c5-input" required maxLength={60} value={f.firstName} onChange={set('firstName')} /></label>
        <label className="c5-field">{L('Nom')}<input className="c5-input" required maxLength={60} value={f.lastName} onChange={set('lastName')} /></label>
        <label className="c5-field">{L('Téléphone WhatsApp (facultatif)')}<input className="c5-input" type="tel" maxLength={30} value={f.phone} onChange={set('phone')} /></label>
        <label className="c5-field">{L('Nom de l’entreprise')}<input className="c5-input" required maxLength={120} value={f.companyName} onChange={set('companyName')} /></label>
        <label className="c5-field">{L('Forme de l’entreprise')}<select className="c5-input" value={f.legalForm} onChange={set('legalForm')}>{DESK_LEGAL_FORMS.map(c => <option key={c} value={c}>{L(DESK_FORM_LABELS[c])}</option>)}</select></label>
        <label className="c5-field">{L('Activité')}<input className="c5-input" required maxLength={400} value={f.activity} onChange={set('activity')} /></label>
        <label className="c5-field">{L('Ville')}<input className="c5-input" required maxLength={120} value={f.city} onChange={set('city')} /></label>
      </div>
      <label className="c5-check"><input type="checkbox" checked={paperMandate} onChange={e => setPaperMandate(e.target.checked)} /><span>{L('L’entrepreneur a signé son mandat sur papier au guichet : il me charge de faire toutes les démarches pour lui.')}</span></label>
      <p className="gd-note">{L('Ensuite : tu encaisses')} {money(fee)} {L('au guichet, tu remplis le dossier, puis tu fais signer les actes sur papier.')}</p>
      {error && <p role="alert" className="gd-error">{error}</p>}
      <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}>{busy ? L('Enregistrement…') : L('Enregistrer l’entrepreneur')}</button></div>
    </form>
  </>;
}

function Steps({ stage }: { stage: DeskStage }) {
  const at = DESK_STAGES.findIndex(s => s.id === stage);
  return <ol className="gd-steps" aria-label={L('Étapes du dossier')}>{DESK_STAGES.map((s, i) => <li key={s.id} className={i < at || stage === 'HANDED_OVER' ? 'done' : i === at ? 'now' : ''}><b>{i < at || stage === 'HANDED_OVER' ? <Check size={12} /> : i + 1}</b>{L(s.label)}</li>)}</ol>;
}

async function downloadDoc(businessId: string, doc: DocumentItem) {
  const file = await request<{ contentBase64: string; mimeType: string }>(`/v2/businesses/${businessId}/documents/${doc.id}/download`);
  const bin = atob(file.contentBase64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: file.mimeType }));
  const a = document.createElement('a'); a.href = url; a.download = doc.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function DocList({ businessId, docs }: { businessId: string; docs: DocumentItem[] }) {
  const [error, setError] = useState('');
  if (!docs.length) return <p className="gd-note">{L('Les documents apparaissent ici dès qu’ils sont prêts.')}</p>;
  return <>
    <ul className="gd-docs">{docs.map(d => <li key={d.id}><span>{d.name}</span><button type="button" className="c5-btn secondary small" onClick={() => void downloadDoc(businessId, d).catch(e => setError(message(e, 'Téléchargement impossible.')))}><Download size={14} />{L('Télécharger')}</button></li>)}</ul>
    {error && <p role="alert" className="gd-error">{error}</p>}
  </>;
}

function DossierDetail({ item, fee, lang, onBack, onChanged }: { item: Dossier; fee: number; lang: UiLang; onBack: () => void; onChanged: () => Promise<void> }) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [error, setError] = useState('');
  const canAct = item.mine && !item.claimedAt;
  const loadWs = useCallback(async () => {
    if (!canAct) return;
    try { setWs(await request<Workspace>(`/v2/businesses/${item.businessId}/workspace`, { fresh: true })); }
    catch (e) { setError(message(e, 'Chargement impossible.')); }
  }, [canAct, item.businessId]);
  useEffect(() => { void loadWs(); }, [loadWs]);
  const refresh = useCallback(async () => { await loadWs(); await onChanged(); }, [loadWs, onChanged]);
  const record: RecordItem | undefined = ws?.records.filter(r => r.kind === 'formalizations').sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))[0];
  const generated = (ws?.documents ?? []).filter(d => d.category === 'Formalisation' || /statuts|formulaire|déclaration|acte|cepici/i.test(d.name));
  return <>
    <button type="button" className="c5-btn secondary small gd-noprint" onClick={onBack} style={{ justifySelf: 'start' }}><ArrowLeft size={15} />{L('Retour aux dossiers')}</button>
    <C5Head eyebrow={`${L('Guichet numérique')} · ${item.businessName}`} title={`${item.firstName} ${item.lastName}`} sub={`${L(DESK_FORM_LABELS[item.legalForm as keyof typeof DESK_FORM_LABELS] ?? item.legalForm)} · ${item.activity} · ${item.city}${item.mine ? '' : ` · ${L('Agent')} : ${item.agentName}`}`} />
    <Steps stage={item.stage} />
    {error && <p role="alert" className="gd-error">{error}</p>}
    {!item.mine && <section className="c5-panel"><p className="gd-note">{L('Ce dossier est suivi par')} {item.agentName}. {L('Tu vois où il en est ; seul son agent peut agir dessus.')}</p></section>}

    <Payment item={item} fee={fee} canAct={canAct} onDone={refresh} />

    {canAct && !ws && !error && <p role="status"><LoaderCircle className="animate-spin" size={18} /> {L('Chargement du dossier…')}</p>}
    {canAct && ws && (!record || record.status === 'DRAFT') && <section style={{ display: 'grid', gap: 12 }}>
      <p className="gd-note">{L('Tu remplis le dossier de')} {item.firstName} {item.lastName}. {L('Prends sa pièce d’identité en photo et coche la confirmation à la fin.')}</p>
      <DossierExpress key={record?.id ?? 'new'} business={ws.business} {...(record ? { record } : {})} documents={ws.documents} lang={lang} contactDefault={item.phone ?? ''} onRefresh={refresh} onCreated={() => void refresh()} />
    </section>}
    {canAct && ws && record && record.status !== 'DRAFT' && <DossierTrack record={record} businessId={item.businessId} onRefresh={refresh} />}

    {canAct && ws && item.stage === 'SIGNATURE' && <PaperSignature item={item} docs={generated} onDone={refresh} />}
    {item.signedScanAt && <section className="c5-panel"><p className="gd-ok"><Check size={16} />{L('Actes signés sur papier envoyés le')} {day(item.signedScanAt)}</p></section>}

    {(item.stage === 'CREATED' || item.stage === 'HANDED_OVER') && <Handover item={item} docs={ws?.documents ?? []} canAct={canAct} />}
  </>;
}

function Payment({ item, fee, canAct, onDone }: { item: Dossier; fee: number; canAct: boolean; onDone: () => Promise<void> }) {
  const [receipt, setReceipt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (item.paidAt) return <section className="c5-panel"><p className="gd-ok"><Check size={16} />{L('Payé au guichet')} : {money(item.paidAmount ?? fee)} · {L('reçu n°')} {item.receiptReference} · {day(item.paidAt)}</p></section>;
  if (!canAct) return <section className="c5-panel"><p className="gd-note">{L('Paiement au guichet pas encore enregistré.')}</p></section>;
  async function pay(e: FormEvent) {
    e.preventDefault(); setError('');
    const err = deskReceiptError(receipt);
    if (err) { setError(L(err)); return; }
    setBusy(true);
    try { await request(`/v2/desk/dossiers/${item.id}/payment`, { method: 'POST', body: JSON.stringify({ receiptReference: receipt.trim() }) }); await onDone(); }
    catch (x) { setError(message(x, 'Enregistrement impossible.')); }
    finally { setBusy(false); }
  }
  return <form className="c5-panel" onSubmit={pay} style={{ display: 'grid', gap: 10 }}>
    <h2 className="c5-panel-title">{L('1. Paiement au guichet')}</h2>
    <p className="gd-note">{L('L’entrepreneur paie')} {money(fee)} {L('au guichet. Donne-lui un reçu, puis écris son numéro ici. Une fois enregistré, le paiement ne peut plus être modifié.')}</p>
    <div className="gd-inline"><label className="c5-field">{L('Numéro du reçu')}<input className="c5-input" required maxLength={60} value={receipt} onChange={e => setReceipt(e.target.value)} /></label>
      <button className="c5-btn" type="submit" disabled={busy}>{busy ? L('Enregistrement…') : `${L('Enregistrer le paiement de')} ${money(fee)}`}</button></div>
    {error && <p role="alert" className="gd-error">{error}</p>}
  </form>;
}

function PaperSignature({ item, docs, onDone }: { item: Dossier; docs: DocumentItem[]; onDone: () => Promise<void> }) {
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
    <p className="gd-note">{L('Legalis Africa a validé le dossier. Imprime les actes, fais-les signer par l’entrepreneur au guichet, puis envoie le scan. Le dépôt se fait seulement après.')}</p>
    <DocList businessId={item.businessId} docs={docs} />
    <label className="c5-btn" style={{ justifySelf: 'start', cursor: busy ? 'wait' : 'pointer' }}><Upload size={16} />{busy ? L('Envoi…') : L('Envoyer le scan des actes signés')}<input type="file" accept="application/pdf,image/png,image/jpeg" hidden disabled={busy} onChange={e => void upload(e.target.files?.[0])} /></label>
    {error && <p role="alert" className="gd-error">{error}</p>}
  </section>;
}

function Handover({ item, docs, canAct }: { item: Dossier; docs: DocumentItem[]; canAct: boolean }) {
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
const EVENT_LABELS: Record<string, string> = { INVITED: 'Invitation envoyée', ACCEPTED: 'Invitation acceptée', DECLINED: 'Invitation refusée', CANCELLED: 'Invitation annulée', REMOVED: 'Accès retiré' };
const reasonLabel = (id: string | null) => L(DESK_REMOVAL_REASONS.find(r => r.id === id)?.label ?? '');

function Agents({ organization }: { organization: string }) {
  const [items, setItems] = useState<Agent[] | null>(null);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [email, setEmail] = useState('');
  const [confirmMember, setConfirmMember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [removing, setRemoving] = useState<Agent | null>(null);
  const load = useCallback(() => {
    request<Agent[]>('/v2/desk/agents', { fresh: true }).then(setItems).catch(e => { setItems([]); setError(message(e, 'Chargement impossible.')); });
    request<AgentEvent[]>('/v2/desk/agents/events', { fresh: true }).then(setEvents).catch(e => { reportLoadError(e); setEvents([]); });
  }, []);
  useEffect(load, [load]);
  const now = Date.now();
  const withState = (items ?? []).map(a => ({ ...a, state: deskAgentState({ status: a.status, inviteExpiresAt: a.inviteExpiresAt }, now) }));
  const active = withState.filter(a => a.state === 'ACTIVE');
  const pending = withState.filter(a => a.state === 'PENDING');
  const past = withState.filter(a => a.state !== 'ACTIVE' && a.state !== 'PENDING');
  const seats = active.length + pending.length;
  async function invite(e: FormEvent) {
    e.preventDefault(); setError(''); setDone('');
    const err = deskInviteError({ email, confirmMember }, seats);
    if (err) { setError(L(err)); return; }
    setBusy(true);
    try { await request('/v2/desk/agents', { method: 'POST', body: JSON.stringify({ email: email.trim(), confirmMember }) }); setEmail(''); setConfirmMember(false); setDone(L('Invitation envoyée. L’agent doit l’accepter depuis son compte dans les 7 jours.')); load(); }
    catch (x) { setError(message(x, 'Invitation impossible.')); }
    finally { setBusy(false); }
  }
  async function cancel(a: Agent) {
    setError(''); setDone('');
    try { await request(`/v2/desk/agents/${a.id}/cancel`, { method: 'POST', body: '{}' }); setDone(L('Invitation annulée.')); load(); }
    catch (x) { setError(message(x, 'Action impossible.')); }
  }
  if (removing) return <RemoveAgent agent={removing} others={active.filter(a => a.id !== removing.id)} onBack={() => setRemoving(null)} onDone={n => { setRemoving(null); setDone(`${L('Accès retiré.')} ${n} ${L('dossier(s) en cours confié(s).')}`); load(); }} />;
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L('Mes agents')} sub={`${seats} / ${DESK_MAX_AGENTS} ${L('agents ou invitations')}`} />
    <section className="c5-panel" style={{ display: 'grid', gap: 10 }}>
      <h2 className="c5-panel-title"><ShieldCheck size={17} /> {L('Les règles du responsable')}</h2>
      <Rules items={DESK_HEAD_RULES} />
    </section>
    <form className="c5-panel" style={{ display: 'grid', gap: 12 }} onSubmit={invite}>
      <h2 className="c5-panel-title"><UserPlus size={17} /> {L('Inviter un agent')}</h2>
      <label className="c5-field">{L('Adresse e-mail du compte Sankofa One de l’agent')}<input className="c5-input" type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="gd-check"><input type="checkbox" checked={confirmMember} onChange={e => setConfirmMember(e.target.checked)} /><span>{L('Je confirme que cette personne travaille pour')} {organization} {L('et que ce compte lui est réservé.')}</span></label>
      <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}><UserPlus size={16} />{busy ? L('Envoi…') : L('Envoyer l’invitation')}</button></div>
    </form>
    {error && <p role="alert" className="gd-error">{error}</p>}
    {done && <p role="status" className="gd-ok"><Check size={16} />{done}</p>}
    {items === null ? <p role="status"><LoaderCircle className="animate-spin" size={18} /></p> : <>
      <AgentGroup title="Agents actifs" empty="Aucun agent actif pour le moment." items={active} render={a => <><div><strong>{a.name}</strong><small>{a.email} · {L('depuis le')} {day(a.acceptedAt ?? a.createdAt)} · {a.openDossiers} {L('dossier(s) en cours')}</small></div><button type="button" className="c5-btn secondary small" onClick={() => { setError(''); setDone(''); setRemoving(a); }}><UserMinus size={15} />{L('Retirer l’accès')}</button></>} />
      {pending.length > 0 && <AgentGroup title="Invitations en attente" empty="" items={pending} render={a => <><div><strong>{a.name}</strong><small>{a.email} · {L('valable jusqu’au')} {day(a.inviteExpiresAt)}</small></div><button type="button" className="c5-btn secondary small" onClick={() => void cancel(a)}>{L('Annuler l’invitation')}</button></>} />}
      {past.length > 0 && <details className="c5-panel"><summary className="c5-panel-title">{L('Anciens agents et invitations')} ({past.length})</summary>
        <ul className="gd-list" style={{ marginTop: 10 }}>{past.map(a => <li key={a.id} className="gd-item"><div><strong>{a.name}</strong><small>{a.email} · {L(STATE_LABELS[a.state])}{a.removedAt ? ` ${L('le')} ${day(a.removedAt)}` : ''}{a.removedReason ? ` · ${reasonLabel(a.removedReason)}` : ''}</small></div></li>)}</ul>
      </details>}
      <details className="c5-panel"><summary className="c5-panel-title"><History size={16} /> {L('Journal des accès')} ({events.length})</summary>
        {events.length === 0 ? <p className="gd-note" style={{ marginTop: 10 }}>{L('Rien pour le moment.')}</p>
          : <ul className="gd-docs" style={{ marginTop: 10 }}>{events.map(ev => <li key={ev.id}><span><strong>{L(EVENT_LABELS[ev.action] ?? ev.action)}</strong> · {ev.agentName}{ev.reason ? ` · ${reasonLabel(ev.reason)}` : ''}{ev.action === 'REMOVED' ? ` · ${ev.reassigned} ${L('dossier(s) confié(s)')}` : ''}</span><small>{day(ev.createdAt)} · {L(ev.by === 'HEAD' ? 'par toi' : 'par l’agent')}</small></li>)}</ul>}
      </details>
    </>}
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
