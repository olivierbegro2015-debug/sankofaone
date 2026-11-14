// P06–P09 « Dossier express » : projet, informations, documents, validation.
// Every step saves the draft through the engine; submission re-checks the dossier server-side.
import { PrecheckPanel } from '../v52/PrecheckPanel';
import '@/one/apiTerms';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Check, LoaderCircle, Plus, ShieldCheck } from 'lucide-react';
import { currentUserId, request } from '../api';
import { saveLocalDraft, unlockedFor } from '../offlineVault';
import { L } from '../appI18n';
import { countryName, COUNTRIES } from '../countries';
import { NATIONAL_WORDS } from '../countryPresentation';
import { submissionDelay } from '../compliance';
import { FIXED_PEGS_PER_EUR, localTariff, type Rates } from '../countryPresentation';
import { countryPack } from '../countries';
import { getRates } from '../exchange.functions';
import { IdentityScan } from '../IdentityScan';
import { NationalRequirements } from '../NationalRequirements';
import { DOMICILIATION_DURATIONS, EDFE_URL, SANKOFA_FORMALIZATION_FEE, SANKOFA_VAT_RATE, sankofaVat } from '../simulator';
import type { UiLang } from '../i18n';
import type { Business, DocumentItem, RecordItem } from '../types';
import { SeatLease } from './SeatLease';
import '../formalityTerms';
import '../entreprenantTerms';
import { ENTREPRENANT_FORM, isPhoneNumber, personalPhoneRequired, type Qualification } from '../entrepreneurStatus';
import { documentsToSign } from '../signQueue';
import { contactError, expressPieces, expressResumeStep, linkedDocument, PIECE_BADGE, submitBlockers, type PieceStatus } from './express';

const STEPS = ['Ton projet', 'Informations', 'Documents', 'Validation'];
const HEAD: [string, string][] = [
  ['Décris ton projet en quelques mots', 'Ces informations servent à préparer tes documents. Ton dossier est sauvegardé à chaque étape.'],
  ['Complète uniquement tes informations utiles', 'Une photo de ta pièce peut accélérer le remplissage : chaque donnée lue doit être confirmée.'],
  ['Les documents nécessaires, sans jargon', 'Liste calculée selon ton pays, ta forme juridique et les règles applicables.'],
  ['Vérifie ton dossier avant confirmation', 'Les données légales, les honoraires et les frais administratifs sont présentés séparément.'],
];
const BADGE_TONE: Record<PieceStatus, string> = { PROVIDED: '', TO_PROVIDE: 'warm', TO_CONFIRM: '', SANKOFA: '' };
const MIMES = ['application/pdf', 'image/png', 'image/jpeg'];
const toB64 = (f: File) => new Promise<string>((ok, ko) => { const r = new FileReader(); r.onerror = () => ko(new Error('Lecture du fichier impossible.')); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.readAsDataURL(f); });
const money = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;

type Props = { business: Business; record?: RecordItem; documents: DocumentItem[]; lang: UiLang; contactDefault?: string; onRefresh: () => Promise<void>; onCreated: (id: string) => void };

