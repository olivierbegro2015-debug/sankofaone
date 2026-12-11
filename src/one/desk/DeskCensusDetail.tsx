// Fiche d'un entrepreneur recensé : les 16 étapes, le diagnostic et le parcours, le dossier de création (agent qui
// le suit), le contrôle juridique (contrôleur du guichet, jamais celui qui a préparé), les frais, les retours de
// l'administration, la remise, la supervision et le journal. Every action is re-checked by the engine.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, Check, Download, FileCheck2, History, LoaderCircle, Scale, Upload, Wallet } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import { fcfa } from '../money';
import { C5Head } from '../v5/Shell';
import { DossierExpress } from '../v5/DossierExpress';
import { DossierTrack } from '../v5/DossierTrack';
import { readFileBase64 } from '../fileBase64';
import { reportLoadError } from '../loadError';
import { PaperSignature, Handover, type Dossier as LegacyDossier } from '../AgencyDesk';
import { DESK_FORM_LABELS } from '../agencyDesk';
import { formName } from '../countryForms';
import { ABANDON_REASONS, CHANNELS, NEEDS, PATH_LABELS, SECTORS, SITUATIONS, revenueBandLabel, type OrientationPath, type RevenueBand, type Situation } from './census';
import { FLOW, flowLabel } from './flow';
import { reached } from './stats';
import { RISKS } from './followup';
import { AidCard } from './DeskAid';
import { SharingConsentCard } from './DeskSharing';
import { countryPack } from '../countries';
import type { UiLang } from '../i18n';
import type { DocumentItem, RecordItem, Workspace } from '../types';
import { day, errorText, type CensusDetail as Detail, type MemberRow, type ReviewView } from './types';

const label = <T extends { id: string; label: string }>(list: readonly T[], id: string | null | undefined) => L(list.find(x => x.id === id)?.label ?? (id ?? ''));
type Act = (action: string, body?: Record<string, unknown>) => Promise<boolean>;

