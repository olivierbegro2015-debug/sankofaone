import '@/one/v5/plainTerms';
import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { request } from './api';
import { startPayment } from './payments.functions';
import { PLANS, SUBSCRIPTION_DAYS } from './payments';
import { L, appLocale, currentAppLang } from './appI18n';
import { countryPack } from './countries';
import { FIXED_PEGS_PER_EUR, localTariff, type Rates } from './countryPresentation';
import { getRates } from './exchange.functions';
import { trackUx } from './funnelTrack';
import { SANKOFA_VAT_RATE } from './simulator';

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

type Pay = { product: string; status: string; created_at: string };
type SubscriptionState = { plan: 'TPE' | 'PME' | null; expiresAt: string | null; history: { product: string; status: string; createdAt: string }[] };

export function Subscriptions({ country = 'CI', businessId }: { country?: string; businessId: string }) {
  const pay = useServerFn(startPayment);
  const [history, setHistory] = useState<Pay[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [rates, setRates] = useState<Rates | null>(null);
  const currency = countryPack(country)?.currency ?? 'XOF';
  useEffect(() => { trackUx('ux_offer_viewed', { country }); }, [country]);
  useEffect(() => { if (!FIXED_PEGS_PER_EUR[currency]) void getRates().then(setRates).catch(() => {}); }, [currency]);
  const local = currency !== 'XOF' && currency !== 'XAF';
  const [state, setState] = useState<SubscriptionState | null>(null);
  // Abonnement de l'entreprise active uniquement, lu sur le serveur (source de vérité).
  // Lecture échouée : on le dit (au lieu de laisser croire qu'il n'y a pas d'abonnement) et on propose de réessayer.
  const [loadFailed, setLoadFailed] = useState(false);
  const loadState = () => request<SubscriptionState>(`/v2/businesses/${businessId}/subscription`).then(r => { setLoadFailed(false); setState(r); setHistory(r.history.map(h => ({ product: h.product, status: h.status, created_at: h.createdAt }))); }).catch(() => setLoadFailed(true));
  useEffect(() => { void loadState(); }, [businessId]); // eslint-disable-line react-hooks/exhaustive-deps
  const active = state?.plan ? history.find(p => p.status === 'PAID' && p.product === state.plan && Date.now() - new Date(p.created_at).getTime() < SUBSCRIPTION_DAYS * 864e5) : undefined;
  const until = state?.expiresAt ? new Date(state.expiresAt).toLocaleDateString(appLocale()) : '';

  // One request ID per checkout attempt: kept when the answer is lost (the retry resumes the same payment),
  // dropped when the server answered, so the next click is a new attempt.
  const attempts = useRef<Partial<Record<'TPE' | 'PME', string>>>({});
  async function subscribe(product: 'TPE' | 'PME') {
    if (typeof navigator !== 'undefined' && !navigator.onLine) { setMsg(L('Pas d’Internet : rien n’a été payé. Réessaie plus tard.')); return; }
    setBusy(product); setMsg('');
    const requestId = attempts.current[product] ??= crypto.randomUUID();
    try { const r = await pay({ data: { product, businessId, requestId } }); if (r.ok) window.location.href = r.url; else { delete attempts.current[product]; setMsg(L(r.message)); } }
    catch { setMsg(L('Le paiement n’a pas marché. Réessaie.')); }
    finally { setBusy(null); }
  }

  return <section className="one-plans" id="abonnement" aria-labelledby="plans-title">
    <h2 id="plans-title">{L("Mon abonnement")}</h2>
    {loadFailed && <p className="one-r-error" role="alert">{L('Ton abonnement n’a pas pu être chargé.')} <button type="button" className="c5-btn secondary small" onClick={() => void loadState()}>{L('Réessayer')}</button></p>}
    <p>{active ? `${L('Abonnement')} ${active.product} ${L('actif jusqu’au')} ${until}.` : L("Choisis ton offre. Paiement par Mobile Money ou carte, sans engagement, renouvelable chaque mois.")}</p>
    <p className="one-plans-note">{L('Ton abonnement s’ouvre dès que tu as payé.')} {L('TVA')} : {SANKOFA_VAT_RATE * 100} %.{local ? ` ${L('Tu paies en FCFA. Le prix dans ta monnaie est approximatif.')}` : ''}</p>
    <div className="one-plans-grid">{PLANS.map(p => <article key={p.id} className={active?.product === p.id ? 'on' : ''}>
      <header><strong>{p.name}</strong><span>{p.amount.toLocaleString(appLocale())} FCFA<small> {L("/ mois")}</small>{local && <small className="one-plans-local">{localTariff(country, p.amount, currentAppLang(), rates)}</small>}</span></header>
      <em>{p.spaces}</em><p>{p.audience}</p>
      <ul>{planFeatures(p.features, country).map(f => <li key={f}><Check size={15} />{L(f)}</li>)}</ul>
      <button className="one-button primary" disabled={!!busy} onClick={() => void subscribe(p.id)}>{busy === p.id ? <Loader2 size={16} className="spin" /> : null}{active?.product === p.id ? L("Renouveler") : `${L('Souscrire à l’offre')} ${p.name}`}</button>
    </article>)}</div>
    {msg && <div className="one-error" role="alert">{msg}</div>}
  </section>;
}
