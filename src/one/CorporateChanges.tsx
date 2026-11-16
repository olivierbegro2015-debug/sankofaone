// Lot C1 : « Modifier mon entreprise » — diagnostic, questions courtes, relecture du devis, puis suivi jusqu'à la fiche mise à jour.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { PenLine } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { startChangePayment } from './payments.functions';
import { CHANGE_LABEL, CHANGE_TYPES, DEPARTURE_LABEL, FIELD_LABEL, ID_TYPES, MANAGER_MODES, OPEN_TYPES, PREMISES_LABEL, REVOCATION_WARNING, STATUTES_LABEL, answersFor, diagnose, documentsFor, quote, summaryLines, type ChangeType, type Departure, type IdType, type InStatutes, type ManagerMode, type QuoteLine } from './corporateChange';
import { CountrySearchSelect } from './CountrySearchSelect';
import './corporate.css';

type Change = { id: string; type: ChangeType; label: string; status: string; statusLabel: string; revision: number; summary: [string, string][]; documentsNeeded: string[]; createdAt: string; quote: { lines: QuoteLine[]; sankofaTotal: number; registryPending: boolean }; registryFeeReference: string | null; paymentStatus: string | null; paid: boolean; payable: boolean; decisionDocumentId: string | null; filingReference: string | null; appliedAt: string | null; closedReason: string | null; next: string };
type Event = { id: string; field: string; before: string | null; after: string; effectiveDate: string; createdAt: string };
type Doc = { id: string; name: string; createdAt: string };
type Data = { enabled: boolean; fee: number; items: Change[]; events: Event[]; documents: Doc[] };

