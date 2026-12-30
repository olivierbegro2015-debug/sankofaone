import '../lotBTerms';
import { useServerFn } from '@tanstack/react-start';
import { AssociatesEditor } from './AssociatesEditor';
import { MULTI_ASSOCIATE_FORMS } from '../associates';
// P06–P09 « Dossier express » : projet, informations, documents, validation.
// Every step saves the draft through the engine; submission re-checks the dossier server-side.
import { setUnsaved, UNSAVED_PROMPT } from '../unsavedWork';
import { formName, isOhadaCountry } from '../countryForms';
import { userErrorText } from '../userError';
import '../uxLotBTerms';
import { PrecheckPanel } from '../v52/PrecheckPanel';
import '@/one/apiTerms';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Camera, Check, LoaderCircle, Plus, RotateCw, ShieldCheck } from 'lucide-react';
import { PIECE_FLOW_LABEL, PIECE_MIMES, pieceFileError, piecePreviewable, quarterTurn } from './pieceUpload';
import { PIECE_RETURN_LABEL, pendingPieceReturns } from '../staffReview';
import { WhyInfo } from '../WhyInfo';
import { currentUserId, request } from '../api';
import { saveLocalDraft, unlockedFor } from '../offlineVault';
import { L } from '../appI18n';
import { fcfa } from '../money';
import './plainTerms';
import { countryName, COUNTRIES } from '../countries';
import { NATIONAL_WORDS } from '../countryPresentation';
import { submissionDelay, THIRD_PARTY_NOTE } from '../compliance';
import { FIXED_PEGS_PER_EUR, RATES_UNAVAILABLE, localTariff, payableTariff, type Rates } from '../countryPresentation';
import { countryPack } from '../countries';
import { getRates } from '../exchange.functions';
import { IdentityScan } from '../IdentityScan';
import { recognizeDocument } from '../documentRecognition.functions';
import { DOC_KIND_LABEL, pieceAdvice, type DocKind, type PieceAdvice, type Recognition } from '../documentKind';
import { NationalRequirements } from '../NationalRequirements';
import { DOMICILIATION_DURATIONS, EDFE_URL, formalizationFee, sankofaVat } from '../simulator';
import { quoteFloor, quoteRequiredForm } from '../quotes';
import { QuoteCard } from '../QuoteCard';
import { useVatRate } from '../useVatRate';
import { vatPercentLabel } from '../vat';
import type { UiLang } from '../i18n';
import type { Business, DocumentItem, RecordItem } from '../types';
import { SeatLease } from './SeatLease';
import { AuthorityRoutes } from '../AuthorityRoutes';
import { seatCity } from '../seatPlan';
import '../formalityTerms';
import '../entreprenantTerms';
import { ENTREPRENANT_FORM, isPhoneNumber, personalPhoneRequired, type Qualification } from '../entrepreneurStatus';
import { documentsToSign } from '../signQueue';
import { contactError, expressPieces, parsePiecesLater, togglePieceLater, expressResumeStep, expressStepDirty, linkedDocument, PIECE_BADGE, submitBlockers, type PieceStatus } from './express';
import { readFileBase64 } from '../fileBase64';
import { trackUx } from '../funnelTrack';
import { EXPRESS_STEP_EVENTS, frictionHigh } from '../recovery';
import { COMPANY } from '../legal';
import '../recoveryTerms';
import '../documentPhotoTerms';

const STEPS = ['Mon projet', 'Moi', 'Mes papiers', 'Je vérifie'];
const HEAD: [string, string][] = [
  ['Parle-nous de ton entreprise', 'Trois réponses suffisent. Tout est gardé à chaque étape.'],
  ['Qui es-tu ?', 'Prends ta pièce en photo : on remplit pour toi, tu vérifies.'],
  ['Tes papiers', 'Ajoute ce qui manque. On prépare le reste pour toi.'],
  ['Vérifie et envoie', 'Regarde une dernière fois avant d’envoyer.'],
];
const BADGE_TONE: Record<PieceStatus, string> = { PROVIDED: '', TO_PROVIDE: 'warm', TO_CONFIRM: '', SANKOFA: '' };
const toB64 = (f: File) => readFileBase64(f, L('Impossible d’ouvrir ce fichier.'));

type Props = { business: Business; record?: RecordItem | undefined; documents: DocumentItem[]; lang: UiLang; contactDefault?: string; initialStep?: number | undefined; onRefresh: () => Promise<void>; onCreated: (id: string) => void };

