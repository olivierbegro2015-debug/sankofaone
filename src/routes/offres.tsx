import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { countryPack } from '@/one/countries';
import { FIXED_PEGS_PER_EUR, RATES_UNAVAILABLE, localTariff, type Rates } from '@/one/countryPresentation';
import { getRates } from '@/one/exchange.functions';

import { Check } from 'lucide-react';
import { PublicShell, usePublicCountry } from '@/one/v5/PublicShell';
import { L, appLang } from '@/one/appI18n';
import { useLangRefresh } from '@/one/useUiLang';
import { OFFERS_2027, SERVICES_2027, offerPrice, type Tier2027 } from '@/one/pricing2027';
import { COMPANY } from '@/one/legal';
import '@/one/offersTerms';
import { AnnualDeal } from '@/one/AnnualDeal';
import { offerSignupHref, readOfferChoice, saveOfferChoice, type OfferPeriod } from '@/one/offerChoice';

export const Route = createFileRoute('/offres')({
  head: () => ({ meta: [
    { title: 'Nos offres et abonnements 2027 · SANKOFA ONE' },
    { name: 'description', content: 'Abonnements SANKOFA ONE pour gérer ton entreprise : DÉCOUVERTE (gratuit), TPE 5 000, PME 15 000, PRO 30 000 FCFA par mois, ENTREPRISE sur mesure à partir de 75 000 FCFA par mois. La création d’entreprise se paie à part, une seule fois, selon la forme choisie.' },
    { property: 'og:title', content: 'Offres SANKOFA ONE 2027' },
    { property: 'og:description', content: 'Choisis ton abonnement au mois ou à l’année, payé par Mobile Money ou carte.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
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
const SERVICE_LABELS: Record<keyof typeof SERVICES_2027, string> = {
  FORM_EI: 'Entreprise individuelle', FORM_SARL: 'SARL / SARLU', FORM_SAS: 'SAS / SASU', FORM_GIE: 'GIE (groupement d’intérêt économique)',
  FORM_COOP: 'Société coopérative', FORM_ASSOC: 'Association, ONG, fondation', FORM_SA: 'SA (société anonyme)', FORM_BRANCH: 'Succursale',
  FORM_FOREIGN: 'Filiale d’une société étrangère', MOD_SIMPLE: 'Modification simple', MOD_COMPLEX: 'Modification complexe',
};
const PAYABLE_ONLINE: readonly Tier2027[] = ['TPE', 'PME'];

function Offers() {
  useLangRefresh();
  // « Au mois » first; a duration already chosen on this device stays selected.
  const [period, setPeriod] = useState<OfferPeriod>('monthly');
  useEffect(() => { const kept = readOfferChoice(); if (kept) setPeriod(kept.period); }, []);
  const choosePeriod = (next: OfferPeriod) => {
    setPeriod(next);
    const kept = readOfferChoice();
    saveOfferChoice({ tier: kept?.tier ?? null, period: next, open: kept?.open ?? false });
  };
  const country = usePublicCountry();
  const [rates, setRates] = useState<Rates | null>(null);
  useEffect(() => {
    const pack = countryPack(country);
    if (pack && !FIXED_PEGS_PER_EUR[pack.currency] && pack.currency !== 'XOF' && pack.currency !== 'XAF') void getRates().then(r => setRates(r ?? RATES_UNAVAILABLE)).catch(() => setRates(RATES_UNAVAILABLE));
  }, [country]);
  const isCfaCountry = ['XOF', 'XAF'].includes(countryPack(country)?.currency ?? 'XOF');
  const fmt = (n: number) => localTariff(country, n, appLang(), rates);
  const money = (n: number) => isCfaCountry ? `${n.toLocaleString('fr-FR')} FCFA` : fmt(n);
  return <PublicShell active="offers"><div className="tutorial-page">
    <header className="tutorial-heading">
      <h1>{L('Nos offres')}</h1>
      <p>{L('Choisis ton abonnement. Tu paies par Mobile Money ou carte, sans prélèvement automatique.')}</p>
      <div className="c5-actions" role="group" aria-label={L('Durée')}>
        <button type="button" className={`c5-btn small ${period === 'monthly' ? '' : 'secondary'}`} aria-pressed={period === 'monthly'} onClick={() => choosePeriod('monthly')}>{L('Au mois')}</button>
        <button type="button" className={`c5-btn small ${period === 'annual' ? '' : 'secondary'}`} aria-pressed={period === 'annual'} onClick={() => choosePeriod('annual')}>{L('À l’année')} <span className="annual-deal-badge">{L('2 mois offerts')}</span></button>
      </div>
    </header>
    <h2>{L('Abonnements pour gérer mon entreprise')}</h2>
    <p>{L('Payés chaque mois ou chaque année. La création de ton entreprise se paie à part, une seule fois : voir plus bas.')}</p>
    <div className="c5-grid" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
      {(Object.keys(OFFERS_2027) as Tier2027[]).map(t => {
        const o = OFFERS_2027[t]; const price = offerPrice(t, period);
        const online = PAYABLE_ONLINE.includes(t);
        return <article key={t} className="c5-card c5-plan">
          <p className="c5-plan-title"><strong>{L(o.name)}</strong></p>
          <h3>{price === null ? L('Sur devis') : price === 0 ? L('Gratuit') : `${o.from ? `${L('À partir de')} ` : ''}${money(price)}`}{price ? <small> {period === 'annual' ? L('/ an') : L('/ mois')}</small> : null}</h3>
          {online && o.monthly !== null && <AnnualDeal price={period === 'monthly' ? money(offerPrice(t, 'annual')!) : undefined} usual={money(o.monthly * 12)} />}
          <p>{L(o.target)}</p>
          <ul>{FEATURES[t].map(f => <li key={f}><Check size={14} />{L(f)}</li>)}</ul>
          <div className="c5-card-foot">
            {t === 'FREE' ? <a className="c5-btn small" href="/?mode=signup">{L('Je m’inscris')}</a>
              : online ? <a className="c5-btn small" href={offerSignupHref(t, period)}>{L('Je choisis')} {L(o.name)}</a>
              : <a className="c5-btn small secondary" href={`${COMPANY.whatsapp}?text=${encodeURIComponent(`Bonjour, je souhaite l’offre ${o.name} de SANKOFA ONE.`)}`} target="_blank" rel="noopener">{L('Je le demande')}</a>}
          </div>
        </article>;
      })}
    </div>
    <section className="offers-services" aria-labelledby="offers-services-title">
      <h2 id="offers-services-title">{L('Créer ou modifier mon entreprise')}</h2>
      <p>{L('Honoraires SANKOFA ONE selon le type d’entreprise, payés une seule fois.')}</p>
      <ul className="offers-services-list">
        {(Object.keys(SERVICES_2027) as (keyof typeof SERVICES_2027)[]).map(k => { const sv = SERVICES_2027[k]; return <li key={k}>
          <span>{L(SERVICE_LABELS[k])}</span>
          <strong>{sv.from ? `${L('À partir de')} ` : ''}{money(sv.amount)}</strong>
        </li>; })}
      </ul>
      <p className="tutorial-meta">{L('Frais officiels (CEPICI, greffe, impôts), capital et déplacements en plus, affichés à part. Le montant exact de ton dossier s’affiche avant de payer.')}</p>
      <p><a className="c5-btn small" href="/simulateur">{L('Je trouve ma forme d’entreprise')}</a></p>
    </section>
    {!['XOF', 'XAF'].includes(countryPack(country)?.currency ?? 'XOF') && <p className="tutorial-meta">{L('Prix affichés dans ta monnaie')} ({countryPack(country)?.currency}) · {FIXED_PEGS_PER_EUR[countryPack(country)?.currency ?? ''] ? L('Taux fixe officiel') : L('Taux du jour indicatif')}</p>}
    <p className="tutorial-meta">{L('Déjà client ? Ton prix et tes jours payés ne changent pas. Rien n’est prélevé sans ton paiement.')} {L('Les honoraires de création, les frais officiels et les experts sont payés à part.')} <a href="/cgv">{L('Conditions générales de vente')}</a></p>
  </div></PublicShell>;
}