const money = (n: number | null) => n === null ? L('Connus avec l’ordre de recette du tribunal') : `${n.toLocaleString('fr-FR')} FCFA`;
const day = (d: string) => new Date(d).toLocaleDateString(appLocale());
/** Valeur d'un résumé : date lisible, sinon libellé traduit si c'est un libellé fixe. */
export const shown = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00Z`).toLocaleDateString(appLocale()) : L(v);

export function QuoteLines({ lines }: { lines: QuoteLine[] }) {
  return <div className="cc-quote">{lines.map(l => <div key={l.label} className="c5-row"><span>{L(l.label)}<small>{l.payTo === 'TRIBUNAL' ? L('À régler au tribunal de commerce') : L('À régler à Sankofa (JoonaPay)')}</small></span><b>{money(l.amount)}</b></div>)}</div>;
}

export function CorporateChanges({ business, isAdmin }: { business: { id: string; name: string; country: string; legalForm: string; role?: string }; isAdmin: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(-1);
  const [type, setType] = useState<ChangeType>('SIEGE');
  const [a, setA] = useState<Record<string, unknown>>({});
  const [consent, setConsent] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [pick, setPick] = useState<Record<string, string>>({});
  const pay = useServerFn(startChangePayment);
  const owner = business.role === 'OWNER';
  const load = useCallback(() => request<Data>(`/v2/businesses/${business.id}/changes`, { fresh: true }).then(r => { setData(r); setError(''); }).catch(e => setError((e as Error).message)), [business.id]);
  useEffect(() => { void load(); }, [load]);
  const today = new Date().toISOString().slice(0, 10);
  const diag = useMemo(() => diagnose(type, business, { sameCountry: a['sameCountry'] }), [type, business, a]);
  const check = answersFor(type, a, today);
  const total = type === 'GERANT' ? 5 : 4;
  if (!data) return error ? <section className="c5-panel"><p className="one-r-error" role="alert">{error}</p></section> : null;
  if (!data.enabled && !isAdmin) return null;
  const set = (k: string, v: unknown) => setA(x => ({ ...x, [k]: v }));
  const open = data.items.find(i => i.type === type && !['APPLIED', 'CANCELLED', 'REJECTED'].includes(i.status));
  const send = async () => {
    setBusy(true); setError('');
    try { await request(`/v2/businesses/${business.id}/changes`, { method: 'POST', body: JSON.stringify({ type, answers: a, consent, clientRequestId: requestId }) }); setStep(-1); setA({}); setConsent(false); setRequestId(crypto.randomUUID()); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const act = async (c: Change, path: string, body: Record<string, unknown> = {}) => {
    setBusy(true); setError('');
    try { await request(`/v2/businesses/${business.id}/changes/${c.id}/${path}`, { method: 'POST', body: JSON.stringify({ ...body, revision: c.revision }) }); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const payNow = async (c: Change) => {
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
      <QuoteLines lines={c.quote.lines} />
      {c.registryFeeReference && <p className="c5-note">{L('Ordre de recette')} : {c.registryFeeReference}</p>}
      <p className="cc-next">{L(c.next)}</p>
      {owner && <div className="c5-actions">
        {c.payable && <button className="c5-btn small" disabled={busy} onClick={() => void payNow(c)}>{L('Payer')} {c.quote.sankofaTotal.toLocaleString('fr-FR')} FCFA</button>}
        {c.paymentStatus === 'PENDING' && <span className="c5-note">{L('Paiement en attente de confirmation.')}</span>}
        {['QUOTED', 'ACTS_DRAFTED'].includes(c.status) && <>
          <select aria-label={L('Décision signée')} value={pick[c.id] ?? ''} onChange={e => setPick(p => ({ ...p, [c.id]: e.target.value }))}><option value="">{L('Choisis la décision signée dans tes documents')}</option>{data.documents.map(d => <option key={d.id} value={d.id}>{d.name} · {day(d.createdAt)}</option>)}</select>
          <button className="c5-btn secondary small" disabled={busy || !pick[c.id]} onClick={() => void act(c, 'decision', { documentId: pick[c.id] })}>{L('Joindre la décision signée')}</button>
        </>}
        {['SUBMITTED', 'QUOTED', 'ACTS_DRAFTED'].includes(c.status) && !c.paid && <button className="c5-btn secondary small" disabled={busy} onClick={() => { if (confirm(L('Annuler cette demande ?'))) void act(c, 'cancel'); }}>{L('Annuler')}</button>}
      </div>}
    </article>)}

    {owner && step === -1 && <div className="c5-actions"><button className="c5-btn" onClick={() => setStep(0)}>{L('Je modifie mon entreprise')} →</button></div>}

    {owner && step === 0 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 1 / {total}</p>
      <div className="cc-choices">{CHANGE_TYPES.map(t => { const ready = OPEN_TYPES.includes(t); return <button key={t} type="button" className={`cc-choice${type === t ? ' on' : ''}`} disabled={!ready} aria-pressed={type === t} onClick={() => { if (t !== type) { setType(t); setA({}); } }}>{L(CHANGE_LABEL[t])}{!ready && <small>{L('Bientôt')}</small>}</button>; })}</div>
      {type === 'SIEGE' && <>
        <p>{L('Le nouveau siège reste-t-il en Côte d’Ivoire ?')}</p>
        <div className="cc-choices">{choice('sameCountry', true, 'Oui')}{choice('sameCountry', false, 'Non')}</div>
        {a['sameCountry'] !== undefined && !diag.ok && <p className="one-r-error" role="alert">{L(diag.reason)}</p>}
      </>}
      {type === 'GERANT' && <>
        <p>{L('Que veux-tu faire ?')}</p>
        <div className="cc-choices">{(Object.keys(MANAGER_MODES) as ManagerMode[]).map(k => choice('mode', k, MANAGER_MODES[k]))}</div>
      </>}
      {open && <p className="one-r-error" role="alert">{L('Une demande de ce type est déjà en cours.')}</p>}
      <div className="c5-actions"><button className="c5-btn secondary" onClick={() => setStep(-1)}>{L('Retour')}</button><button className="c5-btn" disabled={!diag.ok || Boolean(open) || (type === 'GERANT' && !a['mode'])} onClick={() => setStep(1)}>{L('Continuer')} →</button></div>
    </div>}

    {owner && step === 1 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 2 / {total}</p>
      {field('rccm', 'Numéro RCCM', { placeholder: 'CI-ABJ-2024-B-12345', autoComplete: 'off' })}
      {type === 'SIEGE' && field('currentAddress', 'Adresse actuelle du siège')}
      {type === 'GERANT' && a['mode'] === 'REPLACE' && <>
        {field('outgoingName', 'Prénom et nom du gérant qui part')}
        <p>{L('Pourquoi part-il ?')}</p>
        <div className="cc-choices">{(Object.keys(DEPARTURE_LABEL) as Departure[]).map(k => choice('departure', k, DEPARTURE_LABEL[k]))}</div>
        {a['departure'] === 'REVOCATION' && <p className="cc-next" role="note">{L(REVOCATION_WARNING)}</p>}
      </>}
      {nav(1, filled(type === 'SIEGE' ? ['rccm', 'currentAddress'] : a['mode'] === 'REPLACE' ? ['rccm', 'outgoingName', 'departure'] : ['rccm']))}
    </div>}

    {owner && type === 'SIEGE' && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      {field('newAddress', 'Nouvelle adresse (quartier, rue, lot)')}
      {field('newCity', 'Nouvelle ville')}
      {field('effectiveDate', 'Date d’effet', { type: 'date' })}
      <p>{L('Comment occupes-tu le nouveau local ?')}</p>
      <div className="cc-choices">{(Object.keys(PREMISES_LABEL) as (keyof typeof PREMISES_LABEL)[]).map(k => choice('premises', k, PREMISES_LABEL[k]))}</div>
      {lastError(['newAddress', 'newCity', 'effectiveDate', 'premises'])}
      {nav(2, !('error' in check))}
    </div>}

    {owner && type === 'GERANT' && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / {total}</p>
      <p><b>{L('Le nouveau gérant')}</b></p>
      {field('firstName', 'Prénom', { autoComplete: 'off' })}
      {field('lastName', 'Nom', { autoComplete: 'off' })}
      {field('birthDate', 'Date de naissance', { type: 'date' })}
      {field('birthPlace', 'Lieu de naissance')}
      <label className="cc-field">{L('Nationalité')}<CountrySearchSelect kind="residence" label={L('Nationalité')} value={String(a['nationality'] ?? '')} onChange={c => set('nationality', c)} /></label>
      {nav(2, filled(['firstName', 'lastName', 'birthDate', 'birthPlace', 'nationality']))}
    </div>}

    {owner && type === 'GERANT' && step === 3 && <div className="cc-step">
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

    {owner && step === total - 1 && 'value' in check && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} {total} / {total}</p>
      <div className="c5-row"><span>{L('Entreprise')}<small>{business.name}</small></span></div>
      {summaryLines(type, check.value, true).map(([k, v]) => <div key={k} className="c5-row"><span>{L(k)}<small>{shown(v)}</small></span></div>)}
      <QuoteLines lines={quote({ sankofaFee: data.fee, registryFee: null }).lines} />
      <p className="c5-note">{L('Pièces pour le dépôt')} : {documentsFor(type, check.value).map(d => L(d)).join(' · ')}</p>
      <label className="cc-consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> {L('Je suis le gérant et je confie à Sankofa la préparation et le suivi de cette modification.')}</label>
      <div className="c5-actions"><button className="c5-btn secondary" onClick={() => setStep(total - 2)}>{L('Retour')}</button><button className="c5-btn" disabled={busy || !consent} onClick={() => void send()}>{L('Envoyer ma demande')}</button></div>
    </div>}

    {data.events.length > 0 && <details className="c5-advanced"><summary>{L('Historique de l’entreprise')}</summary>
      {data.events.map(e => <div key={e.id} className="c5-row"><span>{L(FIELD_LABEL[e.field] ?? e.field)}<small>{e.before ?? '—'} → {e.after} · {L('effet le')} {day(e.effectiveDate)}</small></span></div>)}
    </details>}
  </section>;
}