export function DeskCensusDetail({ id, organization, lang, onBack }: { id: string; organization: string; lang: UiLang; onBack: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setError('');
    try { setD(await request<Detail>(`/v2/desk/census/${id}`, { fresh: true })); setError(''); }
    catch (e) { setError(errorText(e, L('Chargement impossible.'))); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  const act: Act = async (action, body = {}) => {
    setBusy(true); setError('');
    try { setD(await request<Detail>(`/v2/desk/census/${id}/${action}`, { method: 'POST', body: JSON.stringify(body) })); return true; }
    catch (e) { setError(errorText(e, L('Action impossible.'))); return false; }
    finally { setBusy(false); }
  };
  if (!d) return <>{error ? <><p role="alert" className="gd-error">{error}</p><button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button></> : <p role="status"><LoaderCircle className="animate-spin" size={18} /> {L('Chargement du dossier…')}</p>}<button type="button" className="c5-btn secondary small" onClick={onBack}><ArrowLeft size={15} />{L('Retour aux dossiers')}</button></>;
  const can = (a: string) => d.can.actions.includes(a as never);
  return <>
    <button type="button" className="c5-btn secondary small gd-noprint" onClick={onBack} style={{ justifySelf: 'start' }}><ArrowLeft size={15} />{L('Retour aux dossiers')}</button>
    <C5Head eyebrow={`${L('Guichet numérique')} · ${d.reference}`} title={d.name} sub={`${d.trade} · ${d.commune} · ${d.city}${d.agentName ? ` · ${L('Suivi par')} ${d.agentName}` : ''}`} />
    <div className="gd-counters">
      <span className="c5-badge accent">{L(flowLabel(d.status))} · {L('depuis le')} {day(d.statusAt)}</span>
      {d.late && <span className="c5-badge warm"><AlertTriangle size={12} /> {L('En retard sur les repères internes')}</span>}
      {d.abandonedAt && <span className="c5-badge">{L('Dossier arrêté')} · {label(ABANDON_REASONS, d.abandonReason)}</span>}
      {d.duplicateOf && <span className="c5-badge">{L('Marqué comme doublon')}</span>}
    </div>
    <Flow d={d} />
    {error && <p role="alert" className="gd-error">{error}</p>}
    {d.risks.length > 0 && <section className="c5-panel" role="status"><p className="gd-note"><AlertTriangle size={14} /> {L('À surveiller')} : {d.risks.map(r => L(RISKS[r])).join(' ; ')}.</p></section>}
    {d.blockers.length > 0 && <section className="c5-panel"><p className="gd-note"><AlertTriangle size={14} /> {L('Avant le dépôt')} : {d.blockers.map(b => L(b === 'SIGNATURE' ? 'faire signer les actes et envoyer le scan' : 'enregistrer le paiement de la part de l’entrepreneur')).join(' ; ')}.</p></section>}

    <Orientation d={d} act={act} busy={busy} />
    {can('open') && d.can.holder && <OpenDossier d={d} act={act} busy={busy} />}
    {d.dossier && d.can.holder && !d.dossier.claimedAt && <DossierWork d={d} lang={lang} onChanged={load} />}
    {d.dossier?.claimedAt && <section className="c5-panel"><p className="gd-ok"><Check size={16} />{L('Entreprise remise à l’entrepreneur le')} {day(d.dossier.claimedAt)}. {L('Il la gère depuis son propre compte.')}</p></section>}
    {d.can.review && <LegalReview d={d} act={act} busy={busy} />}
    {d.dossier && !d.can.review && d.dossier.recordStatus === 'IN_REVIEW' && <section className="c5-panel"><p className="gd-note"><Scale size={14} /> {L('Le dossier attend le contrôle juridique d’un contrôleur du guichet (jamais celui qui l’a préparé).')}</p></section>}
    {d.aid && <AidCard aid={d.aid} act={act} busy={busy} />}
    {d.sharing && <SharingConsentCard sharing={d.sharing} act={act} busy={busy} />}
    {d.charges.length > 0 && <Charges d={d} organization={organization} act={act} busy={busy} />}
    {d.can.holder && <AdminFeedback d={d} act={act} busy={busy} />}
    {d.followup.length > 0 && <Followup d={d} act={act} busy={busy} />}
    {(d.can.supervise || d.can.holder) && <Supervision d={d} act={act} busy={busy} />}
    <Facts d={d} />
    {d.events.length > 0 && <details className="c5-panel"><summary className="c5-panel-title"><History size={16} /> {L('Journal du dossier')} ({d.events.length})</summary>
      <ul className="gd-docs" style={{ marginTop: 10 }}>{d.events.map(e => <li key={e.id}><span><strong>{L(EVENT_LABELS[e.action] ?? e.action)}</strong>{e.to ? ` → ${L(flowLabel(e.to))}` : ''}{e.note ? ` · ${e.note}` : ''}</span><small>{new Date(e.createdAt).toLocaleString('fr-FR')} · {e.by}</small></li>)}</ul>
      <p className="gd-note" style={{ marginTop: 8 }}>{L('Ce journal ne peut être ni modifié ni effacé.')}</p>
    </details>}
  </>;
}

const EVENT_LABELS: Record<string, string> = {
  CENSUS_CREATED: 'Recensement', BACKFILLED: 'Repris dans le suivi', STATUS: 'Nouvelle étape', DIAGNOSED: 'Situation confirmée', ORIENTED: 'Parcours choisi', DOSSIER_OPENED: 'Dossier ouvert',
  ASSIGNED: 'Dossier confié', LEGAL_REVIEW_APPROVED: 'Contrôle juridique : validé', LEGAL_REVIEW_RETURNED: 'Contrôle juridique : renvoyé', PAYMENT_RECORDED: 'Paiement enregistré',
  ADMIN_PROCESSING: 'En traitement à l’administration', COMPLEMENT_REQUESTED: 'Complément demandé', COMPLEMENT_SENT: 'Complément envoyé', OFFICIAL_REFUSAL_RECORDED: 'Refus officiel enregistré',
  DOCUMENTS_DELIVERED: 'Documents remis', FOLLOWUP_STARTED: 'Accompagnement commencé', FOLLOWUP_DONE: 'Rendez-vous de suivi noté', ABANDONED: 'Dossier arrêté', RESUMED: 'Dossier repris', MARKED_DUPLICATE: 'Marqué comme doublon', DUPLICATE_CLEARED: 'Pas un doublon', AGENCY_SETTLED: 'Part de l’agence réglée',
  SHARING_YES: 'Oui au partage de ses données', SHARING_WITHDRAWN: 'Accord de partage retiré', AID_PROPOSED: 'Aide proposée', AID_VALIDATED: 'Aide validée', AID_REJECTED: 'Aide refusée', AID_WITHDRAWN: 'Aide retirée',
};

function Flow({ d }: { d: Detail }) {
  const row = { status: d.status, milestones: d.milestones };
  const steps = FLOW.filter(s => s.id !== 'REFUS_OFFICIEL' || d.status === 'REFUS_OFFICIEL').filter(s => !['EN_INSTRUCTION', 'COMPLEMENT_DEMANDE'].includes(s.id) || reached(row, s.id) || d.status === s.id);
  return <details className="c5-panel"><summary className="c5-panel-title">{L('Les étapes')} · {FLOW.findIndex(f => f.id === d.status) + 1} / {FLOW.length}</summary>
    <ol className="gd-steps" style={{ marginTop: 10 }}>{steps.map((s, i) => { const done = reached(row, s.id) && s.id !== d.status; return <li key={s.id} className={s.id === d.status ? 'now' : done ? 'done' : ''}><b>{done ? <Check size={12} /> : i + 1}</b>{L(s.label)}</li>; })}</ol>
  </details>;
}

function Panel({ icon, title, children }: { icon?: ReactNode; title: string; children: ReactNode }) {
  return <section className="c5-panel" style={{ display: 'grid', gap: 12 }}><h2 className="c5-panel-title">{icon} {L(title)}</h2>{children}</section>;
}

function Orientation({ d, act, busy }: { d: Detail; act: Act; busy: boolean }) {
  const [situation, setSituation] = useState<Situation>(d.situation ?? d.proposedSituation);
  const [note, setNote] = useState(d.situationNote ?? '');
  const o = d.orientation;
  const [path, setPath] = useState<OrientationPath>(d.path ?? o.paths[0]!);
  const [form, setForm] = useState(d.form ?? o.forms[0]?.form ?? '');
  const editDiag = d.can.holder && d.can.actions.includes('diagnose');
  const editPath = d.can.holder && d.can.actions.includes('orient');
  return <Panel title="Situation et parcours">
    <p className="gd-note">{L('Proposition automatique')} : <strong>{label(SITUATIONS, d.proposedSituation)}</strong>. {L('C’est une proposition : tu confirmes avec l’entrepreneur. Aucun statut juridique n’est donné ici.')}</p>
    {o.alerts.map(a => <p key={a} className="gd-note"><AlertTriangle size={14} /> {L(a)}</p>)}
    {editDiag ? <form onSubmit={(e: FormEvent) => { e.preventDefault(); void act('diagnose', { situation, note }); }} style={{ display: 'grid', gap: 10 }}>
      <fieldset className="c5-field" style={{ border: 0, padding: 0, margin: 0 }}><legend>{L('Situation réelle de l’activité')}</legend>
        <div className="gd-counters">{SITUATIONS.map(s => <button key={s.id} type="button" className={situation === s.id ? 'on' : ''} aria-pressed={situation === s.id} onClick={() => setSituation(s.id)}>{L(s.label)}</button>)}</div></fieldset>
      {situation !== d.proposedSituation && <label className="c5-field">{L('Pourquoi une autre situation que celle proposée ?')}<input className="c5-input" maxLength={1000} value={note} onChange={e => setNote(e.target.value)} /></label>}
      <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}><Check size={16} />{L(d.diagnosedAt ? 'Mettre à jour la situation' : 'Confirmer la situation')}</button></div>
    </form> : d.situation && <p className="gd-ok"><Check size={16} />{L('Situation confirmée')} : {label(SITUATIONS, d.situation)}{d.situationNote ? ` · ${d.situationNote}` : ''}</p>}
    {(d.diagnosedAt || d.path) && <div style={{ display: 'grid', gap: 8 }}>
      <p className="gd-note"><strong>{L(o.path)}</strong></p>
      <ol className="gd-rules">{o.steps.map((s, i) => <li key={s}><b>{i + 1}</b><span>{L(s)}</span></li>)}</ol>
      <ul className="gd-docs">
        <li><span>{L('Pièces')}</span><span>{o.documents.map(x => L(x)).join(' ; ')}</span></li>
        <li><span>{L('Délais')}</span><span>{L(o.delay)}</span></li>
        <li><span>{L('Coûts')}</span><span>{L(o.cost)}</span></li>
      </ul>
    </div>}
    {editPath ? <form onSubmit={(e: FormEvent) => { e.preventDefault(); void act('orient', { path, form }); }} style={{ display: 'grid', gap: 10 }}>
      <fieldset className="c5-field" style={{ border: 0, padding: 0, margin: 0 }}><legend>{L('Parcours choisi avec l’entrepreneur')}</legend>
        <div className="gd-counters">{o.paths.map(p => <button key={p} type="button" className={path === p ? 'on' : ''} aria-pressed={path === p} onClick={() => setPath(p)}>{L(PATH_LABELS[p])}</button>)}</div></fieldset>
      {path === 'FORMALIZE' && <fieldset className="c5-field" style={{ border: 0, padding: 0, margin: 0 }}><legend>{L('Forme de l’entreprise')}</legend>
        <ul className="gd-list">{o.forms.map(f => <li key={f.form} className="gd-item"><label className="gd-check" style={{ width: '100%' }}><input type="radio" name="gd-form" checked={form === f.form} onChange={() => setForm(f.form)} /><span><strong>{L(f.label)}</strong><small style={{ display: 'block' }}>{L(f.why)}</small></span></label></li>)}</ul></fieldset>}
      <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}><Check size={16} />{L('Valider ce parcours')}</button></div>
    </form> : d.path && <p className="gd-ok"><Check size={16} />{L('Parcours')} : {L(PATH_LABELS[d.path])}{d.form ? ` · ${L(formName(d.form, d.country, DESK_FORM_LABELS[d.form as keyof typeof DESK_FORM_LABELS] ?? d.form))}` : ''}</p>}
    {d.path === 'LINK_EXISTING' && <p className="gd-note">{L('L’entrepreneur crée son compte SANKOFA ONE, puis ajoute lui-même son entreprise déjà immatriculée (« Mon entreprise existe déjà »). Legalis Africa vérifie le certificat.')}</p>}
  </Panel>;
}