export function DossierExpress({ business, record, documents, lang, contactDefault, onRefresh, onCreated }: Props) {
  const data = record?.data ?? {};
  const str = (k: string, fallback = '') => String(data[k] ?? fallback);
  const [step, setStep] = useState(() => Math.min(3, expressResumeStep(record, documents)));
  const [project, setProject] = useState({ companyName: str('companyName', business.name), activity: str('activity', business.activity ?? ''), address: str('address') });
  const [info, setInfo] = useState({ manager: str('manager'), contact: str('contact', contactDefault ?? ''), maritalStatus: str('maritalStatus') });
  const [honour, setHonour] = useState(false);
  const [transmission, setTransmission] = useState(false);
  const [options, setOptions] = useState<Record<string, string>>({});
  const [target, setTarget] = useState('identityDocumentId');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [rates, setRates] = useState<Rates | null>(null);
  const currency = countryPack(business.country)?.currency ?? 'XOF';
  useEffect(() => { if (!FIXED_PEGS_PER_EUR[currency]) void getRates().then(setRates).catch(() => {}); }, [currency]);

  const ent = business.legalForm === ENTREPRENANT_FORM;
  const ci = business.country === 'CI' && !ent;
  const needPhone = ent && personalPhoneRequired(business.country);
  const qual = data['qualification'] as Pick<Qualification, 'outcome' | 'ruleset'> | undefined;
  const legalForm = str('legalForm', business.legalForm);
  const pieces = expressPieces(business.country, legalForm, data, documents);
  const opt = (k: string) => options[k] ?? str(k);
  const furthest = Math.max(step, Math.min(3, expressResumeStep(record, documents)));

  async function run(task: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('');
    try { await task(); } catch (e) { setError(e instanceof Error ? e.message : L('Enregistrement impossible. Réessaie.')); }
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

  const saveProject = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    const fields = { companyName: project.companyName.trim(), activity: project.activity.trim(), address: project.address.trim() };
    if (record && typeof navigator !== 'undefined' && !navigator.onLine) {
      // V5.4 : hors connexion, seuls ces 3 champs d'un brouillon existant peuvent être préparés, chiffrés sur l'appareil.
      const uid = await currentUserId();
      if (!uid || !unlockedFor(uid)) throw new Error(L('Pas de connexion. Déverrouille le coffre hors connexion (Paramètres → Hors connexion) pour préparer ce brouillon sur l’appareil.'));
      if (record.status !== 'DRAFT') throw new Error(L('Ce dossier n’est plus un brouillon : il ne peut pas être modifié hors connexion.'));
      await saveLocalDraft({ userId: uid, businessId: business.id, recordId: record.id, baseRevision: record.revision ?? 0, fields, title: record.title });
      setNotice(L('Brouillon local chiffré enregistré sur cet appareil, non transmis. Synchronise-le au retour d’Internet.'));
      return;
    }
    if (record) await patch({ title: `Création · ${fields.companyName}`, data: fields, expectedRevision: record.revision });
    else { const created = await request<RecordItem>(`/v2/businesses/${business.id}/formalizations`, { method: 'POST', body: JSON.stringify({ title: `Création · ${fields.companyName}`, data: { ...fields, legalForm: business.legalForm } }) }); onCreated(created.id); }
    await onRefresh(); go(1);
  }); };
  const saveInfo = (e: FormEvent) => { e.preventDefault(); const err = needPhone && !isPhoneNumber(info.contact) ? 'Indique ton numéro de téléphone personnel, à ton nom.' : contactError(info.contact); if (err) { setError(L(err)); return; } void run(async () => {
    await patch({ data: { manager: info.manager.trim(), contact: info.contact.trim(), ...(ent ? { maritalStatus: info.maritalStatus } : {}) }, expectedRevision: record!.revision });
    await onRefresh(); go(2); prepareDocuments();
  }); };
  const upload = (file?: File) => { if (!file || !record) return; if (!MIMES.includes(file.type)) { setError(L('Choisis une photo (JPEG, PNG) ou un PDF.')); return; } if (file.size > 5 * 1024 * 1024) { setError(L('Fichier trop lourd (5 Mo maximum).')); return; } void run(async () => {
    const personal = pieces.find(p => p.key === target)?.personal;
    const doc = await request<DocumentItem>(`/v2/businesses/${business.id}/documents`, { method: 'POST', body: JSON.stringify({ name: file.name.slice(0, 170), category: personal ? 'Identité' : 'Juridique', mimeType: file.type, contentBase64: await toB64(file) }) });
    await patch({ data: { [target]: doc.id } });
    await onRefresh(); setNotice(L('Pièce ajoutée à ton dossier.')); prepareDocuments();
  }); };
  const saveDocuments = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    if (Object.keys(options).length) { await patch({ data: options }); setOptions({}); await onRefresh(); }
    go(3); prepareDocuments();
  }); };
  const submit = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    await patch({ status: 'IN_REVIEW', data: ent ? { mandate: true, honourDeclaration: true, transmissionConsent: transmission } : { mandate: true }, expectedRevision: record!.revision });
    await onRefresh();
  }); };

  const vault = documents.filter(d => d.category !== 'Formalisation');
  const blockers = submitBlockers(record, business.legalForm, documents);
  const domMonths = Number(str('domiciliationMonths') || 0);
  const extras: [string, number][] = ci ? [
    ...(domMonths > 0 ? [[`Domiciliation · ${domMonths} mois`, 25_000 * domMonths] as [string, number]] : []),
    ...(str('dfeRequested') === 'oui' ? [['Déclaration fiscale d’existence (DFE)', 25_000] as [string, number]] : []),
    ...(str('importExportRequested') === 'oui' ? [['Code import-export', 30_000] as [string, number]] : []),
  ] : [];
  const toSign = record ? documentsToSign(documents).filter(d => d.name.includes(record.title)) : [];
  const personalOk = pieces.filter(p => p.personal).some(p => p.status === 'PROVIDED');

  return <section className="c5-express" aria-labelledby="c5-express-title">
    <p className="c5-eyebrow">{L('Dossier express')} · {step + 1}/4</p>
    <h1 id="c5-express-title" className="c5-headline">{L(HEAD[step]![0])}</h1>
    <p className="c5-sub">{L(HEAD[step]![1])}</p>
    <ol className="c5-steps c5-express-steps" aria-label={L('Étapes du dossier express')}>{STEPS.map((s, i) => {
      const state = i === step ? 'now' : i < furthest || i < step ? 'done' : '';
      return <li key={s} className={state} aria-current={i === step ? 'step' : undefined}><button type="button" className={state} disabled={busy || i > furthest || (!record && i > 0)} onClick={() => go(i)}>{state === 'done' && <Check size={13} />}{L(s)}</button></li>;
    })}</ol>

    <div className="c5-panel c5-express-card">
      {step === 0 && <form onSubmit={saveProject}>
        <h2 className="c5-panel-title">{L('Ton projet')}</h2>
        <div className="c5-form">
          <label className="c5-field">{L('Nom de ton activité')}<input value={project.companyName} onChange={e => setProject(p => ({ ...p, companyName: e.target.value }))} required maxLength={160} placeholder={L('Ex. Boutique Awa')} disabled={busy} /></label>
          <label className="c5-field">{L('Forme juridique')}<input value={ent ? L('Entreprenant (personne physique)') : legalForm} readOnly /></label>
          <label className="c5-field c5-span">{L('Activité principale')}<textarea value={project.activity} onChange={e => setProject(p => ({ ...p, activity: e.target.value }))} required maxLength={4000} rows={3} placeholder={L('Ce que tu vends ou fabriques, en une phrase')} disabled={busy} /></label>
          <label className="c5-field c5-span">{L(ent ? 'Adresse d’exercice de l’activité' : 'Adresse du siège')}<input value={project.address} onChange={e => setProject(p => ({ ...p, address: e.target.value }))} required maxLength={500} placeholder={L('Commune, quartier, rue et repère')} disabled={busy} /></label>
        </div>
        <p className="c5-note">{L('Pays du dossier')} : <strong>{countryName(business.country)}</strong>.</p>
        <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}>{busy ? <LoaderCircle size={16} className="one-r-spin" /> : null}{L('Enregistrer et continuer')} <ArrowRight size={16} /></button></div>
      </form>}

      {step === 1 && record && <form onSubmit={saveInfo}>
        <h2 className="c5-panel-title">{L('Ton identité et tes coordonnées')}</h2>
        <div className="c5-form">
          <label className="c5-field">{L('Nom et prénoms')}<input value={info.manager} onChange={e => setInfo(v => ({ ...v, manager: e.target.value }))} required maxLength={160} placeholder={L('Nom complet')} autoComplete="name" disabled={busy} /></label>
          <label className="c5-field">{L(needPhone ? 'Ton téléphone personnel (à ton nom)' : 'Contact')}<input value={info.contact} onChange={e => setInfo(v => ({ ...v, contact: e.target.value }))} maxLength={120} placeholder={L(needPhone ? 'Exemple : +225 07 00 00 00 00' : 'Téléphone ou e-mail')} autoComplete="tel" inputMode={needPhone ? 'tel' : undefined} required={needPhone} disabled={busy} />{needPhone && <small>{L('Exigé par le décret n° 2017-409, art. 2.')}</small>}</label>
          {ent && <label className="c5-field">{L('Situation matrimoniale (facultatif)')}<select value={info.maritalStatus} onChange={e => setInfo(v => ({ ...v, maritalStatus: e.target.value }))} disabled={busy}><option value="">{L('Je préfère ne pas répondre')}</option><option value="SINGLE">{L('Célibataire')}</option><option value="MARRIED">{L('Marié(e)')}</option><option value="OTHER">{L('Autre situation')}</option></select></label>}
        </div>
        {data['idNumber'] && linkedDocument(data, 'identityDocumentId', documents)
          ? <p className="c5-note ok"><Check size={15} /> {L('Pièce lue et rattachée')} : {str('idSurname')} {str('idGivenNames')} · n° {str('idNumber')}</p>
          : <IdentityScan businessId={business.id} recordId={record.id} onDone={names => { setInfo(v => ({ ...v, manager: v.manager.trim() ? v.manager : `${names.givenNames} ${names.surname}`.trim() })); void onRefresh(); setNotice(L('Pièce rattachée à ton dossier.')); prepareDocuments(); }} />}
        <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}>{busy ? <LoaderCircle size={16} className="one-r-spin" /> : null}{L('Enregistrer et continuer')} <ArrowRight size={16} /></button></div>
      </form>}

      {step === 2 && record && <form onSubmit={saveDocuments}>
        <h2 className="c5-panel-title">{L('Mes pièces')}</h2>
        <div className="c5-rows">{pieces.map(p => <div key={p.key} className="c5-row"><span>{L(p.label)}{p.detail && <small>{L(p.detail)}</small>}{p.key === 'identityDocumentId' && <small>{L(ent ? 'Obligatoire' : 'Seule pièce obligatoire')}</small>}{p.status === 'SANKOFA' && <small>{L('Rien à faire : Sankofa la prépare pour toi')}</small>}</span><span className={`c5-badge ${BADGE_TONE[p.status]}`}>{p.status === 'PROVIDED' && <Check size={12} />}{L(PIECE_BADGE[p.status])}</span></div>)}</div>
        <div className="c5-upload">
          <label className="c5-field">{L('Pour quelle pièce ?')}<select value={target} onChange={e => setTarget(e.target.value)} disabled={busy}>{pieces.filter(p => p.uploadable).map(p => <option key={p.key} value={p.key}>{L(p.label)}</option>)}</select></label>
          <label className="c5-btn secondary c5-file">{busy ? <LoaderCircle size={16} className="one-r-spin" /> : <Plus size={16} />}{L('Ajouter une photo ou un fichier')}<input type="file" accept="image/jpeg,image/png,application/pdf" capture="environment" disabled={busy} onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} /></label>
        </div>
        {ci && <SeatLease business={business} record={record} documents={documents} onRefresh={onRefresh} />}
        {vault.length > 0 && <details className="c5-more"><summary>{L('Utiliser un document déjà dans mon coffre')}</summary><div className="c5-form">{pieces.filter(p => p.uploadable).map(p => <label key={p.key} className="c5-field">{L(p.label)}<select value={opt(p.key)} onChange={e => setOptions(o => ({ ...o, [p.key]: e.target.value }))} disabled={busy}><option value="">{L('Aucun document choisi')}</option>{vault.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>)}</div></details>}
        {ci && <details className="c5-more"><summary>{L('Options et détails (facultatif)')}</summary><div className="c5-form">
          <label className="c5-field">{L('Domiciliation d’entreprise (25 000 FCFA / mois)')}<select value={opt('domiciliationMonths')} onChange={e => setOptions(o => ({ ...o, domiciliationMonths: e.target.value }))} disabled={busy}><option value="">{L('Pas de domiciliation (j’ai mon local)')}</option>{DOMICILIATION_DURATIONS.map(m => <option key={m} value={String(m)}>{m} {L('mois')} · {money(25_000 * m)}</option>)}</select></label>
          <label className="c5-field">{L('Déclaration fiscale d’existence (DFE) · 25 000 FCFA')}<select value={opt('dfeRequested')} onChange={e => setOptions(o => ({ ...o, dfeRequested: e.target.value }))} disabled={busy}><option value="">{L('Je la ferai moi-même')}</option><option value="oui">{L('Oui, à préparer par Sankofa')}</option></select></label>
          <label className="c5-field">{L('Code import-export · 30 000 FCFA')}<select value={opt('importExportRequested')} onChange={e => setOptions(o => ({ ...o, importExportRequested: e.target.value }))} disabled={busy}><option value="">{L('Je le ferai moi-même')}</option><option value="oui">{L('Oui, à préparer par Sankofa')}</option></select></label>
          {!['EI', 'ASSOCIATION', 'ONG', 'FONDATION'].includes(legalForm) && <>
            <label className="c5-field">{L('Capital social (FCFA)')}<input inputMode="numeric" value={opt('capital')} onChange={e => setOptions(o => ({ ...o, capital: e.target.value.replace(/\D/g, '').slice(0, 13) }))} disabled={busy} /></label>
            <label className="c5-field">{L('Ville de signature')}<input value={opt('city')} maxLength={80} placeholder="Abidjan" onChange={e => setOptions(o => ({ ...o, city: e.target.value }))} disabled={busy} /></label>
            {(legalForm === 'SARL' || legalForm === 'SARLU') && <label className="c5-field">{L('Nature des apports')}<select value={opt('contributionType')} onChange={e => setOptions(o => ({ ...o, contributionType: e.target.value }))} disabled={busy}><option value="">{L('En numéraire (argent)')}</option><option value="nature">{L('En nature (biens)')}</option><option value="mixte">{L('Mixtes')}</option></select></label>}
            {legalForm === 'SARL' && <label className="c5-field">{L('Circuit des actes')}<select value={opt('circuit')} onChange={e => setOptions(o => ({ ...o, circuit: e.target.value }))} disabled={busy}><option value="">{L('Sous seing privé')}</option><option value="notarie">{L('Par notaire')}</option></select></label>}
          </>}
          <a className="c5-btn secondary small c5-span" href={EDFE_URL} target="_blank" rel="noopener noreferrer">{L('Point e-DFE : faire ma déclaration fiscale d’existence en ligne')} ↗</a>
        </div></details>}
        {ent && <p className="c5-note">{L(business.country === 'CI' ? 'Pièces prévues par l’Acte uniforme OHADA (art. 62 et 63) et par le décret ivoirien n° 2017-409 (art. 2). La liste réellement demandée par Côte d’Ivoire PME reste à confirmer ; Sankofa n’en vérifie pas l’authenticité.' : 'Pièces prévues par l’Acte uniforme OHADA (art. 62 et 63). Liste à confirmer auprès de l’autorité compétente ; Sankofa n’en vérifie pas l’authenticité.')}</p>}
        {!ci && !ent && <details className="c5-more"><summary>{COUNTRIES.find(c => c.code === business.country)?.ohada ? NATIONAL_WORDS[lang].documents : L('Pièces nationales à confirmer')}</summary><NationalRequirements country={business.country} lang={lang} /></details>}
        <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}>{busy ? <LoaderCircle size={16} className="one-r-spin" /> : null}{L('Voir le récapitulatif')} <ArrowRight size={16} /></button></div>
      </form>}

      {step === 3 && record && <form onSubmit={submit}>
        <h2 className="c5-panel-title">{L('Récapitulatif')}</h2>
        <div className="c5-rows">
          <div className="c5-row"><span>{L('Pays de formalisation')}</span><span className="c5-badge">{countryName(business.country)}</span></div>
          <div className="c5-row"><span>{L('Ton entreprise')}<small>{str('companyName')} · {str('address')}</small></span><span className="c5-badge">{legalForm}</span></div>
          <div className="c5-row"><span>{L('Dirigeant')}<small>{str('manager') || '—'}{str('contact') ? ` · ${str('contact')}` : ''}</small></span><span className={`c5-badge ${str('manager') ? '' : 'warm'}`}>{str('manager') ? L('Renseigné') : L('À compléter')}</span></div>
          <div className="c5-row"><span>{L('Situation du dossier')}</span><span className="c5-badge">{L('Préparation')}</span></div>
          {!ent && <div className="c5-row"><span>{L('Documents remplis automatiquement')}<small>{prep === 'running' ? L('Remplissage en cours…') : toSign.length ? <a href="#documents">{L('Ouvrir mon coffre pour les signer')}</a> : L('Remplis dès que tes informations et ta CNI sont enregistrées')}</small></span><span className={`c5-badge ${toSign.length ? '' : 'warm'}`}>{prep === 'running' ? L('En cours') : toSign.length ? `${toSign.length} ${L('à signer')}` : prep === 'error' ? L('À relancer') : L('En attente')}</span></div>}
          <div className="c5-row"><span>{L('Documents personnels')}</span><span className={`c5-badge ${personalOk ? '' : 'warm'}`}>{personalOk ? L('À vérifier') : L('À fournir')}</span></div>
          {ent ? <>
            <div className="c5-row"><span>{L('Orientation')}<small>{L('Règles')} {qual?.ruleset ?? '—'}</small></span><span className="c5-badge warm">{L(qual?.outcome === 'POTENTIAL' ? 'À confirmer' : 'Vérification nécessaire')}</span></div>
            <div className="c5-row"><span>{L('Déclaration d’activité')}<small>{L('Acte uniforme OHADA, art. 62')}</small></span><span className="c5-badge">{L('Sans frais')}</span></div>
            <div className="c5-row"><span>{L('Préparation par Sankofa One')}<small>{L('Récapitulatif et liste des pièces')}</small></span><span className="c5-badge">{L('Non facturée')}</span></div>
            <div className="c5-row"><span>{L('Prestations facultatives')}<small>{L('Accompagnement, comptabilité, abonnement')}</small></span><span className="c5-badge">{L('Séparées, prix annoncé avant')}</span></div>
          </> : <div className="c5-row"><span>{L('Honoraires SANKOFA')}<small>{L('Hors frais officiels')}</small></span><span className="c5-badge">{localTariff(business.country, SANKOFA_FORMALIZATION_FEE, lang, rates)}</span></div>}
          {extras.map(([label, amount]) => <div key={label} className="c5-row"><span>{L(label)}<small>{L('Option choisie')}</small></span><span className="c5-badge">{localTariff(business.country, amount, lang, rates)}</span></div>)}
          {!ent && <div className="c5-row"><span>{L('TVA sur les honoraires et options Sankofa')}<small>{L('Taux appliqué')} : {SANKOFA_VAT_RATE * 100} %</small></span><span className="c5-badge">{localTariff(business.country, sankofaVat(SANKOFA_FORMALIZATION_FEE + extras.reduce((sum, [, amount]) => sum + amount, 0)), lang, rates)}</span></div>}
          {!ent && <div className="c5-row"><span>{L('Frais officiels')}<small>{ci ? L('Barème CEPICI, payé à part') : L('Selon le barème de l’autorité nationale')}</small></span><span className="c5-badge warm">{L('À confirmer')}</span></div>}
          {ci && <div className="c5-row"><span>{L('Délai de dépôt estimé')}<small>{L('Indicatif, selon les pièces fournies')}</small></span><span className="c5-badge">{L(submissionDelay(data).label)}</span></div>}
        </div>
        <PrecheckPanel business={business} record={record} documents={documents} />
        {blockers.length > 0 && <div className="one-r-error" role="alert"><strong>{L('Avant d’envoyer :')}</strong> {blockers.map(L).join(' ')}</div>}
        <label className="c5-check"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required disabled={busy} /><span>{L('Je confirme que ces informations sont exactes et j’autorise Sankofa One à préparer mon dossier pour le contrôle LEGALIS AFRICA.')}</span></label>
        {ent && <>
          <label className="c5-check"><input type="checkbox" checked={honour} onChange={e => setHonour(e.target.checked)} required disabled={busy} /><span>{L('Déclaration sur l’honneur : je n’ai fait l’objet d’aucune interdiction d’exercer ni d’aucune condamnation visée à l’article 10 de l’Acte uniforme OHADA. Je fournirai mon casier judiciaire dans les 75 jours.')}</span></label>
          <label className="c5-check"><input type="checkbox" checked={transmission} onChange={e => setTransmission(e.target.checked)} disabled={busy} /><span>{L('Facultatif : j’autorise LEGALIS AFRICA à transmettre mon dossier à l’autorité compétente si un canal autorisé existe. Sans cet accord, rien n’est transmis : je dépose moi-même via le site officiel.')}</span></label>
        </>}
        <p className="c5-note c5-note-flex"><ShieldCheck size={16} /> {L(ent ? 'Valider ton dossier n’est pas une déclaration officielle. Seule l’autorité compétente délivre ton numéro de déclaration d’activité. Le statut d’entreprenant n’autorise pas à lui seul une activité réglementée.' : 'Confirmer ton dossier n’équivaut ni à un dépôt ni à une immatriculation. Les étapes engageantes sont réalisées seulement par des intervenants habilités.')}</p>
        <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy || !confirmed || (ent && !honour) || blockers.length > 0}>{busy ? <LoaderCircle size={16} className="one-r-spin" /> : null}{L(ent ? 'Valider le dossier' : 'Soumettre pour contrôle')} <ArrowRight size={16} /></button><button type="button" className="c5-btn secondary" disabled={busy} onClick={() => go(1)}>{L('Corriger les informations')} <ArrowRight size={16} /></button></div>
      </form>}

      {error && <p className="one-r-error" role="alert">{error}</p>}
      {notice && <p className="c5-note ok" role="status"><Check size={15} /> {notice}</p>}
    </div>
  </section>;
}
