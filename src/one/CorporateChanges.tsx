// Lot C1 : « Modifier mon entreprise » — diagnostic, questions courtes, relecture du devis, puis suivi jusqu'à la fiche mise à jour.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { PenLine } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { startChangePayment } from './payments.functions';
import { CHANGE_LABEL, CHANGE_TYPES, OPEN_TYPES, PREMISES_LABEL, SEAT_DOCUMENTS, diagnose, quote, seatAnswers, type ChangeType, type QuoteLine, type SeatAnswers } from './corporateChange';
import './corporate.css';

type Change = { id: string; type: ChangeType; label: string; status: string; statusLabel: string; revision: number; answers: SeatAnswers; createdAt: string; quote: { lines: QuoteLine[]; sankofaTotal: number; registryPending: boolean }; registryFeeReference: string | null; paymentStatus: string | null; paid: boolean; payable: boolean; decisionDocumentId: string | null; filingReference: string | null; appliedAt: string | null; closedReason: string | null; next: string };
type Event = { id: string; field: string; before: string | null; after: string; effectiveDate: string; createdAt: string };
type Doc = { id: string; name: string; createdAt: string };
type Data = { enabled: boolean; fee: number; items: Change[]; events: Event[]; documents: Doc[] };

const money = (n: number | null) => n === null ? L('Connus avec l’ordre de recette du tribunal') : `${n.toLocaleString('fr-FR')} FCFA`;
const day = (d: string) => new Date(d).toLocaleDateString(appLocale());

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
  const check = seatAnswers(a, today);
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
  const field = (k: string, label: string, props: Record<string, unknown> = {}) => <label className="cc-field">{L(label)}<input value={String(a[k] ?? '')} onChange={e => set(k, e.target.value)} {...props} /></label>;
  return <section className="c5-panel cc" aria-labelledby="cc-title">
    <h2 className="c5-panel-title" id="cc-title"><PenLine size={18} /> {L('Modifier mon entreprise')}</h2>
    {!data.enabled && <p className="c5-note">{L('Coupé pour les clients : tu es seul à voir cet écran (administrateur).')}</p>}
    {error && <p className="one-r-error" role="alert">{error}</p>}

    {data.items.map(c => <article key={c.id} className="cc-card">
      <div className="c5-row"><span><b>{L(c.label)}</b><small>{L('Demandé le')} {day(c.createdAt)} · {L(c.statusLabel)}</small></span></div>
      {c.type === 'SIEGE' && <p className="c5-note">{c.answers.currentAddress} → <b>{c.answers.newAddress}, {c.answers.newCity}</b> · {L('effet le')} {day(c.answers.effectiveDate)}</p>}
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
      <p className="cc-step-n">{L('Étape')} 1 / 4</p>
      <div className="cc-choices">{CHANGE_TYPES.map(t => { const ready = OPEN_TYPES.includes(t); return <button key={t} type="button" className={`cc-choice${type === t ? ' on' : ''}`} disabled={!ready} aria-pressed={type === t} onClick={() => setType(t)}>{L(CHANGE_LABEL[t])}{!ready && <small>{L('Bientôt')}</small>}</button>; })}</div>
      <p>{L('Le nouveau siège reste-t-il en Côte d’Ivoire ?')}</p>
      <div className="cc-choices"><button type="button" className={`cc-choice${a['sameCountry'] === true ? ' on' : ''}`} onClick={() => set('sameCountry', true)}>{L('Oui')}</button><button type="button" className={`cc-choice${a['sameCountry'] === false ? ' on' : ''}`} onClick={() => set('sameCountry', false)}>{L('Non')}</button></div>
      {a['sameCountry'] !== undefined && !diag.ok && <p className="one-r-error" role="alert">{L(diag.reason)}</p>}
      {open && <p className="one-r-error" role="alert">{L('Une demande de ce type est déjà en cours.')}</p>}
      <div className="c5-actions"><button className="c5-btn secondary" onClick={() => setStep(-1)}>{L('Retour')}</button><button className="c5-btn" disabled={!diag.ok || Boolean(open)} onClick={() => setStep(1)}>{L('Continuer')} →</button></div>
    </div>}

    {owner && step === 1 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 2 / 4</p>
      {field('rccm', 'Numéro RCCM', { placeholder: 'CI-ABJ-2024-B-12345', autoComplete: 'off' })}
      {field('currentAddress', 'Adresse actuelle du siège')}
      <div className="c5-actions"><button className="c5-btn secondary" onClick={() => setStep(0)}>{L('Retour')}</button><button className="c5-btn" disabled={!String(a['rccm'] ?? '').trim() || String(a['currentAddress'] ?? '').trim().length < 5} onClick={() => setStep(2)}>{L('Continuer')} →</button></div>
    </div>}

    {owner && step === 2 && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 3 / 4</p>
      {field('newAddress', 'Nouvelle adresse (quartier, rue, lot)')}
      {field('newCity', 'Nouvelle ville')}
      {field('effectiveDate', 'Date d’effet', { type: 'date' })}
      <p>{L('Comment occupes-tu le nouveau local ?')}</p>
      <div className="cc-choices">{(Object.keys(PREMISES_LABEL) as (keyof typeof PREMISES_LABEL)[]).map(k => <button key={k} type="button" className={`cc-choice${a['premises'] === k ? ' on' : ''}`} onClick={() => set('premises', k)}>{L(PREMISES_LABEL[k])}</button>)}</div>
      {'error' in check && Boolean(a['newAddress'] && a['newCity'] && a['effectiveDate'] && a['premises']) && <p className="one-r-error" role="alert">{L(check.error)}</p>}
      <div className="c5-actions"><button className="c5-btn secondary" onClick={() => setStep(1)}>{L('Retour')}</button><button className="c5-btn" disabled={'error' in check} onClick={() => setStep(3)}>{L('Continuer')} →</button></div>
    </div>}

    {owner && step === 3 && 'value' in check && <div className="cc-step">
      <p className="cc-step-n">{L('Étape')} 4 / 4</p>
      <div className="c5-row"><span>{L('Entreprise')}<small>{business.name} · {check.value.rccm}</small></span></div>
      <div className="c5-row"><span>{L('Siège')}<small>{check.value.currentAddress} → {check.value.newAddress}, {check.value.newCity}</small></span></div>
      <div className="c5-row"><span>{L('Date d’effet')}<small>{day(check.value.effectiveDate)} · {L(PREMISES_LABEL[check.value.premises])}</small></span></div>
      <QuoteLines lines={quote({ sankofaFee: data.fee, registryFee: null }).lines} />
      <p className="c5-note">{L('Pièces pour le dépôt')} : {SEAT_DOCUMENTS.map(d => L(d)).join(' · ')}</p>
      <label className="cc-consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> {L('Je suis le gérant et je confie à Sankofa la préparation et le suivi de cette modification.')}</label>
      <div className="c5-actions"><button className="c5-btn secondary" onClick={() => setStep(2)}>{L('Retour')}</button><button className="c5-btn" disabled={busy || !consent} onClick={() => void send()}>{L('Envoyer ma demande')}</button></div>
    </div>}

    {data.events.length > 0 && <details className="c5-advanced"><summary>{L('Historique de l’entreprise')}</summary>
      {data.events.map(e => <div key={e.id} className="c5-row"><span>{e.field === 'seat' ? L('Siège') : e.field}<small>{e.before ?? '—'} → {e.after} · {L('effet le')} {day(e.effectiveDate)}</small></span></div>)}
    </details>}
  </section>;
}