function OpenDossier({ d, act, busy }: { d: Detail; act: Act; busy: boolean }) {
  const [companyName, setCompanyName] = useState(d.usualName || '');
  const [firstName, setFirstName] = useState(d.firstName);
  const [lastName, setLastName] = useState(d.lastName);
  const [mandate, setMandate] = useState(false);
  const [mandateReference, setMandateReference] = useState('');
  return <form className="c5-panel" style={{ display: 'grid', gap: 12 }} onSubmit={(e: FormEvent) => { e.preventDefault(); void act('open', { companyName, firstName, lastName, mandate, mandateReference }); }}>
    <h2 className="c5-panel-title">{L('Ouvrir le dossier de création')}</h2>
    <div className="gd-grid">
      <label className="c5-field">{L('Nom de l’entreprise')}<input className="c5-input" required maxLength={120} value={companyName} onChange={e => setCompanyName(e.target.value)} /></label>
      {!d.firstName && <label className="c5-field">{L('Prénom de l’entrepreneur')}<input className="c5-input" required maxLength={60} value={firstName} onChange={e => setFirstName(e.target.value)} /></label>}
      {!d.lastName && <label className="c5-field">{L('Nom de l’entrepreneur')}<input className="c5-input" required maxLength={60} value={lastName} onChange={e => setLastName(e.target.value)} /></label>}
    </div>
    {!d.mandateAt && <>
      <label className="gd-check"><input type="checkbox" checked={mandate} onChange={e => setMandate(e.target.checked)} /><span>{L('L’entrepreneur a signé son mandat sur papier : il me charge de faire toutes les démarches pour lui.')}</span></label>
      <label className="c5-field">{L('Numéro du mandat papier (facultatif)')}<input className="c5-input" maxLength={60} value={mandateReference} onChange={e => setMandateReference(e.target.value)} /></label>
    </>}
    <p className="gd-note">{L('Aucun paiement n’est demandé pour ouvrir le dossier. Les frais suivent la convention du guichet.')}</p>
    <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}>{busy ? L('Ouverture…') : L('Ouvrir le dossier')}</button></div>
  </form>;
}