export function DossierExpress({ business, record, documents, lang, contactDefault, initialStep, onRefresh, onCreated }: Props) {
  const data = record?.data ?? {};
  const str = (k: string, fallback = '') => String(data[k] ?? fallback);
  const [step, setStep] = useState(() => record && initialStep !== undefined && Number.isInteger(initialStep) && initialStep >= 0 && initialStep <= 3 ? initialStep : Math.min(3, expressResumeStep(record, documents)));
  const [project, setProject] = useState({ companyName: str('companyName', business.name), activity: str('activity', business.activity ?? ''), address: str('address') });
  const [info, setInfo] = useState({ manager: str('manager'), contact: str('contact', contactDefault ?? ''), maritalStatus: str('maritalStatus') });
  const [honour, setHonour] = useState(false);
  const [transmission, setTransmission] = useState(false);
  const [options, setOptions] = useState<Record<string, string>>({});
  const [target, setTarget] = useState('identityDocumentId');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const recognize = useServerFn(recognizeDocument);
  const [doubt, setDoubt] = useState<{ file: File; b64: string; kind: DocKind; advice: PieceAdvice; target: string } | null>(null);
  // Cahier UX PIE-02/03 : le fichier choisi est montré avant l'envoi ; rien n'est « reçu » avant la réponse du serveur.
  const [picked, setPicked] = useState<{ file: File; url: string | null } | null>(null);
  useEffect(() => { const url = picked?.url; return () => { if (url) URL.revokeObjectURL(url); }; }, [picked]);
  const [notice, setNotice] = useState('');
  const [rates, setRates] = useState<Rates | null>(null);
  const vatBp = useVatRate(business.country);
  // F12 Recovery: aggregated step measure (one per journey) and an advisor offered on repeated blockers.
  const [failedSaves, setFailedSaves] = useState(0);
  useEffect(() => { const ev = EXPRESS_STEP_EVENTS[step]; if (ev && (!record || record.status === 'DRAFT')) trackUx(ev, { country: business.country }); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const currency = countryPack(business.country)?.currency ?? 'XOF';
  useEffect(() => { if (!FIXED_PEGS_PER_EUR[currency]) void getRates().then(r => setRates(r ?? RATES_UNAVAILABLE)).catch(() => setRates(RATES_UNAVAILABLE)); }, [currency]);

  const ent = business.legalForm === ENTREPRENANT_FORM;
  const ci = business.country === 'CI' && !ent;
  const needPhone = ent && personalPhoneRequired(business.country);
  const qual = data['qualification'] as Pick<Qualification, 'outcome' | 'ruleset'> | undefined;
  const legalForm = str('legalForm', business.legalForm);
  const pieces = expressPieces(business.country, legalForm, data, documents);
  const opt = (k: string) => options[k] ?? str(k);
  const later = parsePiecesLater(opt('piecesLater'));
  const furthest = Math.max(step, Math.min(3, expressResumeStep(record, documents)));

  async function run(task: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('');
    try { await task(); } catch (e) { setFailedSaves(n => n + 1); trackUx('ux_express_save_failed', { country: business.country }); setError(userErrorText(e, L('Ça n’a pas marché. Réessaie.'))); }
    finally { setBusy(false); }
  }
  const patch = (body: Record<string, unknown>) => request<RecordItem>(`/v2/businesses/${business.id}/formalizations/${record!.id}`, { method: 'PATCH', body: JSON.stringify(body) });
  // Documents are filled as soon as the details and the ID card are in (server decides); runs in the background.
  const [prep, setPrep] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const prepareDocuments = (recordId = record?.id) => {
    if (!recordId) return;
    setPrep('running');
    void request<{ ready: boolean; created: number }>(`/v2/businesses/${business.id}/formalizations/${recordId}/prepare-documents`, { method: 'POST', body: '{}' })
      .then(r => { setPrep(r.ready ? 'done' : 'idle'); if (r.ready && r.created > 0) void onRefresh(); })
      .catch(() => setPrep('error'));
  };
  const go = (next: number) => { setStep(next); setError(''); setNotice(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  // Changements tapés mais pas encore enregistrés : quitter l'étape (ou changer de pays) demande confirmation.
  const dirty = (!record || record.status === 'DRAFT') && expressStepDirty(step, data, { project, info: ent ? info : { manager: info.manager, contact: info.contact }, options }, { companyName: business.name, activity: business.activity ?? '', contact: contactDefault ?? '' });
  useEffect(() => { setUnsaved('dossier-express', dirty); }, [dirty]);
  useEffect(() => () => setUnsaved('dossier-express', false), []);
  const leave = (next: number) => { if (next !== step && dirty && !window.confirm(L(UNSAVED_PROMPT))) return; go(next); };

  const saveProject = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    const fields = { companyName: project.companyName.trim(), activity: project.activity.trim(), address: project.address.trim() };
    if (record && typeof navigator !== 'undefined' && !navigator.onLine) {
      // V5.4 : hors connexion, seuls ces 3 champs d'un brouillon existant peuvent être préparés, chiffrés sur l'appareil.
      const uid = await currentUserId();
      if (!uid || !unlockedFor(uid)) throw new Error(L('Pas d’Internet. Ouvre le coffre hors connexion dans Paramètres pour continuer sur ce téléphone.'));
      if (record.status !== 'DRAFT') throw new Error(L('Ce dossier est déjà envoyé : tu ne peux pas le changer sans Internet.'));
      await saveLocalDraft({ userId: uid, businessId: business.id, recordId: record.id, baseRevision: record.revision ?? 0, fields, title: record.title });
      setNotice(L('Gardé sur ce téléphone, protégé. Envoie-le quand Internet revient.'));
      return;
    }
    if (record) await patch({ title: `Création · ${fields.companyName}`.slice(0, 160), data: fields, expectedRevision: record.revision });
    else { const created = await request<RecordItem>(`/v2/businesses/${business.id}/formalizations`, { method: 'POST', body: JSON.stringify({ title: `Création · ${fields.companyName}`.slice(0, 160), data: { ...fields, legalForm: business.legalForm } }) }); onCreated(created.id); }
    await onRefresh(); go(1);
  }); };
  const saveInfo = (e: FormEvent) => { e.preventDefault(); const err = needPhone && !isPhoneNumber(info.contact) ? 'Écris ton numéro de téléphone personnel, à ton nom.' : contactError(info.contact); if (err) { setError(L(err)); return; } void run(async () => {
    await patch({ data: { manager: info.manager.trim(), contact: info.contact.trim(), ...(ent ? { maritalStatus: info.maritalStatus } : {}) }, expectedRevision: record!.revision });
    await onRefresh(); go(2); prepareDocuments();
  }); };
  const storePiece = async (file: File, b64: string, key: string) => {
    const personal = pieces.find(p => p.key === key)?.personal;
    const doc = await request<DocumentItem>(`/v2/businesses/${business.id}/documents`, { method: 'POST', body: JSON.stringify({ name: file.name.slice(0, 170), category: personal ? 'Identité' : 'Juridique', mimeType: file.type, contentBase64: b64 }) });
    await patch({ data: { [key]: doc.id } });
    setDoubt(null); setPicked(null); await onRefresh(); setNotice(L(PIECE_FLOW_LABEL.RECEIVED)); prepareDocuments();
  };
  const pick = (file?: File) => { if (!file || !record) return; const refused = pieceFileError(file); if (refused) { setError(L(refused)); return; } setError(''); setNotice(''); setDoubt(null); setPicked({ file, url: piecePreviewable(file.type) ? URL.createObjectURL(file) : null }); };
  // Quart de tour de la photo avant l'envoi (dans le navigateur seulement) ; en cas d'échec la photo reste telle quelle.
  const turn = async () => { const cur = picked; if (!cur?.url) return; try {
    const img = new Image(); img.src = cur.url; await img.decode();
    const size = quarterTurn(img.naturalWidth, img.naturalHeight), canvas = document.createElement('canvas'); canvas.width = size.width; canvas.height = size.height;
    const c = canvas.getContext('2d'); if (!c) return; c.translate(size.width / 2, size.height / 2); c.rotate(Math.PI / 2); c.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', 0.9)); if (!blob) return;
    const file = new File([blob], cur.file.name.replace(/\.(png|jpe?g)$/i, '') + '.jpg', { type: 'image/jpeg' });
    if (pieceFileError(file)) { setError(L('Photo trop lourde après rotation. Envoie-la telle quelle ou reprends-la.')); return; }
    setPicked({ file, url: URL.createObjectURL(file) });
  } catch { setError(L('Rotation impossible sur ce téléphone. Tu peux envoyer la photo telle quelle.')); } };
  const upload = (file?: File) => { if (!file || !record) return; const refused = pieceFileError(file); if (refused) { setError(L(refused)); return; } setDoubt(null); void run(async () => {
    const b64 = await toB64(file);
    // Automatic reading of the kind of document: a help only. When it is unavailable, the paper is filed as chosen.
    let seen: Recognition | null = null;
    try { const r = await recognize({ data: { mimeType: file.type as 'image/jpeg' | 'image/png' | 'application/pdf', contentBase64: b64, businessId: business.id, purpose: 'dossier' } }); if (r.ok) seen = r.result; } catch { seen = null; }
    const advice = pieceAdvice(seen, target, pieces.filter(p => p.uploadable).map(p => p.key));
    if (advice && seen) { setDoubt({ file, b64, kind: seen.kind, advice, target }); return; }
    await storePiece(file, b64, target);
  }); };
  const saveDocuments = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    if (Object.keys(options).length) { await patch({ data: options }); setOptions({}); await onRefresh(); }
    go(3); prepareDocuments();
  }); };
  const submit = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    await patch({ status: 'IN_REVIEW', data: ent ? { mandate: true, honourDeclaration: true, transmissionConsent: transmission } : { mandate: true }, expectedRevision: record!.revision });
    await onRefresh();
  }); };

  // Capital and associates feed the generated statutes in every country, not only in Côte d’Ivoire.
  const companyFields = !['EI', 'ASSOCIATION', 'ONG', 'FONDATION'].includes(legalForm) && <>
            <label className="c5-field">{L('Capital : argent mis au départ (FCFA)')}<input inputMode="numeric" value={opt('capital')} onChange={e => setOptions(o => ({ ...o, capital: e.target.value.replace(/\D/g, '').slice(0, 13) }))} disabled={busy} /></label>
            {(MULTI_ASSOCIATE_FORMS as readonly string[]).includes(legalForm) && <AssociatesEditor raw={opt('associates')} shareValue={opt('shareValue')} capital={Number(opt('capital')) || undefined} form={legalForm} disabled={busy} onChange={(associates, shareValue) => setOptions(o => ({ ...o, associates, shareValue }))} />}
            <label className="c5-field">{L('Ville de signature')}<input value={opt('city')} maxLength={80} placeholder="Abidjan" onChange={e => setOptions(o => ({ ...o, city: e.target.value }))} disabled={busy} /></label>
            {(legalForm === 'SARL' || legalForm === 'SARLU') && <label className="c5-field">{L('Ce que les associés apportent')}<select value={opt('contributionType')} onChange={e => setOptions(o => ({ ...o, contributionType: e.target.value }))} disabled={busy}><option value="">{L('De l’argent')}</option><option value="nature">{L('Des biens')}</option><option value="mixte">{L('Les deux')}</option></select></label>}
            {legalForm === 'SARL' && isOhadaCountry(business.country) && <label className="c5-field">{L('Notaire')}<select value={opt('circuit')} onChange={e => setOptions(o => ({ ...o, circuit: e.target.value }))} disabled={busy}><option value="">{L('Sans notaire')}</option><option value="notarie">{L('Chez un notaire')}</option></select></label>}
  </>;

  const vault = documents.filter(d => d.category !== 'Formalisation');
  // DOS-02 : papiers que l'équipe demande de refaire ; chacun disparaît de la liste dès qu'il est remplacé.
  const redo = record?.status === 'DRAFT' ? pendingPieceReturns(record.data) : [];
  const firstRedo = redo.find(r => pieces.some(p => p.key === r.key && p.uploadable))?.key;
  useEffect(() => { if (firstRedo) setTarget(firstRedo); }, [record?.id, firstRedo]);
  const blockers = submitBlockers(record, business.legalForm, documents);
  const blockedAtValidation = step === 3 && record?.status === 'DRAFT' && blockers.length > 0;
  useEffect(() => { if (blockedAtValidation) trackUx('ux_express_submit_blocked', { country: business.country }); }, [blockedAtValidation]); // eslint-disable-line react-hooks/exhaustive-deps
  const domMonths = Number(str('domiciliationMonths') || 0);
  const extras: [string, number][] = ci ? [
    ...(domMonths > 0 ? [[`Domiciliation · ${domMonths} mois`, 25_000 * domMonths] as [string, number]] : []),
    ...(str('dfeRequested') === 'oui' ? [['Déclaration fiscale d’existence (DFE)', 25_000] as [string, number]] : []),
    ...(str('importExportRequested') === 'oui' ? [['Code import-export', 30_000] as [string, number]] : []),
  ] : [];
  const toSign = record ? documentsToSign(documents).filter(d => d.name.includes(record.title)) : [];
  const personalOk = pieces.filter(p => p.personal).some(p => p.status === 'PROVIDED');

  return <section className="c5-express" aria-labelledby="c5-express-title">
    <p className="c5-eyebrow">{L('Je crée mon entreprise')} · {step + 1}/4</p>
    <h1 id="c5-express-title" className="c5-headline">{L(HEAD[step]![0])}</h1>
    <p className="c5-sub">{L(HEAD[step]![1])}</p>
    <ol className="c5-steps c5-express-steps" aria-label={L('Étapes')}>{STEPS.map((s, i) => {
      const state = i === step ? 'now' : i < furthest || i < step ? 'done' : '';
      return <li key={s} className={state} aria-current={i === step ? 'step' : undefined}><button type="button" className={state} disabled={busy || i > furthest || (!record && i > 0)} onClick={() => leave(i)}>{state === 'done' && <Check size={13} />}{L(s)}</button></li>;
    })}</ol>

    <div className="c5-panel c5-express-card">
      {step === 0 && <form onSubmit={saveProject}>
        <h2 className="c5-panel-title">{L('Mon projet')}</h2>
        <div className="c5-form">
          <div className="c5-field-group"><label className="c5-field">{L('Nom de ton entreprise')}<input value={project.companyName} onChange={e => setProject(p => ({ ...p, companyName: e.target.value }))} required maxLength={160} placeholder={L('Ex. Boutique Awa')} disabled={busy} /></label><WhyInfo why="Ce nom sera écrit sur les documents de création de ton entreprise." /></div>
          <label className="c5-field">{L('Type d’entreprise')}<input value={ent ? L('Entreprenant (personne physique)') : formName(legalForm, business.country)} readOnly /></label>
          <label className="c5-field c5-span">{L('Ce que tu fais')}<textarea value={project.activity} onChange={e => setProject(p => ({ ...p, activity: e.target.value }))} required maxLength={4000} rows={3} placeholder={L('Ce que tu vends ou fabriques, en une phrase')} disabled={busy} /></label>
          <div className="c5-field-group c5-span"><label className="c5-field">{L(ent ? 'Où tu travailles' : 'Adresse de ton entreprise')}<input value={project.address} onChange={e => setProject(p => ({ ...p, address: e.target.value }))} required maxLength={500} placeholder={L('Commune, quartier, rue et repère')} disabled={busy} /></label><WhyInfo why="L’adresse désigne le siège de ton entreprise dans le dossier. Un repère aide à la retrouver." {...(ci ? { example: 'Yopougon, quartier Maroc, près de la pharmacie' } : {})} /></div>
        </div>
        <p className="c5-note">{L('Pays')} : <strong>{countryName(business.country)}</strong>.</p>
        <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}>{busy ? <LoaderCircle size={16} className="one-r-spin" /> : null}{L('Continuer')} <ArrowRight size={16} /></button></div>
      </form>}

      {step === 1 && record && <form onSubmit={saveInfo}>
        <h2 className="c5-panel-title">{L('Mes informations')}</h2>
        <div className="c5-form">
          <div className="c5-field-group"><label className="c5-field">{L('Nom et prénoms')}<input value={info.manager} onChange={e => setInfo(v => ({ ...v, manager: e.target.value }))} required maxLength={160} placeholder={L('Nom complet')} autoComplete="name" disabled={busy} /></label><WhyInfo why="Écris ton nom comme sur ta pièce d’identité : une différence peut faire renvoyer le dossier." /></div>
          <div className="c5-field-group"><label className="c5-field">{L(needPhone ? 'Ton téléphone personnel (à ton nom)' : 'Contact')}<input value={info.contact} onChange={e => setInfo(v => ({ ...v, contact: e.target.value }))} maxLength={120} placeholder={L(needPhone ? 'Exemple : +225 07 00 00 00 00' : 'Téléphone ou e-mail')} autoComplete="tel" inputMode={needPhone ? 'tel' : undefined} required={needPhone} disabled={busy} />{needPhone && <small>{L('Obligatoire pour ce statut.')}</small>}</label><WhyInfo why="Pour te prévenir quand ton dossier avance ou quand un papier manque." /></div>
          {ent && <label className="c5-field">{L('Situation familiale (facultatif)')}<select value={info.maritalStatus} onChange={e => setInfo(v => ({ ...v, maritalStatus: e.target.value }))} disabled={busy}><option value="">{L('Je préfère ne pas répondre')}</option><option value="SINGLE">{L('Célibataire')}</option><option value="MARRIED">{L('Marié(e)')}</option><option value="OTHER">{L('Autre situation')}</option></select></label>}
        </div>
        {data['idNumber'] && linkedDocument(data, 'identityDocumentId', documents)
          ? <p className="c5-note ok"><Check size={15} /> {L('Pièce lue et ajoutée')} : {str('idSurname')} {str('idGivenNames')} · n° {str('idNumber')}</p>
          : <IdentityScan businessId={business.id} recordId={record.id} onDone={names => { setInfo(v => ({ ...v, manager: v.manager.trim() ? v.manager : `${names.givenNames} ${names.surname}`.trim() })); void onRefresh(); setNotice(L('Pièce ajoutée.')); prepareDocuments(); }} />}
        <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}>{busy ? <LoaderCircle size={16} className="one-r-spin" /> : null}{L('Continuer')} <ArrowRight size={16} /></button></div>
      </form>}

      {step === 2 && record && <form onSubmit={saveDocuments}>
        <h2 className="c5-panel-title">{L('Mes papiers')}</h2>
        {redo.length > 0 && <div className="c5-note" role="status"><p><b>{L('L’équipe te demande de refaire :')}</b></p><ul>{redo.map(r => <li key={r.key}><b>{L(pieces.find(p => p.key === r.key)?.label ?? PIECE_RETURN_LABEL[r.key] ?? '')}</b> — {r.reason}</li>)}</ul><p><small>{L('Tes autres papiers restent tels quels.')}</small></p></div>}
        <div className="c5-rows">{pieces.map(p => { const again = redo.find(r => r.key === p.key); return <div key={p.key} className="c5-row"><span>{L(p.label)}{p.detail && <small>{L(p.detail)}</small>}{p.key === 'identityDocumentId' && <small>{L(ent ? 'Obligatoire' : 'Seule pièce obligatoire')}</small>}{again && <small>{again.reason}</small>}</span>{again ? <span className="c5-badge warm">{L('À refaire')}</span> : <span className={`c5-badge ${later.includes(p.key) && p.status !== 'PROVIDED' ? '' : BADGE_TONE[p.status]}`}>{p.status === 'PROVIDED' && <Check size={12} />}{L(later.includes(p.key) && p.status !== 'PROVIDED' ? 'Pas encore' : PIECE_BADGE[p.status])}</span>}{p.uploadable && p.status !== 'PROVIDED' && !again && <button type="button" className="c5-btn secondary small" disabled={busy} aria-pressed={later.includes(p.key)} onClick={() => setOptions(v => ({ ...v, piecesLater: togglePieceLater(opt('piecesLater'), p.key) }))}>{L(later.includes(p.key) ? 'Je l’ai maintenant' : 'Je ne l’ai pas encore')}</button>}</div>; })}</div>
        {later.length > 0 && <p className="c5-note" role="status">{L(later.includes('identityDocumentId') ? 'Ton dossier est gardé. Tu pourras l’envoyer quand tu auras ta pièce d’identité.' : 'C’est noté. Ton dossier est gardé, tu peux continuer sans ce papier.')}</p>}
        <div className="c5-upload">
          <label className="c5-field">{L('Quel papier ?')}<select value={target} onChange={e => setTarget(e.target.value)} disabled={busy}>{pieces.filter(p => p.uploadable).map(p => <option key={p.key} value={p.key}>{L(p.label)}</option>)}</select></label>
          <p className="c5-note c5-span">{L('Photo (JPEG ou PNG) ou PDF, 5 Mo maximum. Pour une carte d’identité, envoie le recto et le verso. Cadre les quatre coins, sans reflet.')}</p>
          <div className="c5-actions">
            <label className="c5-btn secondary c5-file"><Camera size={16} />{L('Prendre une photo')}<input type="file" accept="image/jpeg,image/png" capture="environment" disabled={busy} onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
            <label className="c5-btn secondary c5-file"><Plus size={16} />{L('Choisir un fichier')}<input type="file" accept={PIECE_MIMES.join(',')} disabled={busy} onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
          </div>
        </div>
        {picked && !doubt && <div className="c5-note c5-piece-pick" role="status">
          <p><b>{L(PIECE_FLOW_LABEL[busy ? 'SENDING' : 'PICKED'])}</b> · {L(pieces.find(p => p.key === target)?.label ?? '')} · {picked.file.name}</p>
          {picked.url && <><img className="c5-piece-preview" src={picked.url} alt={L('Aperçu de la photo choisie')} /><p><small>{L('Vérifie que les quatre coins sont visibles et que le texte se lit. Sinon, reprends la photo.')}</small></p></>}
          <div className="c5-actions">
            <button type="button" className="c5-btn small" disabled={busy} onClick={() => upload(picked.file)}>{busy ? <LoaderCircle size={15} className="one-r-spin" /> : <Check size={15} />}{L('Envoyer ce papier')}</button>
            {picked.url && <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void turn()}><RotateCw size={15} />{L('Tourner la photo')}</button>}
            <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => setPicked(null)}>{L('Choisir un autre fichier')}</button>
          </div>
        </div>}
        {doubt && <div className="c5-note" role="alert">
          <p>{L('Ce document ressemble à :')} <b>{L(DOC_KIND_LABEL[doubt.kind])}</b>. {L('Tu as choisi :')} <b>{L(pieces.find(p => p.key === doubt.target)?.label ?? '')}</b>.{doubt.advice.type === 'NOT_IDENTITY' && <> {L('Pour créer ton entreprise, il faut ta carte d’identité ou ton passeport.')}</>}</p>
          <div className="c5-actions">
            {doubt.advice.type === 'MOVE' && <button type="button" className="c5-btn small" disabled={busy} onClick={() => { const d = doubt, key = doubt.advice.type === 'MOVE' ? doubt.advice.key : doubt.target; void run(() => storePiece(d.file, d.b64, key)); }}>{L('Le ranger comme')} « {L(pieces.find(p => doubt.advice.type === 'MOVE' && p.key === doubt.advice.key)?.label ?? '')} »</button>}
            <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => { const d = doubt; void run(() => storePiece(d.file, d.b64, d.target)); }}>{L('Envoyer quand même')}</button>
            <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => { setDoubt(null); setPicked(null); }}>{L('Choisir un autre fichier')}</button>
          </div>
        </div>}
        {ci && <SeatLease business={business} record={record} documents={documents} onRefresh={onRefresh} />}
        {vault.length > 0 && <details className="c5-more"><summary>{L('Prendre un papier déjà dans mon coffre')}</summary><div className="c5-form">{pieces.filter(p => p.uploadable).map(p => <label key={p.key} className="c5-field">{L(p.label)}<select value={opt(p.key)} onChange={e => setOptions(o => ({ ...o, [p.key]: e.target.value }))} disabled={busy}><option value="">{L('Aucun document choisi')}</option>{vault.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>)}</div></details>}
        {ci && <details className="c5-more"><summary>{L('Plus d’options (facultatif)')}</summary><div className="c5-form">
          <label className="c5-field">{`${L('Domiciliation d’entreprise')} (${payableTariff(business.country, 25_000, lang, rates)} / ${L('mois')})`}<select value={opt('domiciliationMonths')} onChange={e => setOptions(o => ({ ...o, domiciliationMonths: e.target.value }))} disabled={busy}><option value="">{L('Pas de domiciliation (j’ai mon local)')}</option>{DOMICILIATION_DURATIONS.map(m => <option key={m} value={String(m)}>{m} {L('mois')} · {payableTariff(business.country, 25_000 * m, lang, rates)}</option>)}</select></label>
          <label className="c5-field">{`${L('Déclaration fiscale d’existence (DFE)')} · ${payableTariff(business.country, 25_000, lang, rates)}`}<select value={opt('dfeRequested')} onChange={e => setOptions(o => ({ ...o, dfeRequested: e.target.value }))} disabled={busy}><option value="">{L('Je la ferai moi-même')}</option><option value="oui">{L('Oui, Sankofa s’en occupe')}</option></select></label>
          <label className="c5-field">{`${L('Code import-export')} · ${payableTariff(business.country, 30_000, lang, rates)}`}<select value={opt('importExportRequested')} onChange={e => setOptions(o => ({ ...o, importExportRequested: e.target.value }))} disabled={busy}><option value="">{L('Je le ferai moi-même')}</option><option value="oui">{L('Oui, Sankofa s’en occupe')}</option></select></label>
          {companyFields}
          <a className="c5-btn secondary small c5-span" href={EDFE_URL} target="_blank" rel="noopener noreferrer">{L('Faire ma DFE en ligne')} ↗</a>
        </div></details>}
        {ent && <p className="c5-note">{L('Liste prévue par la loi OHADA. L’autorité peut en demander d’autres. Sankofa ne vérifie pas si les papiers sont authentiques.')}</p>}
        {!ci && !ent && companyFields && <details className="c5-more"><summary>{L('Capital et associés')}</summary><div className="c5-form">{companyFields}</div></details>}
        {!ci && !ent && <details className="c5-more"><summary>{COUNTRIES.find(c => c.code === business.country)?.ohada ? NATIONAL_WORDS[lang].documents : L('Pièces nationales à confirmer')}</summary><NationalRequirements country={business.country} lang={lang} /></details>}
        <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}>{busy ? <LoaderCircle size={16} className="one-r-spin" /> : null}{L('Continuer')} <ArrowRight size={16} /></button></div>
      </form>}

      {step === 3 && record && <form onSubmit={submit}>
        <h2 className="c5-panel-title">{L('Mon dossier')}</h2>
        <div className="c5-rows">
          <div className="c5-row"><span>{L('Pays')}</span><span className="c5-badge">{countryName(business.country)}</span></div>
          <div className="c5-row"><span>{L('Ton entreprise')}<small>{str('companyName')} · {str('address')}</small></span><span className="c5-badge">{formName(legalForm, business.country)}</span></div>
          <div className="c5-row"><span>{L('Dirigeant')}<small>{str('manager') || '—'}{str('contact') ? ` · ${str('contact')}` : ''}</small></span><span className={`c5-badge ${str('manager') ? '' : 'warm'}`}>{str('manager') ? L('OK') : L('À compléter')}</span></div>
          <div className="c5-row"><span>{L('Où en est mon dossier')}</span><span className="c5-badge">{L('En préparation')}</span></div>
          {!ent && <div className="c5-row"><span>{L('Papiers remplis pour toi')}<small>{prep === 'running' ? L('Remplissage en cours…') : toSign.length ? <a href="#documents">{L('Les signer')}</a> : L('Prêts dès que tes infos et ta CNI sont là')}</small></span><span className={`c5-badge ${toSign.length ? '' : 'warm'}`}>{prep === 'running' ? L('En cours') : toSign.length ? `${toSign.length} ${L('à signer')}` : prep === 'error' ? L('À relancer') : L('En attente')}</span></div>}
          <div className="c5-row"><span>{L('Mes papiers')}</span><span className={`c5-badge ${personalOk ? '' : 'warm'}`}>{personalOk ? L('À vérifier') : L('À fournir')}</span></div>
          {ent ? <>
            <div className="c5-row"><span>{L('Orientation')}<small>{L('Règles')} {qual?.ruleset ?? '—'}</small></span><span className="c5-badge warm">{L(qual?.outcome === 'POTENTIAL' ? 'À confirmer' : 'Vérification nécessaire')}</span></div>
            <div className="c5-row"><span>{L('Déclaration d’activité')}<small>{L('Acte uniforme OHADA, art. 62')}</small></span><span className="c5-badge">{L('Sans frais')}</span></div>
            <div className="c5-row"><span>{L('Préparation par SANKOFA ONE')}<small>{L('Récapitulatif et liste des pièces')}</small></span><span className="c5-badge">{L('Non facturée')}</span></div>
            <div className="c5-row"><span>{L('Prestations facultatives')}<small>{L('Accompagnement, comptabilité, abonnement')}</small></span><span className="c5-badge">{L('Séparées, prix annoncé avant')}</span></div>
          </> : <div className="c5-row"><span>{L('Prix Sankofa')}<small>{L('Sans les frais officiels')}</small></span><span className="c5-badge">{quoteRequiredForm(legalForm) ? (quoteFloor(legalForm) ? `${L('À partir de')} ${payableTariff(business.country, quoteFloor(legalForm), lang, rates)} · ${L('sur devis')}` : L('Sur devis')) : payableTariff(business.country, formalizationFee(legalForm), lang, rates)}</span></div>}
          {extras.map(([label, amount]) => <div key={label} className="c5-row"><span>{L(label)}<small>{L('Option choisie')}</small></span><span className="c5-badge">{payableTariff(business.country, amount, lang, rates)}</span></div>)}
          {!ent && !quoteRequiredForm(legalForm) && <div className="c5-row"><span>{L('TVA sur le prix Sankofa')}<small>{L('Taux appliqué')} : {vatPercentLabel(vatBp)}</small></span><span className="c5-badge">{payableTariff(business.country, sankofaVat(formalizationFee(legalForm) + extras.reduce((sum, [, amount]) => sum + amount, 0), vatBp), lang, rates)}</span></div>}
          {!ent && <div className="c5-row"><span>{L('Frais officiels')}<small>{ci ? L('Payés à part au CEPICI') : L('Payés à part, au tarif du pays')}</small></span><span className="c5-badge warm">{L('À confirmer')}</span></div>}
          {ci && !ent && <AuthorityRoutes country={business.country} city={seatCity(str('seatCommune'), business.city)} legalForm={legalForm} />}
          {!ent && (() => { const d = submissionDelay(data, business.country); return <div className="c5-row"><span>{L('Délai')}<small>{L(d.indicative ? THIRD_PARTY_NOTE : 'Environ, selon tes papiers')}</small></span><span className="c5-badge">{L(d.label)}{d.indicative ? ` · ${L('indicatif')}` : ''}</span></div>; })()}
        </div>
        {!ent && quoteRequiredForm(legalForm) && <QuoteCard businessId={business.id} country={business.country} />}
        <PrecheckPanel business={business} record={record} documents={documents} />
        {blockers.length > 0 && <div className="one-r-error" role="alert"><strong>{L('Il manque :')}</strong><ul>{blockers.map(b => <li key={b}>{L(b)}</li>)}</ul></div>}
        <label className="c5-check"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required disabled={busy} /><span>{L('Mes informations sont justes. J’accepte que SANKOFA ONE prépare mon dossier et que LEGALIS AFRICA le vérifie.')}</span></label>
        {ent && <>
          <label className="c5-check"><input type="checkbox" checked={honour} onChange={e => setHonour(e.target.checked)} required disabled={busy} /><span>{L('Sur l’honneur : je n’ai pas d’interdiction d’exercer ni de condamnation (OHADA, article 10). J’envoie mon casier judiciaire dans les 75 jours.')}</span></label>
          <label className="c5-check"><input type="checkbox" checked={transmission} onChange={e => setTransmission(e.target.checked)} disabled={busy} /><span>{L('Facultatif : LEGALIS AFRICA peut envoyer mon dossier à l’autorité quand c’est possible. Sinon, je le dépose moi-même sur le site officiel.')}</span></label>
        </>}
        <p className="c5-note c5-note-flex"><ShieldCheck size={16} /> {L(ent ? 'Ce n’est pas encore la déclaration officielle : seule l’autorité te donne ton numéro. Ce statut ne suffit pas pour une activité réglementée.' : 'Envoyer ton dossier ne crée pas encore ton entreprise. Les démarches officielles sont faites par des personnes habilitées.')}</p>
        <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy || !confirmed || (ent && !honour) || blockers.length > 0}>{busy ? <LoaderCircle size={16} className="one-r-spin" /> : null}{L('J’envoie mon dossier')} <ArrowRight size={16} /></button><button type="button" className="c5-btn secondary" disabled={busy} onClick={() => go(1)}>{L('Modifier')} <ArrowRight size={16} /></button></div>
      </form>}

      {error && <p className="one-r-error" role="alert">{error}</p>}
      {frictionHigh({ failedSaves, blockedAtValidation }) && <p className="c5-express-help">{L('Tu bloques ? Un conseiller te répond sur WhatsApp.')} <a className="c5-link" href={COMPANY.whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => trackUx('ux_support_requested', { country: business.country })}>{L('Parler à un conseiller')}</a></p>}
      {notice && <p className="c5-note ok" role="status"><Check size={15} /> {notice}</p>}
    </div>
  </section>;
}
