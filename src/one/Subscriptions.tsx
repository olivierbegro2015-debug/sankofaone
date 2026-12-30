import '@/one/v5/plainTerms';
import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { request } from './api';
import { refreshMyPayments, startPayment } from './payments.functions';
import { PAYABLE } from './payments';
import { ANNUAL_DAYS, PLANS, SUBSCRIPTION_DAYS } from './payments';
import { annualPrice } from './pricing2027';
import { L, appLocale, currentAppLang } from './appI18n';
import { countryPack } from './countries';
import { FIXED_PEGS_PER_EUR, RATES_UNAVAILABLE, localTariff, chargeNotice, type Rates } from './countryPresentation';
import { getRates } from './exchange.functions';
import { trackUx } from './funnelTrack';
import { useVatRate } from './useVatRate';
import { vatPercentLabel } from './vat';
import './uxLotFTerms';
import { AnnualDeal } from './AnnualDeal';
import { QuoteCard } from './QuoteCard';
import { RETURN_BUSINESS_KEY, paymentReturn } from './paymentReturn';
import { forgetOfferChoice, offerProduct, readOfferChoice, saveOfferChoice, type OfferPeriod, type OfferTier } from './offerChoice';

/** Same offers in all 54 countries; only the contract feature follows the country's law (never Ivorian law elsewhere). */
export function planFeatures(features: readonly string[], country: string): string[] {
  const ohada = Boolean(countryPack(country)?.ohada);
  return features.map(f => f !== 'Contrats automatisés OHADA et droit ivoirien' || country === 'CI' ? f
    : ohada ? 'Contrats automatisés OHADA, adaptés à ton pays — projets à faire valider' : 'Contrats automatisés : en préparation pour ton pays, pas encore disponibles');
}

/** Post-proof suggestion (V5.1 V51-012): offered, never imposed, and it never blocks the official proof. */
export function SubscriptionOffer({ onOpen }: { onOpen: () => void }) {
  return <section className="c5-panel c5-panel-head c5-offer" aria-label={L('Abonnement')}>
    <div><h2 className="c5-panel-title"><Sparkles size={18} /> {L('Ton entreprise est immatriculée')}</h2><p className="c5-note">{L('Choisis TPE ou PME pour faire tes factures, suivre ta caisse et protéger tes contrats. Sans engagement : tout s’ouvre dès que tu as payé.')}</p></div>
    <button type="button" className="c5-btn" onClick={onOpen}>{L('Voir les abonnements')} →</button>
  </section>;
}

type SubscriptionState = {
  plan: 'TPE' | 'PME' | null; startedAt?: string | null; expiresAt: string | null; daysLeft?: number; businessName?: string;
  // Lot E
  state?: 'ACTIVE' | 'GRACE' | 'PAUSED' | 'NONE'; graceEndsAt?: string | null; pausedUntil?: string | null; pausedPlan?: 'TPE' | 'PME' | null;
  pauseDaysLeft?: number; stopped?: boolean; canPause?: boolean; isOwner?: boolean;
  nextPlan?: { plan: 'TPE' | 'PME'; startsAt: string; expiresAt: string } | null;
  upgrade?: { amount: number; daysLeft: number } | null;
  pending?: { product: string; amount: number; createdAt: string } | null;
  history: { product: string; status: string; amount?: number; createdAt: string; paidAt?: string | null }[];
};
const PRODUCT_LABEL: Record<string, string> = { TPE: 'TPE — 1 mois', PME: 'PME — 1 mois', UPGRADE: 'TPE → PME', TPE_AN: 'TPE — 1 an', PME_AN: 'PME — 1 an' };
const PAY_STATUS: Record<string, string> = { PAID: 'Payé', PENDING: 'En attente de confirmation', FAILED: 'Non abouti', CANCELLED: 'Annulé (en attente plus d’une heure)', REFUND_DUE: 'Reçu après annulation : remboursement en cours', REFUNDED: 'Remboursé' };