function DossierWork({ d, lang, onChanged }: { d: Detail; lang: UiLang; onChanged: () => Promise<void> }) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [error, setError] = useState('');
  const bid = d.dossier!.businessId;
  const loadWs = useCallback(async () => {
    setError('');
    try { setWs(await request<Workspace>(`/v2/businesses/${bid}/workspace`, { fresh: true })); }
    catch (e) { setError(errorText(e, L('Chargement impossible.'))); }
  }, [bid]);
  useEffect(() => { void loadWs(); }, [loadWs]);
  const refresh = useCallback(async () => { await loadWs(); await onChanged(); }, [loadWs, onChanged]);
  if (error) return <><p role="alert" className="gd-error">{error}</p><button type="button" className="c5-btn secondary small" onClick={() => void loadWs()}>{L('Réessayer')}</button></>;
  if (!ws) return <p role="status"><LoaderCircle className="animate-spin" size={18} /> {L('Chargement du dossier…')}</p>;
  const record: RecordItem | undefined = ws.records.filter(r => r.kind === 'formalizations').sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))[0];
  const generated = ws.documents.filter(x => x.category === 'Formalisation' || /statuts|formulaire|déclaration|acte|cepici/i.test(x.name));
  const legacy: LegacyDossier = {
    id: d.dossier!.id, businessId: bid, businessName: ws.business.name, legalForm: ws.business.legalForm, city: ws.business.city, activity: ws.business.activity ?? '', firstName: d.firstName, lastName: d.lastName, phone: d.phone,
    agentName: d.agentName, mine: true, recordId: record?.id ?? null, recordStatus: record?.status ?? null, stage: 'DOSSIER', paidAmount: null, paidAt: null, receiptReference: null,
    signedScanDocumentId: null, signedScanAt: d.dossier!.signedScanAt, handoverExpiresAt: d.dossier!.handoverExpiresAt, claimedAt: d.dossier!.claimedAt, createdAt: d.createdAt,
  };
  return <>
    {d.dossier!.reviewNote && record?.status === 'DRAFT' && <section className="c5-panel"><p className="gd-note"><Scale size={14} /> {L('Renvoyé par le contrôle juridique')} : {d.dossier!.reviewNote}</p></section>}
    {(!record || record.status === 'DRAFT') && <section style={{ display: 'grid', gap: 12 }}>
      <p className="gd-note">{L('Tu remplis le dossier de')} {d.firstName} {d.lastName}. {L('Prends sa pièce d’identité en photo et coche la confirmation à la fin : le dossier part ensuite au contrôle juridique du guichet.')}</p>
      <DossierExpress key={record?.id ?? 'new'} business={ws.business} {...(record ? { record } : {})} documents={ws.documents} lang={lang} contactDefault={d.phone ?? ''} onRefresh={refresh} onCreated={() => void refresh()} />
    </section>}
    {record && record.status !== 'DRAFT' && <DossierTrack record={record} businessId={bid} onRefresh={refresh} />}
    {record && ['APPROVED', 'PREPARED'].includes(record.status) && !d.dossier!.signedScanAt && <PaperSignature item={legacy} docs={generated} onDone={refresh} />}
    {d.dossier!.signedScanAt && <section className="c5-panel"><p className="gd-ok"><Check size={16} />{L('Actes signés sur papier envoyés le')} {day(d.dossier!.signedScanAt)}</p></section>}
    {record?.status === 'OFFICIAL_PROOF_RECORDED' && <Handover item={legacy} docs={ws.documents} canAct />}
  </>;
}

