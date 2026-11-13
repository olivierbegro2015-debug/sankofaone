import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { request } from './api';
import { startPayment } from './payments.functions';
import { PLANS, type PlanId } from './payments';
import { L, appLocale, currentAppLang } from './appI18n';
import { countryPack } from './countries';
import { FIXED_PEGS_PER_EUR, localTariff, type Rates } from './countryPresentation';
import { getRates } from './exchange.functions';
import { trackUx } from './funnelTrack';

/** Same offers in all 54 countries; only the contract feature follows the country's law (never Ivorian law elsewhere). */
export function planFeatures(features: readonly string[], country: string): string[] {
  const ohada = Boolean(countryPack(country)?.ohada);
  return features.map(f => f !== 'Contrats automatisés OHADA et droit ivoirien' || country === 'CI' ? f
    : ohada ? 'Contrats automatisés OHADA, adaptés à ton pays — projets à faire valider' : 'Contrats automatisés : en préparation pour ton pays, pas encore disponibles');
}

/** Post-proof suggestion (V5.1 V51-012): offered, never imposed, and it never blocks the official proof. */
export function SubscriptionOffer({ onOpen }: { onOpen: () => void }) {
  return <section className="c5-panel c5-panel-head c5-offer" aria-label={L('Abonnement')}>
    <div><h2 className="c5-panel-title"><Sparkles size={18} /> {L('Ton entreprise est immatriculée')}</h2><p className="c5-note">{L('Pour facturer, suivre ta caisse et sécuriser tes contrats, choisis TPE ou PME. Sans engagement ; l’accès s’ouvre dès le paiement confirmé.')}</p></div>
    <button type="button" className="c5-btn" onClick={onOpen}>{L('Voir les abonnements')} →</button>
  </section>;
}

type Pay = { product: string; status: string; created_at: string };

export function Subscriptions({ country = 'CI', businessId }: { country?: string; businessId: string }) {
  const pay = useServerFn(startPayment);
  const [history, setHistory] = useState<Pay[]>([]);
  const [plan, setPlan] = useState<PlanId | null>(null);
  const [until, setUntil] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [rates, setRates] = useState<Rates | null>(null);
  const currency = countryPack(country)?.currency ?? 'XOF';
  useEffect(() => { trackUx('ux_offer_viewed', { country }); }, [country]);
  useEffect(() => { if (!FIXED_PEGS_PER_EUR[currency]) void getRates().then(setRates).catch(() => {}); }, [currency]);
  const local = currency !== 'XOF' && currency !== 'XAF';
  useEffect(() => {
    let alive = true;
    void request<{ plan: PlanId | null; until: string | null; history: Pay[] }>(`/v2/businesses/${businessId}/subscription`)
      .then(data => { if (alive) { setHistory(data.history); setPlan(data.plan); setUntil(data.until); } })
      .catch(() => { if (alive) { setHistory([]); setPlan(null); setUntil(null); } });
    return () => { alive = false; };
  }, [businessId]);

  async function subscribe(product: 'TPE' | 'PME') {
    setBusy(product); setMsg('');
    try { const r = await pay({ data: { product } }); if (r.ok) window.location.href = r.url; else setMsg(r.message); }
    catch { setMsg(L('Paiement impossible pour le moment. Réessaie.')); }
    finally { setBusy(null); }
  }

  return <section className="one-plans" id="abonnement" aria-labelledby="plans-title">
    <h2 id="plans-title">{L("Mon abonnement")}</h2>
    <p>{plan && until ? `${L('Abonnement')} ${plan} ${L('actif jusqu’au')} ${new Date(until).toLocaleDateString(appLocale())}.` : L("Choisis ton offre. Paiement par Mobile Money ou carte, sans engagement, renouvelable chaque mois.")}</p>
    <p className="one-plans-note">{L('Ton abonnement s’active automatiquement dès que le paiement est confirmé.')}{local ? ` ${L('Montant réglé en FCFA ; l’équivalent dans ta monnaie est indicatif.')}` : ''}</p>
    <div className="one-plans-grid">{PLANS.map(p => <article key={p.id} className={plan === p.id ? 'on' : ''}>
      <header><strong>{p.name}</strong><span>{p.amount.toLocaleString(appLocale())} FCFA<small> {L("/ mois")}</small>{local && <small className="one-plans-local">{localTariff(country, p.amount, currentAppLang(), rates)}</small>}</span></header>
      <em>{p.spaces}</em><p>{p.audience}</p>
      <ul>{planFeatures(p.features, country).map(f => <li key={f}><Check size={15} />{L(f)}</li>)}</ul>
      <button className="one-button primary" disabled={!!busy} onClick={() => void subscribe(p.id)}>{busy === p.id ? <Loader2 size={16} className="spin" /> : null}{plan === p.id ? L("Renouveler") : `${L('Souscrire à l’offre')} ${p.name}`}</button>
    </article>)}</div>
    {msg && <div className="one-error" role="alert">{msg}</div>}
  </section>;
}
