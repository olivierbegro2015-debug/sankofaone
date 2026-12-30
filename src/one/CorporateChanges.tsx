// Lot C1 : « Modifier mon entreprise » — diagnostic, questions courtes, relecture du devis, puis suivi jusqu'à la fiche mise à jour.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { PenLine } from 'lucide-react';
import { request } from './api';
import { L, appLang, appLocale } from './appI18n';
import { countryPack } from './countries';
import { FIXED_PEGS_PER_EUR, RATES_UNAVAILABLE, payableTariff, chargeNotice, type Rates } from './countryPresentation';
import { getRates } from './exchange.functions';
import { startChangePayment } from './payments.functions';
import { isComplexChange, requestFee, CLOSING_OUTCOMES, DEBTS_REASON, OPPOSITIONS, closingLastStep, stageAllows, type ClosingOutcome, type DissolutionFacts, type LifeStage, type Oppositions, DISSOLUTION_REASONS, SOLE_OWNER_KIND, dissolutionLastStep, type DissolutionReason, type SoleOwnerKind, OHADA_SARL_MIN_CAPITAL, REDUCTION_CAUSES, REDUCTION_METHODS, type ReductionCause, type ReductionMethod, ACTIVITY_MODES, BUYER_KIND, CAPITAL_MODES, NAME_CHECK, REGULATED_HINT, REGULATED_LABEL, type ActivityMode, type NameCheck, type Regulated, CLAUSE_LABEL, PAYMENT_TERMS, cessionNeedsApproval, CHANGE_LABEL, CHANGE_TYPES, DEPARTURE_LABEL, FIELD_LABEL, ID_TYPES, IN_KIND_AUDITOR_THRESHOLD, MANAGER_MODES, MAX_SUBSCRIBERS, openTypesFor, changeCountryName, PREMISES_LABEL, RESERVE_SOURCES, REVOCATION_WARNING, STATUTES_LABEL, answersFor, diagnose, documentsFor, fcfa, quote, summaryLines, type CapitalMode, type ChangeType, type Departure, type IdType, type InStatutes, type ManagerMode, type QuoteLine, type ReserveSource, type BuyerKind, type ClauseAnswer, type PaymentTerms } from './corporateChange';
import { CountrySearchSelect } from './CountrySearchSelect';
import './corporate.css';
import './quoteTerms';
import { registrationLabel } from './corporateGlobal';
import { autoActsCountry } from './nationalLaw';

type Change = { id: string; type: ChangeType; label: string; status: string; statusLabel: string; revision: number; summary: [string, string][]; documentsNeeded: string[]; createdAt: string; quote: { lines: QuoteLine[]; sankofaTotal: number; registryPending: boolean }; registryFeeReference: string | null; paymentStatus: string | null; paid: boolean; payable: boolean; decisionDocumentId: string | null; filingReference: string | null; appliedAt: string | null; closedReason: string | null; actsDocumentIds: string[]; requesterRole: 'OWNER' | 'MANDATARY'; mandateChecked: boolean; mandatorName: string | null; templateValidated?: boolean; next: string };
type Event = { id: string; field: string; before: string | null; after: string; effectiveDate: string; createdAt: string };
type Doc = { id: string; name: string; createdAt: string };
type Data = { enabled: boolean; fee: number; closing?: { stage: LifeStage; dissolution: DissolutionFacts | null }; role?: string; registered?: boolean; items: Change[]; events: Event[]; documents: Doc[] };