function LegalReview({ d, act, busy }: { d: Detail; act: Act; busy: boolean }) {
  const [view, setView] = useState<ReviewView | null>(null);
  const [checks, setChecks] = useState({ identity: false, documents: false, national: false });
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { request<ReviewView>(`/v2/desk/census/${d.id}/review`, { fresh: true }).then(setView).catch(e => setError(errorText(e, L('Chargement impossible.')))); }, [d.id]);
  const [downloading, setDownloading] = useState<string | null>(null);
  async function download(docId: string) {
    if (downloading) return;
    setDownloading(docId); setError('');
    try {
      const f = await request<{ name: string; mimeType: string; contentBase64: string }>(`/v2/desk/census/${d.id}/review/documents/${docId}`, { fresh: true });
      const bin = atob(f.contentBase64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: f.mimeType })); const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { setError(errorText(e, L('Téléchargement impossible.'))); }
    finally { setDownloading(null); }
  }
  const FIELD_LABELS: Record<string, string> = { companyName: 'Entreprise', legalForm: 'Forme', manager: 'Dirigeant', contact: 'Contact', activity: 'Activité', address: 'Adresse', city: 'Ville', capital: 'Capital', idDocumentType: 'Pièce', idNumber: 'Numéro de pièce', idSurname: 'Nom sur la pièce', idGivenNames: 'Prénoms sur la pièce', idBirthDate: 'Date de naissance', idExpiryDate: 'Fin de validité', idNationality: 'Nationalité', contributionType: 'Apport', domiciliationMonths: 'Durée du bail (mois)' };
  return <Panel icon={<Scale size={17} />} title="Contrôle juridique du guichet">
    <p className="gd-note">{L('Trois choses restent séparées : le contrôle automatique (ci-dessous, indicatif), ton contrôle juridique, et la décision de l’administration, seule à immatriculer.')}</p>
    {error && <p role="alert" className="gd-error">{error}</p>}
    {!view ? <p role="status"><LoaderCircle className="animate-spin" size={18} /></p> : <>
      <ul className="gd-docs">{Object.entries(view.fields).filter(([, v]) => v !== null && v !== '').map(([k, v]) => <li key={k}><span>{L(FIELD_LABELS[k] ?? k)}</span><span>{String(v)}</span></li>)}</ul>
      <h3 className="c5-panel-title">{L('Contrôle automatique')}</h3>
      <ul className="gd-docs">{view.automatic.map(c => <li key={c.label}><span>{L(c.label)}</span><small>{c.ok ? '✓' : L('à vérifier')}</small></li>)}</ul>
      <h3 className="c5-panel-title">{L('Pièces du dossier')}</h3>
      <ul className="gd-docs">{view.documents.map(x => <li key={x.id}><span>{x.name}{x.id === view.idDocumentId ? ` · ${L('pièce d’identité')}` : ''}</span><button type="button" className="c5-btn secondary small" disabled={downloading !== null} onClick={() => void download(x.id)}><Download size={14} />{L('Voir')}</button></li>)}</ul>
    </>}
    <label className="gd-check"><input type="checkbox" checked={checks.identity} onChange={e => setChecks(c => ({ ...c, identity: e.target.checked }))} /><span>{L('J’ai comparé la pièce d’identité avec les informations du dossier.')}</span></label>
    <label className="gd-check"><input type="checkbox" checked={checks.documents} onChange={e => setChecks(c => ({ ...c, documents: e.target.checked }))} /><span>{L('Les pièces sont lisibles, complètes et correspondent à l’entreprise.')}</span></label>
    <label className="gd-check"><input type="checkbox" checked={checks.national} onChange={e => setChecks(c => ({ ...c, national: e.target.checked }))} /><span>{L('La forme et le dossier respectent les exigences du pays pour cette activité.')}</span></label>
    <label className="c5-field">{L('Compte rendu du contrôle')}<textarea className="c5-input" rows={3} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} /></label>
    <div className="c5-actions">
      <button type="button" className="c5-btn" disabled={busy} onClick={() => void act('legal-review', { decision: 'APPROVED', note, checks })}><FileCheck2 size={16} />{L('Valider le dossier')}</button>
      <button type="button" className="c5-btn secondary" disabled={busy} onClick={() => void act('legal-review', { decision: 'RETURNED', note })}>{L('Renvoyer pour compléments')}</button>
    </div>
  </Panel>;
}