export function Subscriptions({ country = 'CI', businessId, onActivated }: { country?: string; businessId: string; onActivated?: () => void }) {
  // Keep reads, retry IDs, errors and local controls in one business-owned instance.
  // A late answer for the previous business can only update its unmounted instance.
  return <BusinessSubscriptions key={businessId} country={country} businessId={businessId} onActivated={onActivated} />;
}

function BusinessSubscriptions({ country, businessId, onActivated }: { country: string; businessId: string; onActivated?: (() => void) | undefined }) {
  const vatBp = useVatRate(country);
  const pay = useServerFn(startPayment);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  // The offer and duration chosen earlier (Nos offres, sign-up) stay selected until paid; « Au mois » by default.
  const [chosen] = useState(() => readOfferChoice());
  const [period, setPeriod] = useState<OfferPeriod>(chosen?.period ?? 'monthly');
  const annual = period === 'annual';
  const choosePeriod = (next: OfferPeriod) => { setPeriod(next); saveOfferChoice({ tier: chosen?.tier ?? null, period: next, open: false }); };
  const [rates, setRates] = useState<Rates | null>(null);
  const currency = countryPack(country)?.currency ?? 'XOF';
  useEffect(() => { trackUx('ux_offer_viewed', { country }); }, [country]);
  useEffect(() => { if (!FIXED_PEGS_PER_EUR[currency]) void getRates().then(r => setRates(r ?? RATES_UNAVAILABLE)).catch(() => setRates(RATES_UNAVAILABLE)); }, [currency]);
  const local = currency !== 'XOF' && currency !== 'XAF';
  const [state, setState] = useState<SubscriptionState | null>(null);
  // Abonnement de l'entreprise active uniquement, lu sur le serveur (source de vérité).
  // Lecture échouée : on le dit (au lieu de laisser croire qu'il n'y a pas d'abonnement) et on propose de réessayer.
  const [loadFailed, setLoadFailed] = useState(false);
  const loadState = () => request<SubscriptionState>(`/v2/businesses/${businessId}/subscription`).then(r => { setLoadFailed(false); setState(r); }).catch(() => setLoadFailed(true));
  useEffect(() => { setState(null); void loadState(); }, [businessId]); // eslint-disable-line react-hooks/exhaustive-deps
  // A pending payment is re-checked once with the payment service, then on demand, in case its confirmation was missed.
  const refresh = useServerFn(refreshMyPayments);
  const [checking, setChecking] = useState(false);
  const checkedOnce = useRef(false);
  const checkPending = async () => {
    setChecking(true);
    try { const r = await refresh({ data: { businessId } }); if (r.checked > 0) await loadState(); if (r.paid > 0) { forgetOfferChoice(); onActivated?.(); } }
    catch { /* the pending line stays; the daily check also runs */ }
    finally { setChecking(false); }
  };
  useEffect(() => { if (state?.pending && !checkedOnce.current) { checkedOnce.current = true; void checkPending(); } }, [state?.pending]); // eslint-disable-line react-hooks/exhaustive-deps
  // Back from the payment page: say what happened, then remove it from the address so a reload stays quiet.
  const [back] = useState(() => typeof window === 'undefined' ? null : paymentReturn(window.location.search));
  useEffect(() => {
    if (!back) return;
    // « espace=1 » keeps a reload in the client space instead of the country page.
    history.replaceState(null, '', `${window.location.pathname}?espace=1${window.location.hash}`);
    setTimeout(() => document.getElementById('abonnement')?.scrollIntoView({ block: 'start' }), 300);
  }, [back]);
  // Paid: the choice made before payment has served.
  const paidOnReturn = back === 'done' && !state?.pending && Boolean(state?.plan) && state?.history[0]?.status === 'PAID';
  useEffect(() => { if (paidOnReturn) forgetOfferChoice(); }, [paidOnReturn]);
  // Lot A : formule, début, fin et jours restants viennent du serveur (périodes enchaînées, aucun jour payé perdu).
  const active = state?.plan ?? null;
  const day = (iso?: string | null) => iso ? new Date(iso).toLocaleDateString(appLocale()) : '';
  const until = day(state?.expiresAt);
  const known = state !== null;

  // One request ID per checkout attempt: kept when the answer is lost (the retry resumes the same payment),
  // dropped when the server answered, so the next click is a new attempt.
  const attempts = useRef<Partial<Record<'TPE' | 'PME' | 'TPE_AN' | 'PME_AN' | 'UPGRADE', string>>>({});
  const [pauseDays, setPauseDays] = useState(7);
  // Lot E : pause, reprise, arrêt et reprise des renouvellements — décidés et enregistrés par le serveur.
  async function act(kind: 'pause' | 'resume' | 'stop' | 'restart') {
    if (typeof navigator !== 'undefined' && !navigator.onLine) { setMsg(L('Pas d’Internet : rien n’a changé. Réessaie plus tard.')); return; }
    setBusy(kind); setMsg('');
    try { await request(`/v2/businesses/${businessId}/subscription/${kind}`, { method: 'POST', body: JSON.stringify(kind === 'pause' ? { days: pauseDays } : {}) }); await loadState(); }
    catch (e) { setMsg(e instanceof Error ? L(e.message) : L('Rien n’a changé. Réessaie.')); }
    finally { setBusy(null); }
  }
  const choose = (tier: OfferTier) => { saveOfferChoice({ tier, period, open: false }); void subscribe(offerProduct(tier, period)); };
  async function subscribe(product: 'TPE' | 'PME' | 'TPE_AN' | 'PME_AN' | 'UPGRADE') {
    if (typeof navigator !== 'undefined' && !navigator.onLine) { setMsg(L('Pas d’Internet : rien n’a été payé. Réessaie plus tard.')); return; }
    const charged = product === 'UPGRADE' ? state?.upgrade?.amount : PAYABLE[product].amount;
    const notice = charged ? chargeNotice(country, charged, currentAppLang(), rates) : null;
    if (notice && !window.confirm(notice)) return;
    setBusy(product); setMsg('');
    const requestId = attempts.current[product] ??= crypto.randomUUID();
    try { sessionStorage.setItem(RETURN_BUSINESS_KEY, businessId); } catch { /* storage unavailable */ }
    try { const r = await pay({ data: { product, businessId, requestId } }); if (r.ok) window.location.href = r.url; else { delete attempts.current[product]; setMsg(L(r.message)); } }
    catch { setMsg(L('Le paiement n’a pas marché. Réessaie.')); }
    finally { setBusy(null); }
  }

  return <section className="one-plans" id="abonnement" aria-labelledby="plans-title">
    <h2 id="plans-title">{L("Mon abonnement")}</h2>
    {loadFailed && <p className="one-r-error" role="alert">{L('Ton abonnement n’a pas pu être chargé.')} {L('Tes droits ne sont pas perdus.')} <button type="button" className="c5-btn secondary small" onClick={() => void loadState()}>{L('Réessayer')}</button></p>}
    {!known && !loadFailed && <p className="c5-note"><Loader2 size={14} className="spin" /> {L('Chargement…')}</p>}
    {back === 'failed' && <p className="one-r-error" role="alert">{L('Le paiement n’a pas abouti. Rien n’a été activé. Tu peux réessayer.')}</p>}
    {back === 'done' && known && (state.pending
      ? <p className="annual-return" role="status">{L('Nous vérifions ton paiement. S’il reste en attente, appuie sur « Vérifier mon paiement » dans un instant.')}</p>
      : active && state.history[0]?.status === 'PAID' && <p className="annual-return" role="status"><Check size={16} /> {L('Paiement reçu. Ton abonnement est actif jusqu’au')} {until}.</p>)}
    {known && <dl className="one-plans-status">
      {state.businessName && <div><dt>{L('Entreprise')}</dt><dd>{state.businessName}</dd></div>}
      <div><dt>{L('Formule')}</dt><dd>{active ? `${active} — ${PLANS.find(p => p.id === active)?.spaces ?? ''}` : L('Aucun abonnement en cours')}</dd></div>
      {active && state.startedAt && <div><dt>{L('Début')}</dt><dd>{day(state.startedAt)}</dd></div>}
      {active && <div><dt>{L('Fin')}</dt><dd>{until}</dd></div>}
      {active && state.state !== 'GRACE' && typeof state.daysLeft === 'number' && <div><dt>{L('Jours restants')}</dt><dd>{state.daysLeft}</dd></div>}
      {state.state === 'GRACE' && <div><dt>{L('Période de grâce')}</dt><dd>{L('Tes jours payés sont finis. Tu gardes l’accès jusqu’au')} {day(state.graceEndsAt)}.</dd></div>}
      {state.state === 'PAUSED' && <div><dt>{L('En pause')}</dt><dd>{state.pausedPlan} · {L('jusqu’au')} {day(state.pausedUntil)} · {L('nouvelle fin')} : {until}</dd></div>}
      {state.nextPlan && <div><dt>{L('Ensuite')}</dt><dd>{state.nextPlan.plan} {L('du')} {day(state.nextPlan.startsAt)} {L('au')} {day(state.nextPlan.expiresAt)}</dd></div>}
      {state.stopped && <div><dt>{L('Renouvellement')}</dt><dd>{L('Arrêté : tu ne reçois plus de rappels. Tes données restent gardées.')}</dd></div>}
      {state.pending && <div><dt>{L('Paiement en cours')}</dt><dd>{L(PRODUCT_LABEL[state.pending.product] ?? state.pending.product)} · {state.pending.amount.toLocaleString(appLocale())} FCFA · {L('En attente de confirmation')} ({day(state.pending.createdAt)}) <button type="button" className="c5-btn secondary small" disabled={checking} onClick={() => void checkPending()}>{checking ? <Loader2 size={14} className="spin" /> : null}{L('Vérifier mon paiement')}</button></dd></div>}
    </dl>}
    {known && <p>{active ? `${L('Si tu renouvelles avant la fin, les')} ${annual ? ANNUAL_DAYS : SUBSCRIPTION_DAYS} ${L('nouveaux jours s’ajoutent après le')} ${until}.` : annual ? L('Choisis ton offre. Tu paies une fois pour 1 an, par Mobile Money ou carte. Rien n’est prélevé tout seul.') : L("Choisis ton offre. Paiement par Mobile Money ou carte, sans engagement, renouvelable chaque mois.")}</p>}
    {known && state.isOwner !== false && <QuoteCard businessId={businessId} country={country} />}
    {known && state.isOwner !== false && <div className="c5-actions" style={{ flexWrap: 'wrap' }}>
      {state.upgrade && <button type="button" className="one-button primary" disabled={!!busy} onClick={() => void subscribe('UPGRADE')}>{busy === 'UPGRADE' ? <Loader2 size={16} className="spin" /> : null}{L('Passer à PME')} — {local ? localTariff(country, state.upgrade.amount, currentAppLang(), rates) : `${(state.upgrade.amount).toLocaleString(appLocale())} FCFA`} <small>({state.upgrade.daysLeft} {L('jours restants')})</small></button>}
      {state.canPause && <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
        <label>{L('Pause de')} <input type="number" min={1} max={state.pauseDaysLeft} value={pauseDays} onChange={e => setPauseDays(Math.max(1, Math.min(state.pauseDaysLeft ?? 1, Number(e.target.value) || 1)))} style={{ width: 64 }} /> {L('jours')}</label>
        <button type="button" className="c5-btn secondary small" disabled={!!busy} onClick={() => void act('pause')}>{L('Mettre en pause')}</button>
        <small>{state.pauseDaysLeft} {L('jours de pause possibles cette année')}</small>
      </span>}
      {state.state === 'PAUSED' && <button type="button" className="c5-btn small" disabled={!!busy} onClick={() => void act('resume')}>{L('Reprendre maintenant')}</button>}
      {active && !state.stopped && <button type="button" className="c5-btn secondary small" disabled={!!busy} onClick={() => void act('stop')}>{L('Arrêter le renouvellement')}</button>}
      {state.stopped && <button type="button" className="c5-btn small" disabled={!!busy} onClick={() => void act('restart')}>{L('Reprendre le renouvellement')}</button>}
    </div>}
    <p className="one-plans-note">{L('Ton abonnement s’ouvre dès que tu as payé.')} {L('TVA')} : {vatPercentLabel(vatBp)}{vatBp > 0 ? ` (${L('ajoutée au prix affiché')})` : ''}.{local ? ` ${L('Prix affichés dans ta monnaie')}.` : ''}</p>
    <div className="c5-actions" role="group" aria-label={L('Durée')}>
      <button type="button" className={`c5-btn small ${annual ? 'secondary' : ''}`} aria-pressed={!annual} onClick={() => choosePeriod('monthly')}>{L('Au mois')}</button>
      <button type="button" className={`c5-btn small ${annual ? '' : 'secondary'}`} aria-pressed={annual} onClick={() => choosePeriod('annual')}>{L('À l’année')} <span className="annual-deal-badge">{L('2 mois offerts')}</span></button>
    </div>
    <div className="one-plans-grid">{PLANS.map(p => {
      const money = (n: number) => local ? localTariff(country, n, currentAppLang(), rates) : `${n.toLocaleString(appLocale())} FCFA`;
      const price = money(PAYABLE[offerProduct(p.id, period)].amount);
      return <article key={p.id} className={active === p.id || chosen?.tier === p.id ? 'on' : ''}>
        {chosen?.tier === p.id && <span className="annual-deal-badge" style={{ alignSelf: 'flex-start' }}>{L('Ton choix')}</span>}
        <header><strong>{p.name}</strong><span>{price}<small> {annual ? L('/ an') : L('/ mois')}</small></span></header>
        <em>{p.spaces}</em><p>{p.audience}</p>
        <ul>{planFeatures(p.features, country).map(f => <li key={f}><Check size={15} />{L(f)}</li>)}</ul>
        <AnnualDeal price={annual ? undefined : money(annualPrice(p.amount))} usual={money(p.amount * 12)} />
        <button type="button" className="one-button primary" disabled={!!busy || !known} onClick={() => choose(p.id)}>{busy === offerProduct(p.id, period) ? <Loader2 size={16} className="spin" /> : null}{annual ? `${L('Payer 1 an')} — ${price}` : active === p.id || state?.pausedPlan === p.id ? L('Renouveler') : `${L('Souscrire à l’offre')} ${p.name}`}</button>
      </article>;
    })}</div>
    {msg && <div className="one-error" role="alert">{msg}</div>}
    {known && state.history.length > 0 && <details className="one-plans-history"><summary>{L('Historique des paiements')}</summary><ul>
      {state.history.map((h, i) => <li key={`${h.createdAt}-${i}`}><span>{day(h.paidAt ?? h.createdAt)}</span><span>{L(PRODUCT_LABEL[h.product] ?? h.product)}{typeof h.amount === 'number' ? ` · ${h.amount.toLocaleString(appLocale())} FCFA` : ''}</span><span>{L(PAY_STATUS[h.status] ?? h.status)}</span></li>)}
    </ul></details>}
    <p className="one-plans-note">{L('Les honoraires de formalisation, les frais officiels et les rendez-vous d’experts sont payés à part.')} <a href="/cgv" target="_blank" rel="noopener">{L('Conditions générales de vente')}</a></p>
  </section>;
}