type Fmt = (n: number) => string;
const cfaFmt: Fmt = n => `${n.toLocaleString('fr-FR')} FCFA`;
const money = (n: number | null, f: Fmt = cfaFmt) => n === null ? L('Connus avec l’ordre de recette du tribunal') : f(n);
/** Prices in the business country's currency (never FCFA outside the CFA zones). */
function usePriceFmt(country: string): Fmt {
  const [rates, setRates] = useState<Rates | null>(null);
  const currency = countryPack(country)?.currency ?? 'XOF';
  useEffect(() => { if (currency !== 'XOF' && currency !== 'XAF' && !FIXED_PEGS_PER_EUR[currency]) void getRates().then(r => setRates(r ?? RATES_UNAVAILABLE)).catch(() => setRates(RATES_UNAVAILABLE)); }, [currency]);
  return n => payableTariff(country, n, appLang(), rates);
}
const day = (d: string) => new Date(d).toLocaleDateString(appLocale());
/** Valeur d'un résumé : date lisible, sinon libellé traduit si c'est un libellé fixe. */
export const shown = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00Z`).toLocaleDateString(appLocale()) : L(v);

export function QuoteLines({ lines, fmt }: { lines: QuoteLine[]; fmt?: Fmt }) {
  return <div className="cc-quote">{lines.map(l => <div key={l.label} className="c5-row"><span>{L(l.label)}<small>{l.payTo === 'TRIBUNAL' ? L('À régler au tribunal de commerce') : L('À régler à Sankofa (Mobile Money)')}</small></span><b>{money(l.amount, fmt)}</b></div>)}</div>;
}

export function CorporateChanges({ business, isAdmin }: { business: { id: string; name: string; country: string; legalForm: string; activity?: string; role?: string }; isAdmin: boolean }) {
  const priceFmt = usePriceFmt(business.country);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(-1);
  const ohada = autoActsCountry(business.country);
  const [type, setType] = useState<ChangeType>('SIEGE');
  const [a, setA] = useState<Record<string, unknown>>({});
  const [consent, setConsent] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [pick, setPick] = useState<Record<string, string>>({});
  const pay = useServerFn(startChangePayment);
  const owner = business.role === 'OWNER';
  // Clients autorisés : le dirigeant, ou un membre qui agit sur procuration ou mandat officiel (vérifié par l'équipe).
  const mandatary = !owner && business.role === 'ASSISTANT';
  const canRequest = owner || mandatary;
  const [mandate, setMandate] = useState<{ documentId: string; mandatorName: string; confirmed: boolean }>({ documentId: '', mandatorName: '', confirmed: false });
  const mandateReady = !mandatary || (Boolean(mandate.documentId) && mandate.mandatorName.trim().length >= 3 && mandate.confirmed);
  const load = useCallback(() => request<Data>(`/v2/businesses/${business.id}/changes`, { fresh: true }).then(r => { setData(r); setError(''); }).catch(e => setError((e as Error).message)), [business.id]);
  useEffect(() => { void load(); }, [load]);
  const today = new Date().toISOString().slice(0, 10);
  const stage: LifeStage = data?.closing?.stage ?? 'ACTIVE';
  const facts = data?.closing?.dissolution ?? null;
  const diag = useMemo(() => { const g = stageAllows(stage, type); return g.ok ? diagnose(type, business, { sameCountry: a['sameCountry'] }) : g; }, [stage, type, business, a]);
  const check = answersFor(type, a, today, business.legalForm);
  const total = type === 'SIEGE' || type === 'NOM' || type === 'ACTIVITE' ? 4 : type === 'DISSOLUTION' ? dissolutionLastStep(a['soleOwner']) + 2 : type === 'CLOTURE' ? closingLastStep(Boolean(facts?.transfer)) + 2 : 5;
  const transfer = type === 'DISSOLUTION' && a['soleOwner'] === 'COMPANY';
  const stepOf = 'error' in check ? (('step' in check ? check.step : undefined) ?? 99) : 99;
  const capReady = (n: number) => !('error' in check) || stepOf > n;
  const capError = (n: number, keys: string[]) => 'error' in check && stepOf === n && filled(keys) ? <p className="one-r-error" role="alert">{L(check.error)}</p> : null;
  const num = (k: string) => { const v = Number(String(a[k] ?? '').replace(/\s/g, '')); return Number.isFinite(v) && v > 0 ? v : 0; };
  const subs = (Array.isArray(a['subscribers']) ? a['subscribers'] : []) as Record<string, unknown>[];
  const setSub = (i: number, k: string, v: unknown) => set('subscribers', subs.map((x, j) => j === i ? { ...x, [k]: v } : x));
  const nominal = num('currentParts') ? num('currentCapital') / num('currentParts') : 0;
  if (!data) return error ? <section className="c5-panel"><p className="one-r-error" role="alert">{error}</p></section> : null;
  if (!data.enabled && !isAdmin) return null;
  const set = (k: string, v: unknown) => setA(x => ({ ...x, [k]: v }));
  const open = data.items.find(i => i.type === type && !['APPLIED', 'CANCELLED', 'REJECTED'].includes(i.status));
  const send = async () => {
    setBusy(true); setError('');
    try { await request(`/v2/businesses/${business.id}/changes`, { method: 'POST', body: JSON.stringify({ type, answers: a, consent, clientRequestId: requestId, ...(mandatary ? { mandate } : {}) }) }); setStep(-1); setA({}); setConsent(false); setRequestId(crypto.randomUUID()); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const act = async (c: Change, path: string, body: Record<string, unknown> = {}) => {
    setBusy(true); setError('');
    try { await request(`/v2/businesses/${business.id}/changes/${c.id}/${path}`, { method: 'POST', body: JSON.stringify({ ...body, revision: c.revision }) }); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const payNow = async (c: Change) => {
    const notice = chargeNotice(business.country, c.quote.sankofaTotal, appLang(), null);
    if (notice && !window.confirm(notice)) return;
    setBusy(true); setError('');
    try { const r = await pay({ data: { changeId: c.id } }); if (r.ok) location.assign(r.url); else setError(L(r.message)); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const filled = (keys: string[]) => keys.every(k => a[k] !== undefined && String(a[k]).trim() !== '');
  const choice = (k: string, v: unknown, label: string) => <button key={String(v)} type="button" className={`cc-choice${a[k] === v ? ' on' : ''}`} aria-pressed={a[k] === v} onClick={() => set(k, v)}>{L(label)}</button>;
  const nav = (n: number, ready: boolean) => <div className="c5-actions"><button className="c5-btn secondary" onClick={() => setStep(n - 1)}>{L('Retour')}</button><button className="c5-btn" disabled={!ready} onClick={() => setStep(n + 1)}>{L('Continuer')} →</button></div>;
  const lastError = (keys: string[]) => 'error' in check && filled(keys) ? <p className="one-r-error" role="alert">{L(check.error)}</p> : null;
  const field = (k: string, label: string, props: Record<string, unknown> = {}) => <label className="cc-field">{L(label)}<input value={String(a[k] ?? '')} onChange={e => set(k, e.target.value)} {...props} /></label>;
  return <section className="c5-panel cc" aria-labelledby="cc-title">
    <h2 className="c5-panel-title" id="cc-title"><PenLine size={18} /> {L('Modifier mon entreprise')}</h2>
    {!data.enabled && <p className="c5-note">{L('Coupé pour les clients : tu es seul à voir cet écran (administrateur).')}</p>}
    {error && <p className="one-r-error" role="alert">{error}</p>}

    {data.items.map(c => <article key={c.id} className="cc-card">
      <div className="c5-row"><span><b>{L(c.label)}</b><small>{L('Demandé le')} {day(c.createdAt)} · {L(c.statusLabel)}</small></span></div>
      <p className="c5-note">{c.summary.filter(([k]) => k !== 'RCCM').map(([k, v]) => `${L(k)} : ${shown(v)}`).join(' · ')}</p>
      <QuoteLines lines={c.quote.lines} fmt={priceFmt} />
      {c.registryFeeReference && <p className="c5-note">{L('Ordre de recette')} : {c.registryFeeReference}</p>}
      {c.actsDocumentIds.length > 0 && <p className="c5-note">{L('Tes actes en projet (PDF et Word)')} : {data.documents.filter(d => c.actsDocumentIds.includes(d.id) && d.name.endsWith('.pdf')).map(d => d.name.replace(/\.pdf$/, '')).join(' · ') || L('dans tes documents, rubrique Modifications')}</p>}
      <p className="cc-next">{L(c.next)}</p>
      {(owner || (mandatary && c.requesterRole === 'MANDATARY' && c.mandateChecked)) && <div className="c5-actions">
        {c.requesterRole === 'MANDATARY' && <span className="c5-note">{L('Demande sur mandat de')} {c.mandatorName} · {L(c.mandateChecked ? 'mandat vérifié' : 'mandat en cours de vérification')}</span>}
        {c.payable && <button className="c5-btn small" disabled={busy} onClick={() => void payNow(c)}>{L('Payer')} {priceFmt(c.quote.sankofaTotal)}</button>}
        {c.paymentStatus === 'PENDING' && <><span className="c5-note">{L('Paiement en attente de confirmation.')}</span><button className="c5-btn secondary small" disabled={busy} onClick={() => void payNow(c)}>{L('Reprendre mon paiement')}</button></>}
        {c.status === 'QUOTED' && c.paid && !c.actsDocumentIds.length && <button className="c5-btn small" disabled={busy} onClick={() => void act(c, 'acts')}>{L('Préparer mes actes')}</button>}
        {['QUOTED', 'ACTS_DRAFTED'].includes(c.status) && <>
          <select aria-label={L('Décision signée')} value={pick[c.id] ?? ''} onChange={e => setPick(p => ({ ...p, [c.id]: e.target.value }))}><option value="">{L('Choisis la décision signée dans tes documents')}</option>{data.documents.filter(d => !c.actsDocumentIds.includes(d.id)).map(d => <option key={d.id} value={d.id}>{d.name} · {day(d.createdAt)}</option>)}</select>
          <button className="c5-btn secondary small" disabled={busy || !pick[c.id]} onClick={() => void act(c, 'decision', { documentId: pick[c.id] })}>{L('Joindre la décision signée')}</button>
        </>}
        {['SUBMITTED', 'QUOTED', 'ACTS_DRAFTED'].includes(c.status) && !c.paid && <button className="c5-btn secondary small" disabled={busy} onClick={() => { if (confirm(L('Annuler cette demande ?'))) void act(c, 'cancel'); }}>{L('Annuler')}</button>}
      </div>}
    </article>)}

    {canRequest && step === -1 && stage === 'CLOSED' && <p className="cc-next">{L('Ton entreprise est fermée : plus aucune modification n’est possible.')}</p>}
    {canRequest && step === -1 && stage !== 'CLOSED' && (data.registered === false
      ? <p className="cc-next">{L(ohada ? 'Pour modifier ton entreprise, elle doit d’abord être immatriculée dans Sankofa : mets ton extrait RCCM dans tes documents pour qu’il soit contrôlé.' : 'Pour modifier ton entreprise, elle doit d’abord être immatriculée dans Sankofa : mets ton certificat d’immatriculation dans tes documents pour qu’il soit contrôlé.')}</p>
      : <div className="c5-actions"><button className="c5-btn" onClick={() => { if (stage === 'DISSOLVED' && facts) { setType('CLOTURE'); setA({ dissolution: facts, rccm: facts.rccm }); } setStep(0); }}>{L(stage === 'DISSOLVED' ? 'Je termine la fermeture' : 'Je modifie mon entreprise')} →</button></div>)}

    {canRequest && step === 0 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 1 / {total}</p>
      <div className="cc-choices">{CHANGE_TYPES.map(t => { const ready = openTypesFor(business.country).includes(t); const allowed = stageAllows(stage, t).ok; return <button key={t} type="button" className={`cc-choice${type === t ? ' on' : ''}`} disabled={!ready || !allowed} aria-pressed={type === t} onClick={() => { if (t !== type) { setType(t); setA(t === 'NOM' ? { currentName: business.name } : t === 'ACTIVITE' ? { currentActivity: business.activity ?? '' } : t === 'CLOTURE' && facts ? { dissolution: facts, rccm: facts.rccm } : {}); } }}>{L(CHANGE_LABEL[t])}{!ready ? <small>{L('Bientôt')}</small> : !allowed && t === 'CLOTURE' ? <small>{L('Après la fermeture')}</small> : isComplexChange(t) ? <small>{L('Sur devis')}</small> : null}</button>; })}</div>
      {type === 'SIEGE' && <>
        <p>{L('Le nouveau siège reste-t-il dans le pays ?')} ({changeCountryName(business.country)})</p>
        <div className="cc-choices">{choice('sameCountry', true, 'Oui')}{choice('sameCountry', false, 'Non')}</div>
        {a['sameCountry'] !== undefined && !diag.ok && <p className="one-r-error" role="alert">{L(diag.reason)}</p>}
      </>}
      {mandatary && <div className="cc-sub">
        <p><b>{L('Tu agis pour le dirigeant')}</b></p>
        <select aria-label={L('Procuration ou mandat officiel')} value={mandate.documentId} onChange={e => setMandate(m => ({ ...m, documentId: e.target.value }))}><option value="">{L('Choisis la procuration ou le mandat dans tes documents')}</option>{data.documents.map(d => <option key={d.id} value={d.id}>{d.name} · {day(d.createdAt)}</option>)}</select>
        <label className="cc-field">{L('Nom du dirigeant qui t’a donné mandat')}<input value={mandate.mandatorName} onChange={e => setMandate(m => ({ ...m, mandatorName: e.target.value }))} /></label>
        <label className="cc-consent"><input type="checkbox" checked={mandate.confirmed} onChange={e => setMandate(m => ({ ...m, confirmed: e.target.checked }))} /> {L('J’agis sur procuration ou mandat officiel du dirigeant. L’équipe le vérifie avant le devis.')}</label>
      </div>}
      {type === 'CESSION' && <>
        <p>{L('À qui les parts sont-elles vendues ?')}</p>
        <div className="cc-choices">{(Object.keys(BUYER_KIND) as BuyerKind[]).map(k => choice('buyerKind', k, BUYER_KIND[k]))}</div>
      </>}
      {type === 'CAPITAL' && <>
        <p>{L('Qu’est-ce qui est apporté ?')}</p>
        <div className="cc-choices">{(Object.keys(CAPITAL_MODES) as CapitalMode[]).map(k => <button key={k} type="button" className={`cc-choice${a['mode'] === k ? ' on' : ''}`} aria-pressed={a['mode'] === k} onClick={() => setA(x => ({ ...x, mode: k, subscribers: k === 'RESERVES' ? [] : (Array.isArray(x['subscribers']) && (x['subscribers'] as unknown[]).length ? x['subscribers'] : [{ name: '', parts: '', isAssociate: true, contribution: '' }]) }))}>{L(CAPITAL_MODES[k])}</button>)}</div>
      </>}
      {type === 'REDUCTION' && <>
        <p>{L('Pourquoi réduis-tu le capital ?')}</p>
        <div className="cc-choices">{(Object.keys(REDUCTION_CAUSES) as ReductionCause[]).map(k => choice('cause', k, REDUCTION_CAUSES[k]))}</div>
        {a['cause'] === 'REFUND' && <p className="cc-next" role="note">{L('Argent rendu aux associés : un avis paraît dans un journal d’annonces légales, puis les créanciers ont 30 jours pour s’opposer. Rien n’est remboursé avant.')}</p>}
      </>}
      {type === 'CLOTURE' && facts && <p className="cc-next" role="note">{L('Fermeture décidée le')} {shown(facts.date)} · {facts.transfer ? `${L('patrimoine transmis à')} ${facts.ownerName}` : `${L('liquidateur')} : ${facts.liquidatorName}`}</p>}
      {stage === 'DISSOLVED' && type !== 'CLOTURE' && <p className="one-r-error" role="alert">{L('Ton entreprise est en fermeture : il reste seulement à terminer la fermeture.')}</p>}
      {type === 'DISSOLUTION' && <>
        <p>{L('Pourquoi fermes-tu l’entreprise ?')}</p>
        <div className="cc-choices">{(Object.keys(DISSOLUTION_REASONS) as DissolutionReason[]).map(k => choice('reason', k, DISSOLUTION_REASONS[k]))}</div>
        <p>{L('L’entreprise peut-elle encore payer ses dettes ?')}</p>
        <div className="cc-choices">{choice('canPayDebts', true, 'Oui')}{choice('canPayDebts', false, 'Non')}</div>
        {a['canPayDebts'] === false && <p className="one-r-error" role="alert">{L('Fermeture simple impossible : il faut une procédure collective devant le tribunal de commerce. Parle à un juriste Legalis Africa.')}</p>}
        {business.legalForm === 'SARLU' && <>
          <p>{L('Qui est l’associé unique ?')}</p>
          <div className="cc-choices">{(Object.keys(SOLE_OWNER_KIND) as SoleOwnerKind[]).map(k => choice('soleOwner', k, SOLE_OWNER_KIND[k]))}</div>
          {a['soleOwner'] === 'COMPANY' && <p className="cc-next" role="note">{L('Associé unique société : pas de liquidateur. Tout passe à cette société après 30 jours laissés aux créanciers pour s’opposer.')}</p>}
        </>}
        {Boolean(a['reason']) && !transfer && <p className="cc-next" role="note">{L('Un liquidateur paie les dettes et vend ce qui reste. La fin des opérations doit se faire dans les 3 ans au plus.')}</p>}
      </>}
      {type === 'ACTIVITE' && <>
        <p>{L('Que veux-tu faire ?')}</p>
        <div className="cc-choices">{(Object.keys(ACTIVITY_MODES) as ActivityMode[]).map(k => choice('mode', k, ACTIVITY_MODES[k]))}</div>
      </>}
      {type === 'GERANT' && <>
        <p>{L('Que veux-tu faire ?')}</p>
        <div className="cc-choices">{(Object.keys(MANAGER_MODES) as ManagerMode[]).map(k => choice('mode', k, MANAGER_MODES[k]))}</div>
      </>}
      {open && <p className="one-r-error" role="alert">{L('Une demande de ce type est déjà en cours.')}</p>}
      <div className="c5-actions"><button className="c5-btn secondary" onClick={() => setStep(-1)}>{L('Retour')}</button><button className="c5-btn" disabled={!diag.ok || Boolean(open) || !mandateReady || (type === 'CESSION' ? !a['buyerKind'] : type === 'REDUCTION' ? !a['cause'] : type === 'DISSOLUTION' ? !a['reason'] || a['canPayDebts'] !== true || (business.legalForm === 'SARLU' && !a['soleOwner']) : type === 'CLOTURE' ? !facts : type !== 'SIEGE' && type !== 'NOM' && !a['mode'])} onClick={() => setStep(1)}>{L('Continuer')} →</button></div>
    </div>}

    {canRequest && step === 1 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 2 / {total}</p>
      {field('rccm', registrationLabel(business.country), { placeholder: ohada ? 'CI-ABJ-2024-B-12345' : '', autoComplete: 'off' })}
      {type === 'SIEGE' && field('currentAddress', 'Adresse actuelle du siège')}
      {transfer && field('ownerName', 'Nom de la société associée unique (comme sur son extrait RCCM)', { autoComplete: 'off' })}
      {type === 'DISSOLUTION' && capError(1, transfer ? ['rccm', 'ownerName'] : ['rccm'])}
      {type === 'CLOTURE' && capError(1, ['rccm'])}
      {type === 'ACTIVITE' && <>
        {field('currentActivity', 'Activité actuelle (comme dans tes statuts)', { autoComplete: 'off' })}
        {capError(1, ['rccm', 'currentActivity'])}
      </>}
      {type === 'NOM' && <>
        {field('currentName', ohada ? 'Nom actuel (comme sur ton extrait RCCM)' : 'Nom actuel (comme sur ton certificat d’immatriculation)', { autoComplete: 'off' })}
        {capError(1, ['rccm', 'currentName'])}
      </>}
      {type === 'CESSION' && <>
        {field('totalParts', 'Nombre total de parts de l’entreprise', { inputMode: 'numeric', autoComplete: 'off' })}
        {field('nominal', 'Valeur d’une part (FCFA)', { inputMode: 'numeric', autoComplete: 'off' })}
        <p>{L('Tes statuts ont-ils des règles pour vendre des parts ?')}</p>
        <div className="cc-choices">{(Object.keys(CLAUSE_LABEL) as ClauseAnswer[]).map(k => choice('statutesClause', k, CLAUSE_LABEL[k]))}</div>
        {capError(1, ['rccm', 'totalParts', 'nominal', 'statutesClause'])}
      </>}
      {(type === 'CAPITAL' || type === 'REDUCTION') && <>
        {field('currentCapital', 'Capital actuel (FCFA, comme dans tes statuts)', { inputMode: 'numeric', autoComplete: 'off' })}
        {field('currentParts', 'Nombre de parts actuel', { inputMode: 'numeric', autoComplete: 'off' })}
        {nominal > 0 && Number.isInteger(nominal) && <p className="c5-note">{L('Une part vaut')} {fcfa(nominal)}</p>}
        {capError(1, ['rccm', 'currentCapital', 'currentParts'])}
      </>}
      {type === 'GERANT' && a['mode'] === 'REPLACE' && <>
        {field('outgoingName', 'Prénom et nom du gérant qui part')}
        <p>{L('Pourquoi part-il ?')}</p>
        <div className="cc-choices">{(Object.keys(DEPARTURE_LABEL) as Departure[]).map(k => choice('departure', k, DEPARTURE_LABEL[k]))}</div>
        {a['departure'] === 'REVOCATION' && <p className="cc-next" role="note">{L(ohada ? REVOCATION_WARNING : 'Révocation : parle d’abord à un expert. La loi de ton pays fixe la procédure à suivre (préavis, droit d’être entendu).')}</p>}
      </>}
      {nav(1, type === 'CLOTURE' ? filled(['rccm']) && capReady(1) : type === 'DISSOLUTION' ? filled(transfer ? ['rccm', 'ownerName'] : ['rccm']) && capReady(1) : type === 'REDUCTION' ? filled(['rccm', 'currentCapital', 'currentParts']) && capReady(1) : type === 'ACTIVITE' ? filled(['rccm', 'currentActivity']) && capReady(1) : type === 'NOM' ? filled(['rccm', 'currentName']) && capReady(1) : type === 'CESSION' ? filled(['rccm', 'totalParts', 'nominal', 'statutesClause']) && capReady(1) : type === 'CAPITAL' ? filled(['rccm', 'currentCapital', 'currentParts']) && capReady(1) : filled(type === 'SIEGE' ? ['rccm', 'currentAddress'] : a['mode'] === 'REPLACE' ? ['rccm', 'outgoingName', 'departure'] : ['rccm']))}
    </div>}

    {canRequest && type === 'SIEGE' && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      {field('newAddress', 'Nouvelle adresse (quartier, rue, lot)')}
      {field('newCity', 'Nouvelle ville')}
      {field('effectiveDate', 'Date d’effet', { type: 'date' })}
      <p>{L('Comment occupes-tu le nouveau local ?')}</p>
      <div className="cc-choices">{(Object.keys(PREMISES_LABEL) as (keyof typeof PREMISES_LABEL)[]).map(k => choice('premises', k, PREMISES_LABEL[k]))}</div>
      {lastError(['newAddress', 'newCity', 'effectiveDate', 'premises'])}
      {nav(2, !('error' in check))}
    </div>}

    {canRequest && type === 'ACTIVITE' && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      <label className="cc-field">{L(a['mode'] === 'ADD' ? 'Activité ajoutée (une ou deux phrases)' : 'Nouvelle activité (une ou deux phrases)')}<textarea rows={3} maxLength={600} value={String(a['newActivity'] ?? '')} onChange={e => set('newActivity', e.target.value)} /></label>
      <p>{L('Cette activité demande-t-elle une autorisation ou un agrément ?')}</p>
      <p className="c5-note">{L(REGULATED_HINT)}</p>
      <div className="cc-choices">{(Object.keys(REGULATED_LABEL) as Regulated[]).map(k => choice('regulated', k, REGULATED_LABEL[k]))}</div>
      {Boolean(a['regulated']) && a['regulated'] !== 'NO' && <p className="cc-next" role="note">{L('Une activité réglementée ne peut commencer qu’avec son autorisation. L’équipe vérifie avant le dépôt.')}</p>}
      {field('effectiveDate', 'Date d’effet', { type: 'date' })}
      {capError(2, ['newActivity', 'regulated', 'effectiveDate'])}
      {nav(2, !('error' in check))}
    </div>}

    {canRequest && type === 'NOM' && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      {field('newName', 'Nouveau nom de l’entreprise', { autoComplete: 'off' })}
      {field('acronym', 'Sigle (facultatif)', { autoComplete: 'off' })}
      <p>{L('As-tu vérifié qu’aucune autre société n’a déjà ce nom ?')}</p>
      <div className="cc-choices">{(Object.keys(NAME_CHECK) as NameCheck[]).map(k => choice('nameChecked', k, NAME_CHECK[k]))}</div>
      {a['nameChecked'] === 'NO' && <p className="cc-next" role="note">{L(ohada ? 'L’équipe vérifie au RCCM que le nom est libre avant le dépôt : deux sociétés ne peuvent pas avoir le même nom.' : 'L’équipe vérifie auprès du registre des sociétés de ton pays que le nom est libre avant le dépôt.')}</p>}
      {field('effectiveDate', 'Date d’effet', { type: 'date' })}
      {capError(2, ['newName', 'nameChecked', 'effectiveDate'])}
      {nav(2, !('error' in check))}
    </div>}

    {canRequest && type === 'CESSION' && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      {field('sellerName', 'Vendeur : prénom et nom (ou nom de la société)', { autoComplete: 'off' })}
      {field('sellerParts', 'Parts du vendeur aujourd’hui', { inputMode: 'numeric', autoComplete: 'off' })}
      {field('buyerName', 'Acheteur : prénom et nom (ou nom de la société)', { autoComplete: 'off' })}
      {a['buyerKind'] === 'ASSOCIATE' && field('buyerParts', 'Parts de l’acheteur aujourd’hui', { inputMode: 'numeric', autoComplete: 'off' })}
      {capError(2, a['buyerKind'] === 'ASSOCIATE' ? ['sellerName', 'sellerParts', 'buyerName', 'buyerParts'] : ['sellerName', 'sellerParts', 'buyerName'])}
      {nav(2, filled(a['buyerKind'] === 'ASSOCIATE' ? ['sellerName', 'sellerParts', 'buyerName', 'buyerParts'] : ['sellerName', 'sellerParts', 'buyerName']) && capReady(2))}
    </div>}

    {canRequest && type === 'CESSION' && step === 3 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 4 / {total}</p>
      {field('partsSold', 'Nombre de parts vendues', { inputMode: 'numeric', autoComplete: 'off' })}
      {field('price', 'Prix de vente (FCFA)', { inputMode: 'numeric', autoComplete: 'off' })}
      <div className="cc-choices">{(Object.keys(PAYMENT_TERMS) as PaymentTerms[]).map(k => choice('paymentTerms', k, PAYMENT_TERMS[k]))}</div>
      {field('effectiveDate', 'Date de la vente', { type: 'date' })}
      {cessionNeedsApproval({ buyerKind: a['buyerKind'] as BuyerKind }, business.legalForm) && <p className="cc-next" role="note">{L('Acheteur extérieur : les autres associés doivent être d’accord (trois quarts des parts, sans compter celles du vendeur), sauf autres règles dans tes statuts.')}</p>}
      {capError(3, ['partsSold', 'price', 'paymentTerms', 'effectiveDate'])}
      {nav(3, capReady(3))}
    </div>}

    {canRequest && type === 'REDUCTION' && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      <p>{L('Comment le capital baisse-t-il ?')}</p>
      <div className="cc-choices">{(Object.keys(REDUCTION_METHODS) as ReductionMethod[]).map(k => choice('method', k, REDUCTION_METHODS[k]))}</div>
      {field('amount', 'Montant de la réduction (FCFA)', { inputMode: 'numeric', autoComplete: 'off' })}
      {num('amount') > 0 && num('amount') < num('currentCapital') && <p className="c5-note">{L('Nouveau capital')} : {fcfa(num('currentCapital') - num('amount'))}{a['method'] === 'PARTS' && nominal > 0 && Number.isInteger(num('amount') / nominal) ? ` · ${num('amount') / nominal} ${L('parts annulées')}` : a['method'] === 'NOMINAL' && num('currentParts') > 0 && Number.isInteger(num('amount') / num('currentParts')) ? ` · ${L('une part vaut')} ${fcfa(nominal - num('amount') / num('currentParts'))}` : ''}</p>}
      {num('amount') > 0 && num('currentCapital') - num('amount') < OHADA_SARL_MIN_CAPITAL && <p className="cc-next" role="note">{L('Le capital passe sous 1 000 000 FCFA : l’équipe vérifie le minimum qui s’applique en Côte d’Ivoire avant le devis.')}</p>}
      {field('effectiveDate', 'Date de la décision des associés', { type: 'date' })}
      {capError(2, ['method', 'amount', 'effectiveDate'])}
      {nav(2, filled(['method', 'amount', 'effectiveDate']) && capReady(2))}
    </div>}

    {canRequest && type === 'REDUCTION' && step === 3 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 4 / {total}</p>
      {a['cause'] === 'LOSSES' && <>
        {field('lossesAmount', 'Pertes inscrites dans les derniers comptes approuvés (FCFA)', { inputMode: 'numeric', autoComplete: 'off' })}
        {field('accountsDate', 'Date d’approbation de ces comptes', { type: 'date' })}
      </>}
      <p>{L('L’entreprise a-t-elle un commissaire aux comptes ?')}</p>
      <div className="cc-choices">{choice('hasAuditor', true, 'Oui')}{choice('hasAuditor', false, 'Non')}</div>
      {a['hasAuditor'] === true && <p className="cc-next" role="note">{L('Le projet doit lui être envoyé 30 jours avant la décision.')}</p>}
      {capError(3, a['cause'] === 'LOSSES' ? ['lossesAmount', 'accountsDate', 'hasAuditor'] : ['hasAuditor'])}
      {nav(3, capReady(3))}
    </div>}

    {canRequest && type === 'DISSOLUTION' && !transfer && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      <p><b>{L('Le liquidateur')}</b> <small>{L('Souvent le gérant ou un associé ; ce peut être une autre personne ou une société.')}</small></p>
      {field('liquidatorName', 'Prénom et nom (ou nom de la société)', { autoComplete: 'off' })}
      {field('liquidatorAddress', 'Adresse du liquidateur (ville, quartier)')}
      <p>{L('Est-il associé ?')}</p>
      <div className="cc-choices">{choice('liquidatorIsAssociate', true, 'Oui')}{choice('liquidatorIsAssociate', false, 'Non')}</div>
      <p>{L('Est-il payé pour ce travail ?')}</p>
      <div className="cc-choices">{choice('liquidatorPaid', false, 'Non')}{choice('liquidatorPaid', true, 'Oui')}</div>
      {a['liquidatorPaid'] === true && field('liquidatorFee', 'Montant (FCFA)', { inputMode: 'numeric', autoComplete: 'off' })}
      {capError(2, ['liquidatorName', 'liquidatorAddress', 'liquidatorIsAssociate', 'liquidatorPaid'])}
      {nav(2, filled(['liquidatorName', 'liquidatorAddress', 'liquidatorIsAssociate', 'liquidatorPaid']) && capReady(2))}
    </div>}

    {canRequest && type === 'DISSOLUTION' && step === dissolutionLastStep(a['soleOwner']) && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} {step + 1} / {total}</p>
      {!transfer && field('correspondence', 'Adresse pour le courrier pendant la fermeture (souvent le siège)')}
      <p>{L('L’entreprise a-t-elle un commissaire aux comptes ?')}</p>
      <div className="cc-choices">{choice('hasAuditor', true, 'Oui')}{choice('hasAuditor', false, 'Non')}</div>
      {field('effectiveDate', business.legalForm === 'SARLU' ? 'Date de la décision de l’associé unique' : 'Date de la décision des associés', { type: 'date' })}
      {capError(step, transfer ? ['hasAuditor', 'effectiveDate'] : ['correspondence', 'hasAuditor', 'effectiveDate'])}
      {nav(step, !('error' in check))}
    </div>}

    {canRequest && type === 'CLOTURE' && facts?.transfer && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      <p>{L('Pendant les 30 jours laissés aux créanciers :')}</p>
      <div className="cc-choices">{(Object.keys(OPPOSITIONS) as Oppositions[]).map(k => choice('oppositions', k, OPPOSITIONS[k]))}</div>
      {field('closingDate', 'Date où tout est passé à la société associée', { type: 'date' })}
      {capError(2, ['oppositions', 'closingDate'])}
      {nav(2, !('error' in check))}
    </div>}

    {canRequest && type === 'CLOTURE' && facts && !facts.transfer && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      <p>{L('Tout est vendu et payé. Que reste-t-il ?')}</p>
      <div className="cc-choices">{(Object.keys(CLOSING_OUTCOMES) as ClosingOutcome[]).map(k => choice('outcome', k, CLOSING_OUTCOMES[k]))}</div>
      {a['outcome'] === 'DEBTS' && <p className="one-r-error" role="alert">{L(DEBTS_REASON)}</p>}
      {a['outcome'] === 'BALANCE' && <>
        {field('balance', 'Argent à partager (FCFA)', { inputMode: 'numeric', autoComplete: 'off' })}
        <p className="c5-note">{L('On rend d’abord à chacun la valeur de ses parts, puis le reste se partage selon les parts.')}</p>
      </>}
      {a['outcome'] !== 'DEBTS' && capError(2, a['outcome'] === 'BALANCE' ? ['outcome', 'balance'] : ['outcome'])}
      {nav(2, Boolean(a['outcome']) && a['outcome'] !== 'DEBTS' && capReady(2))}
    </div>}

    {canRequest && type === 'CLOTURE' && facts && !facts.transfer && step === 3 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 4 / {total}</p>
      {field('accountsDate', 'Date des comptes de fin', { type: 'date' })}
      {field('closingDate', business.legalForm === 'SARLU' ? 'Date de la décision de l’associé unique' : 'Date de la décision des associés', { type: 'date' })}
      {capError(3, ['accountsDate', 'closingDate'])}
      {nav(3, !('error' in check))}
    </div>}

    {canRequest && type === 'CAPITAL' && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      {field('amount', 'Montant de l’augmentation (FCFA)', { inputMode: 'numeric', autoComplete: 'off' })}
      {num('amount') > 0 && <p className="c5-note">{L('Nouveau capital')} : {fcfa(num('currentCapital') + num('amount'))}{a['mode'] !== 'RESERVES' && nominal > 0 && Number.isInteger(num('amount') / nominal) ? ` · ${num('amount') / nominal} ${L('parts nouvelles')}` : ''}</p>}
      {field('effectiveDate', 'Date de la décision des associés', { type: 'date' })}
      {capError(2, ['amount', 'effectiveDate'])}
      {nav(2, filled(['amount', 'effectiveDate']) && capReady(2))}
    </div>}

    {canRequest && type === 'CAPITAL' && step === 3 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 4 / {total}</p>
      {a['mode'] === 'RESERVES' ? <>
        <p>{L('D’où vient l’argent ?')}</p>
        <div className="cc-choices">{(Object.keys(RESERVE_SOURCES) as ReserveSource[]).map(k => choice('reserveSource', k, RESERVE_SOURCES[k]))}</div>
      </> : <>
        <p><b>{L('Qui apporte ?')}</b> <small>{L('Parts à répartir')} : {subs.reduce((t, x) => t + (Number(x['parts']) || 0), 0)} / {nominal > 0 ? num('amount') / nominal : '—'}</small></p>
        {subs.map((x, i) => <fieldset key={i} className="cc-sub">
          <legend>{L('Personne')} {i + 1}</legend>
          <label className="cc-field">{L('Prénom et nom (ou nom de la société)')}<input value={String(x['name'] ?? '')} onChange={e => setSub(i, 'name', e.target.value)} autoComplete="off" /></label>
          <label className="cc-field">{L('Nombre de parts')}<input inputMode="numeric" value={String(x['parts'] ?? '')} onChange={e => setSub(i, 'parts', e.target.value.replace(/\D/g, ''))} /></label>
          {a['mode'] === 'IN_KIND' && <label className="cc-field">{L('Bien apporté')}<input value={String(x['contribution'] ?? '')} onChange={e => setSub(i, 'contribution', e.target.value)} placeholder={L('Ex. : un véhicule Toyota, 2019')} /></label>}
          <div className="cc-choices">{[true, false].map(v => <button key={String(v)} type="button" className={`cc-choice${x['isAssociate'] === v ? ' on' : ''}`} aria-pressed={x['isAssociate'] === v} onClick={() => setSub(i, 'isAssociate', v)}>{L(v ? 'Déjà associé' : 'Nouvel associé')}</button>)}</div>
          {subs.length > 1 && <button type="button" className="c5-btn secondary small" onClick={() => set('subscribers', subs.filter((_, j) => j !== i))}>{L('Retirer')}</button>}
        </fieldset>)}
        {subs.length < MAX_SUBSCRIBERS && <button type="button" className="c5-btn secondary small" onClick={() => set('subscribers', [...subs, { name: '', parts: '', isAssociate: false, contribution: '' }])}>+ {L('Ajouter une personne')}</button>}
        {a['mode'] === 'CASH' && <>
          {field('paidPercent', 'Part versée tout de suite (%, 50 au moins)', { inputMode: 'numeric', placeholder: '100' })}
          {field('depositary', 'Où l’argent est déposé (banque, microfinance ou notaire)')}
        </>}
        {a['mode'] === 'IN_KIND' && num('amount') > IN_KIND_AUDITOR_THRESHOLD && field('commissaire', 'Nom du commissaire aux apports (obligatoire au-delà de 5 000 000 FCFA)')}
      </>}
      {(a['mode'] === 'RESERVES' || subs.every(x => String(x['name'] ?? '').trim() && String(x['parts'] ?? '').trim())) && capError(3, a['mode'] === 'RESERVES' ? ['reserveSource'] : a['mode'] === 'CASH' ? ['paidPercent', 'depositary'] : [])}
      {nav(3, capReady(3))}
    </div>}

    {canRequest && type === 'GERANT' && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      <p><b>{L('Le nouveau gérant')}</b></p>
      {field('firstName', 'Prénom', { autoComplete: 'off' })}
      {field('lastName', 'Nom', { autoComplete: 'off' })}
      {field('birthDate', 'Date de naissance', { type: 'date' })}
      {field('birthPlace', 'Lieu de naissance')}
      <label className="cc-field">{L('Nationalité')}<CountrySearchSelect kind="residence" label={L('Nationalité')} value={String(a['nationality'] ?? '')} onChange={c => set('nationality', c)} /></label>
      {nav(2, filled(['firstName', 'lastName', 'birthDate', 'birthPlace', 'nationality']))}
    </div>}

    {canRequest && type === 'GERANT' && step === 3 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 4 / {total}</p>
      {field('address', 'Adresse du nouveau gérant (ville, quartier)')}
      <p>{L('Sa pièce d’identité')}</p>
      <div className="cc-choices">{(Object.keys(ID_TYPES) as IdType[]).map(k => choice('idType', k, ID_TYPES[k]))}</div>
      {field('idNumber', 'Numéro de la pièce', { autoComplete: 'off' })}
      <p>{L('Est-il déjà associé ?')}</p>
      <div className="cc-choices">{choice('isAssociate', true, 'Oui')}{choice('isAssociate', false, 'Non')}</div>
      <p>{L('Le gérant est-il nommé dans les statuts ?')}</p>
      <div className="cc-choices">{(Object.keys(STATUTES_LABEL) as InStatutes[]).map(k => choice('inStatutes', k, STATUTES_LABEL[k]))}</div>
      {field('effectiveDate', 'Date d’effet', { type: 'date' })}
      {lastError(['address', 'idType', 'idNumber', 'isAssociate', 'inStatutes', 'effectiveDate'])}
      {nav(3, !('error' in check))}
    </div>}

    {canRequest && step === total - 1 && 'value' in check && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} {total} / {total}</p>
      <div className="c5-row"><span>{L('Entreprise')}<small>{business.name}</small></span></div>
      {summaryLines(type, check.value, true).map(([k, v]) => <div key={k} className="c5-row"><span>{L(k)}<small>{shown(v)}</small></span></div>)}
      <QuoteLines lines={quote({ sankofaFee: requestFee(type), registryFee: null, country: business.country, estimate: isComplexChange(type) }).lines} fmt={priceFmt} />
      <p className="c5-note">{L('Pièces pour le dépôt')} : {documentsFor(type, check.value, business.legalForm, business.country).map(d => L(d)).join(' · ')}</p>
      <label className="cc-consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> {L(mandatary ? 'J’agis sur mandat du dirigeant et je confie à Sankofa la préparation et le suivi de cette modification.' : 'Je suis le gérant et je confie à Sankofa la préparation et le suivi de cette modification.')}</label>
      <div className="c5-actions"><button className="c5-btn secondary" onClick={() => setStep(total - 2)}>{L('Retour')}</button><button className="c5-btn" disabled={busy || !consent} onClick={() => void send()}>{L('Envoyer ma demande')}</button></div>
    </div>}

    {data.events.length > 0 && <details className="c5-advanced"><summary>{L('Historique de l’entreprise')}</summary>
      {data.events.map(e => <div key={e.id} className="c5-row"><span>{L(FIELD_LABEL[e.field] ?? e.field)}<small>{e.before ?? '—'} → {e.after} · {L('effet le')} {day(e.effectiveDate)}</small></span></div>)}
    </details>}
  </section>;
}