function Charges({ d, organization, act, busy }: { d: Detail; organization: string; act: Act; busy: boolean }) {
  const [receipt, setReceipt] = useState<Record<string, string>>({});
  const statusLabel = (s: string) => L(s === 'PAID' ? 'Réglé' : s === 'WAIVED' ? 'Exonéré par la convention' : 'À régler');
  return <Panel icon={<Wallet size={17} />} title="Frais du dossier">
    <ul className="gd-list">{d.charges.map(c => <li key={c.id} className="gd-item">
      <div><strong>{L(c.label)} · {fcfa(c.amount)}</strong><small>{L(c.payer === 'AGENCY' ? 'Payé par' : 'Payé par l’entrepreneur')}{c.payer === 'AGENCY' ? ` ${organization}` : ''} · {statusLabel(c.status)}{c.receiptReference ? ` · ${L('reçu n°')} ${c.receiptReference}` : ''}{c.settlementReference ? ` · ${c.settlementReference}` : ''}{c.paidAt ? ` · ${day(c.paidAt)}` : ''}{c.tariffVersion ? ` · ${L('grille')} v${c.tariffVersion}` : ''}</small></div>
      {c.status === 'DUE' && c.payer === 'ENTREPRENEUR' && d.can.pay && <form className="gd-inline" onSubmit={(e: FormEvent) => { e.preventDefault(); void act('pay', { chargeId: c.id, receiptReference: receipt[c.id] ?? '' }); }}>
        <label className="c5-field">{L('Numéro du reçu remis')}<input className="c5-input" maxLength={60} value={receipt[c.id] ?? ''} onChange={e => setReceipt(r => ({ ...r, [c.id]: e.target.value }))} /></label>
        <button className="c5-btn small" type="submit" disabled={busy}>{L('Enregistrer le paiement')}</button>
      </form>}
    </li>)}</ul>
    {d.charges.some(c => c.status === 'DUE' && c.payer === 'ENTREPRENEUR') && !d.can.pay && <p className="gd-note">{L('Le paiement est enregistré par un agent financier, le responsable de site ou la direction, avec le numéro du reçu.')}</p>}
    <p className="gd-note">{L('Un frais réglé ne peut pas être payé une deuxième fois. La part de l’agence est réglée à Legalis Africa selon la convention.')}</p>
  </Panel>;
}

