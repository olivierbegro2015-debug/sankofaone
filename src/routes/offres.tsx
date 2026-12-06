import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { countryPack } from '@/one/countries';
import { FIXED_PEGS_PER_EUR, RATES_UNAVAILABLE, localTariff, type Rates } from '@/one/countryPresentation';
import { getRates } from '@/one/exchange.functions';
import { chosenCountry } from '@/one/countryChoice';

import { Check } from 'lucide-react';
import { PublicShell } from '@/one/v5/PublicShell';
import { L, appLang } from '@/one/appI18n';
import { useLangRefresh } from '@/one/useUiLang';
import { OFFERS_2027, offerPrice, type Tier2027 } from '@/one/pricing2027';
import { COMPANY } from '@/one/legal';

export const Route = createFileRoute('/offres')({
  head: () => ({ meta: [
    { title: 'Nos offres et abonnements 2027 · Sankofa One' },
    { name: 'description', content: 'Offres Sankofa One : FREE, TPE 5 000, PME 15 000, BUSINESS PRO 30 000, ENTERPRISE dès 75 000 FCFA par mois. À l’année, tu paies 10 mois.' },
    { property: 'og:title', content: 'Offres Sankofa One 2027' },
    { property: 'og:description', content: 'Choisis ton abonnement au mois ou à l’année, payé par Mobile Money ou carte.' },
  ] }),
  component: Offers,
});

const FEATURES: Record<Tier2027, string[]> = {
  FREE: ['Simulateurs et diagnostic', 'Informations générales', 'Djeli en accès découverte', 'Tes documents achetés restent consultables'],
  TPE: ['Factures et devis', 'Caisse et suivi des recettes / dépenses', 'Calendrier fiscal avec rappels', 'WhatsApp sans IA'],
  PME: ['Tout ce qui est dans TPE', 'Contrats automatisés', 'Registre légal et autorisations', 'Financement et opportunités'],
  BUSINESS_PRO: ['Tout ce qui est dans PME', 'Support prioritaire', 'Accompagnement croissance', 'Ouverture sur demande'],
  ENTERPRISE: ['Plusieurs sociétés et filiales', 'Rôles et reporting de groupe', 'Prix selon le volume'],
  INSTITUTION: ['Banques, États, réseaux', 'Comptes bénéficiaires', 'Contrat spécifique'],
};
// Payables en ligne aujourd'hui : TPE et PME (mois ou année). Les autres se font sur demande.
const PAYABLE_ONLINE: readonly Tier2027[] = ['TPE', 'PME'];

function Offers() {
  useLangRefresh();
  const [period, setPeriod] = useState<'monthly' | 'annual'>('monthly');
  const [country, setCountry] = useState('CI');
  const [rates, setRates] = useState<Rates | null>(null);
  useEffect(() => {
    let c: string | null = null;
    try { c = sessionStorage.getItem('sankofa.country'); } catch { /* storage unavailable */ }
    c = (c ?? chosenCountry() ?? 'CI').toUpperCase();
    const pack = countryPack(c);
    if (!pack) return;
    setCountry(c);
    if (!FIXED_PEGS_PER_EUR[pack.currency] && pack.currency !== 'XOF' && pack.currency !== 'XAF') void getRates().then(r => setRates(r ?? RATES_UNAVAILABLE)).catch(() => setRates(RATES_UNAVAILABLE));
  }, []);
  const isCfaCountry = ['XOF', 'XAF'].includes(countryPack(country)?.currency ?? 'XOF');
  const fmt = (n: number) => localTariff(country, n, appLang(), rates);
  return <PublicShell active="offers"><div className="tutorial-page">
    <header className="tutorial-heading">
      <h1>{L('Nos offres')}</h1>
      <p>{L('Choisis ton abonnement. Tu paies par Mobile Money ou carte, sans prélèvement automatique.')}</p>
      <div className="c5-actions" role="group" aria-label={L('Durée')}>
        <button type="button" className={`c5-btn small ${period === 'monthly' ? '' : 'secondary'}`} aria-pressed={period === 'monthly'} onClick={() => setPeriod('monthly')}>{L('Au mois')}</button>
        <button type="button" className={`c5-btn small ${period === 'annual' ? '' : 'secondary'}`} aria-pressed={period === 'annual'} onClick={() => setPeriod('annual')}>{L('À l’année')} · {L('2 mois offerts')}</button>
      </div>
    </header>
    <div className="c5-grid" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
      {(Object.keys(OFFERS_2027) as Tier2027[]).map(t => {
        const o = OFFERS_2027[t]; const price = offerPrice(t, period);
        const online = PAYABLE_ONLINE.includes(t);
        return <article key={t} className="c5-card c5-plan">
          <p className="c5-plan-title"><strong>{o.name}</strong></p>
          <h3>{price === null ? L('Sur devis') : price === 0 ? L('Gratuit') : `${o.from ? `${L('Dès')} ` : ''}${price.toLocaleString('fr-FR')} FCFA`}{price ? <small> {period === 'annual' ? L('/ an') : L('/ mois')}</small> : null}{price && !isCfaCountry ? <small style={{ display: 'block' }}>{fmt(price)}</small> : null}</h3>
          <p>{L(o.target)}</p>
          <ul>{FEATURES[t].map(f => <li key={f}><Check size={14} />{L(f)}</li>)}</ul>
          <div className="c5-card-foot">
            {t === 'FREE' ? <a className="c5-btn small" href="/?mode=signup">{L('Je m’inscris')}</a>
              : online ? <a className="c5-btn small" href={`/?mode=signup&offre=${t}`}>{L('Je choisis')} {o.name}</a>
              : <a className="c5-btn small secondary" href={`${COMPANY.whatsapp}?text=${encodeURIComponent(`Bonjour, je souhaite l’offre ${o.name} de Sankofa One.`)}`} target="_blank" rel="noopener">{L('Je le demande')}</a>}
          </div>
        </article>;
      })}
    </div>
    {!['XOF', 'XAF'].includes(countryPack(country)?.currency ?? 'XOF') && <p className="tutorial-meta">{L('Tu paies en FCFA. Le prix dans ta monnaie est approximatif.')} ({countryPack(country)?.currency}) · {FIXED_PEGS_PER_EUR[countryPack(country)?.currency ?? ''] ? L('Taux fixe officiel') : L('Taux du jour indicatif')}</p>}
    <p className="tutorial-meta">{L('Déjà client ? Ton prix et tes jours payés ne changent pas. Rien n’est prélevé sans ton paiement.')} {L('Les honoraires de création, les frais officiels et les experts sont payés à part.')} <a href="/cgv">{L('Conditions générales de vente')}</a></p>
  </div></PublicShell>;
}