function AdminFeedback({ d, act, busy }: { d: Detail; act: Act; busy: boolean }) {
  const [note, setNote] = useState('');
  const [informed, setInformed] = useState(false);
  const [upload, setUpload] = useState('');
  const has = (a: string) => d.can.actions.includes(a as never);
  if (!['instruction', 'complement', 'complement-resolved', 'refusal', 'delivered', 'followup'].some(has)) return null;
  async function refusal(file?: File) {
    if (!file || !d.dossier) return;
    if (note.trim().length < 5) { setUpload(L('Écris d’abord le motif du refus.')); return; }
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024) { setUpload(L('Choisis une photo ou un PDF de 5 Mo au plus.')); return; }
    try {
      const doc = await request<DocumentItem>(`/v2/businesses/${d.dossier.businessId}/documents`, { method: 'POST', body: JSON.stringify({ name: `Refus de l’administration - ${file.name}`.slice(0, 170), category: 'Juridique', mimeType: file.type, contentBase64: await readFileBase64(file) }) });
      setUpload(''); await act('refusal', { note, documentId: doc.id });
    } catch (e) { setUpload(errorText(e, L('Envoi impossible.'))); reportLoadError(e); }
  }
  return <Panel title="Retours de l’administration et remise">
    {(has('complement') || has('refusal') || has('instruction') || has('complement-resolved')) && <label className="c5-field">{L('Ce que dit l’administration')}<input className="c5-input" maxLength={2000} value={note} onChange={e => setNote(e.target.value)} /></label>}
    <div className="c5-actions">
      {has('instruction') && <button type="button" className="c5-btn secondary" disabled={busy} onClick={() => void act('instruction', { note })}>{L('L’administration traite le dossier')}</button>}
      {has('complement') && <button type="button" className="c5-btn secondary" disabled={busy} onClick={() => void act('complement', { note })}>{L('Elle demande un complément')}</button>}
      {has('complement-resolved') && <button type="button" className="c5-btn" disabled={busy} onClick={() => void act('complement-resolved', { note })}>{L('Complément envoyé')}</button>}
      {has('refusal') && <label className="c5-btn secondary" style={{ cursor: 'pointer' }}><Upload size={15} />{L('Refus officiel : ajouter le document')}<input type="file" hidden accept="application/pdf,image/png,image/jpeg" onChange={e => void refusal(e.target.files?.[0])} /></label>}
    </div>
    {upload && <p role="alert" className="gd-error">{upload}</p>}
    {has('delivered') && <>
      <label className="gd-check"><input type="checkbox" checked={informed} onChange={e => setInformed(e.target.checked)} /><span>{L('J’ai remis ses documents à l’entrepreneur (papier ou WhatsApp) et je lui ai expliqué la suite.')}</span></label>
      <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy} onClick={() => void act('delivered', { informed })}>{L('Documents remis')}</button></div>
    </>}
    {has('followup') && <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy} onClick={() => void act('followup')}>{L('Commencer l’accompagnement de 12 mois')}</button></div>}
    <p className="gd-note">{L('Ces retours servent au suivi. Seule la preuve officielle, vérifiée, confirme l’immatriculation.')}</p>
  </Panel>;
}

function Followup({ d, act, busy }: { d: Detail; act: Act; busy: boolean }) {
  const [step, setStep] = useState('');
  const [note, setNote] = useState('');
  const canNote = (d.can.holder || d.can.supervise) && d.status === 'ACCOMPAGNEMENT_ACTIF' && !d.abandonedAt;
  const open = d.followup.filter(f => !f.doneAt && f.state !== 'UPCOMING');
  const STATE: Record<string, string> = { DONE: 'Fait', LATE: 'En retard', DUE: 'À faire maintenant', UPCOMING: 'Plus tard' };
  return <Panel title="Accompagnement sur 12 mois">
    <ul className="gd-docs">{d.followup.map(f => <li key={f.id}><span><strong>{L(f.label)}</strong><small style={{ display: 'block' }}>{L(f.hint)}</small></span><small className={f.state === 'LATE' ? 'gd-error' : ''}>{L(STATE[f.state] ?? f.state)} · {day(f.doneAt ?? f.dueAt)}</small></li>)}</ul>
    {canNote && open.length > 0 && <form className="gd-inline" onSubmit={(e: FormEvent) => { e.preventDefault(); void act('followup-check', { step, note }).then(ok => { if (ok) { setStep(''); setNote(''); } }); }}>
      <label className="c5-field">{L('Rendez-vous')}<select className="c5-input" value={step} onChange={e => setStep(e.target.value)}><option value="">{L('Choisis')}</option>{open.map(f => <option key={f.id} value={f.id}>{L(f.label)}</option>)}</select></label>
      <label className="c5-field">{L('Ce que vous avez vu ensemble')}<input className="c5-input" maxLength={1500} value={note} onChange={e => setNote(e.target.value)} /></label>
      <button className="c5-btn small" type="submit" disabled={busy || !step}>{L('Noter le rendez-vous')}</button>
    </form>}
    <p className="gd-note">{L('L’accompagnement ne crée aucun abonnement : l’entrepreneur choisit lui-même s’il veut en prendre un.')}</p>
  </Panel>;
}

function Supervision({ d, act, busy }: { d: Detail; act: Act; busy: boolean }) {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [target, setTarget] = useState('');
  const [reason, setReason] = useState('');
  const [ref, setRef] = useState('');
  useEffect(() => { if (d.can.supervise) request<MemberRow[]>('/v2/desk/members', { fresh: true }).then(setMembers).catch(reportLoadError); }, [d.can.supervise]);
  const has = (a: string) => d.can.actions.includes(a as never);
  return <details className="c5-panel"><summary className="c5-panel-title">{L('Suivi et supervision')}</summary>
    <div style={{ display: 'grid', gap: 12, marginTop: 10 }}>
      {d.can.supervise && !d.dossier?.claimedAt && <form className="gd-inline" onSubmit={(e: FormEvent) => { e.preventDefault(); void act('assign', { agentUserId: target }); }}>
        <label className="c5-field">{L('Confier ce dossier à')}<select className="c5-input" value={target} onChange={e => setTarget(e.target.value)}><option value="">{L('Choisis')}</option>{members.filter(m => m.canHold).map(m => <option key={m.userId} value={m.userId}>{m.name} · {L(m.roleLabel)}</option>)}</select></label>
        <button className="c5-btn secondary" type="submit" disabled={busy || !target}>{L('Confier')}</button>
      </form>}
      {has('abandon') && <form className="gd-inline" onSubmit={(e: FormEvent) => { e.preventDefault(); void act('abandon', { reason }); }}>
        <label className="c5-field">{L('Arrêter le dossier')}<select className="c5-input" value={reason} onChange={e => setReason(e.target.value)}><option value="">{L('Pourquoi ?')}</option>{ABANDON_REASONS.map(a => <option key={a.id} value={a.id}>{L(a.label)}</option>)}</select></label>
        <button className="c5-btn secondary" type="submit" disabled={busy || !reason}>{L('Arrêter')}</button>
      </form>}
      {has('resume') && <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy} onClick={() => void act('resume')}>{L('Reprendre le dossier')}</button></div>}
      {!d.dossier && !d.duplicateOf && <form className="gd-inline" onSubmit={(e: FormEvent) => { e.preventDefault(); void act('duplicate', { reference: ref }); }}>
        <label className="c5-field">{L('Doublon de (référence REC-…)')}<input className="c5-input" maxLength={30} value={ref} onChange={e => setRef(e.target.value)} /></label>
        <button className="c5-btn secondary" type="submit" disabled={busy || ref.trim().length < 6}>{L('Marquer comme doublon')}</button>
      </form>}
      {d.duplicateSuspects > 0 && !d.duplicateOf && <div className="c5-actions"><button type="button" className="c5-btn secondary" disabled={busy} onClick={() => void act('not-duplicate')}>{L('Ce n’est pas un doublon')}</button></div>}
      <p className="gd-note">{L('Un doublon est seulement signalé : rien n’est fusionné ni effacé.')}</p>
    </div>
  </details>;
}

function Facts({ d }: { d: Detail }) {
  const currency = countryPack(d.country)?.currency ?? 'XOF';
  const rows: [string, string][] = [
    ['Téléphone', d.phone ?? L('Pas de téléphone')], ['Lieu', [d.district, d.commune, d.city, d.regionLabel].filter(Boolean).join(' · ')], ['Repère', d.location], ['Langue', d.language],
    ['Arrivée', label(CHANNELS, d.channel)], ['Secteur', label(SECTORS, d.sector)], ['Début', d.startedOn], ['Activité', L(d.existing ? 'Existe déjà' : 'Projet')], ['Personnes', String(d.workers)],
    ['Associés', L(d.partners === 'ALONE' ? 'Seul' : 'Avec des associés')], ['Chiffre d’affaires', d.revenueBand ? L(revenueBandLabel(d.revenueBand as RevenueBand, currency)) : L('Pas renseigné')],
    ['RCCM', L(d.hasRccm ? 'Oui' : 'Non')], ['Numéro fiscal', L(d.hasDfe ? 'Oui' : 'Non')], ['Autre justificatif', d.otherProof], ['Besoin', label(NEEDS, d.need)],
    ['Information donnée', d.infoGivenAt ? day(d.infoGivenAt) : L('Avant la version 6.1')], ['Mandat papier', d.mandateAt ? `${day(d.mandateAt)}${d.mandateReference ? ` · n° ${d.mandateReference}` : ''}` : L('Pas encore')],
  ];
  return <details className="c5-panel"><summary className="c5-panel-title">{L('Fiche de recensement')}</summary>
    <ul className="gd-docs" style={{ marginTop: 10 }}>{rows.filter(([, v]) => v).map(([k, v]) => <li key={k}><span>{L(k)}</span><span>{v}</span></li>)}</ul>
  </details>;
}
