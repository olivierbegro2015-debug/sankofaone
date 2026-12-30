import { EF_PRICES } from '@/one/financialStatements';
import { DOMICILIATION_MONTHLY, DOMICILIATION_DURATIONS, FORMALIZATION_FEES } from '@/one/simulator';
import { REGIONAL_PACKS, REGIONAL_EXTRA_TRIP_FCFA, BOOKING_FEE_RATE } from '@/one/payments';
import { EXTENSIONS_2027 } from '@/one/pricing2027';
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
  const [query, setQuery] = useState('');
  const clean = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const extras: [string, string, string][] = [
    ['Domiciliation', money(DOMICILIATION_MONTHLY) + ' ' + L('/ mois'), DOMICILIATION_DURATIONS.join(' / ') + ' ' + L('mois')],
    ['Déclaration fiscale d’existence (DFE)', money(25000), 'Option sur dossier'],
    ['Code import-export', money(30000), 'Frais à confirmer'],
    ['Bureau de représentation', money(FORMALIZATION_FEES.BUREAU_REP!), 'Sur devis'],
    ['États financiers • SMT', money(EF_PRICES.SMT.amount), 'Système minimal de trésorerie'],
    ['États financiers • SN', money(EF_PRICES.NORMAL.amount), 'Système normal'],
    ...Object.values(REGIONAL_PACKS).map((p): [string,string,string] => [p.label, money(p.supplement), p.detail]),
    ['Trajet supplémentaire', money(REGIONAL_EXTRA_TRIP_FCFA), 'Sur devis'],
    ['Réservation expert ou partenaire', BOOKING_FEE_RATE * 100 + ' %', 'Frais de réservation uniquement'],
    ['Guichet numérique', L('Sur devis'), 'Selon convention'],
    ['Utilisateur supplémentaire', money(EXTENSIONS_2027.EXTRA_USER), 'Sur demande'],
    ['Paie • 10', money(EXTENSIONS_2027.PAYROLL_10), 'Sur demande'],
    ['Site supplémentaire', money(EXTENSIONS_2027.EXTRA_SITE), 'Sur demande'],
    ['Entité supplémentaire', money(EXTENSIONS_2027.EXTRA_ENTITY_ENTERPRISE), 'Entreprise'],
    ['Stockage • 10 Go', money(EXTENSIONS_2027.STORAGE_10GB), 'Sur demande'],
  ];
  const results = extras.filter(row => clean([L(row[0]),row[1],L(row[2])].join(' ')).includes(clean(query)));
  const contact = (name: string) => COMPANY.whatsapp + '?text=' + encodeURIComponent(L('Bonjour, je souhaite un devis pour') + ' ' + L(name));
  return <PublicShell active="offers"><div className="tutorial-page">
    <header className="tutorial-heading">
      <h1>{L('Nos offres')}</h1>
      <nav className="c5-actions">
        <a className="c5-btn" href="#formalites">{L('Créer ou modifier')}</a>
        <a className="c5-btn secondary" href="#gestion">{L('Gérer mon entreprise')}</a>
        {country === 'CI' && <a className="c5-btn secondary" href="#services">{L('Services à la carte')}</a>}
      </nav>
      <p>{L('Choisis ton abonnement. Tu paies par Mobile Money ou carte, sans prélèvement automatique.')}</p>
      <div id="gestion" className="c5-actions" role="group" aria-label={L('Durée')}>
        <button type="button" className={`c5-btn small ${period === 'monthly' ? '' : 'secondary'}`} aria-pressed={period === 'monthly'} onClick={() => choosePeriod('monthly')}>{L('Au mois')}</button>
        <button type="button" className={`c5-btn small ${period === 'annual' ? '' : 'secondary'}`} aria-pressed={period === 'annual'} onClick={() => choosePeriod('annual')}>{L('À l’année')} <span className="annual-deal-badge">{L('2 mois offerts')}</span></button>
      </div>
    </header>
    <h2>{L('Abonnements pour gérer mon entreprise')}</h2>
    <p>{L('Payés chaque mois ou chaque année. La création de ton entreprise se paie à part, une seule fois : voir plus bas.')}</p>
    <div className="c5-grid" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 255px), 1fr))' }}>
      {(Object.keys(OFFERS_2027) as Tier2027[]).map(t => {
        const o = OFFERS_2027[t]; const price = offerPrice(t, PAYABLE_ONLINE.includes(t) ? period : 'monthly');
        const online = PAYABLE_ONLINE.includes(t);
        return <article key={t} className="c5-card c5-plan" style={t === 'PME' ? { border: '2px solid #b99046', background: '#fffcf5' } : undefined}>
          <p className="c5-plan-title"><strong>{L(o.name)}</strong></p>
          <h3>{price === null ? L('Sur devis') : price === 0 ? L('Gratuit') : `${o.from ? `${L('À partir de')} ` : ''}${money(price)}`}{price ? <small> {online && period === 'annual' ? L('/ an') : L('/ mois')}</small> : null}</h3>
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
    <section id="formalites" className="offers-services" aria-labelledby="offers-services-title">
      <h2 id="offers-services-title">{L('Créer ou modifier mon entreprise')}</h2>
      <p>{L('Honoraires SANKOFA ONE selon le type d’entreprise, payés une seule fois.')}</p>
      <ul className="offers-services-list">
        {(Object.keys(SERVICES_2027) as (keyof typeof SERVICES_2027)[]).map(k => { const sv = SERVICES_2027[k]; return <li key={k}>
          <span>{L(SERVICE_LABELS[k])}
          {k === 'FORM_ASSOC' && <div><a href={contact('OSC')}>{L('Demander un devis')}</a></div>}</span>
          <strong>{sv.from ? `${L('À partir de')} ` : ''}{money(sv.amount)}</strong>
        </li>; })}
      </ul>
      <p className="tutorial-meta">{L('Frais officiels (CEPICI, greffe, impôts), capital et déplacements en plus, affichés à part. Le montant exact de ton dossier s’affiche avant de payer.')}</p>
      <p><a className="c5-btn small" href="/simulateur">{L('Je trouve ma forme d’entreprise')}</a></p>
    </section>
    {country === 'CI' && <section id="services" style={{background:'#f1f6fa',borderRadius:20,padding:'clamp(12px,3vw,32px)',color:'#102943',scrollMarginTop:100}}>
      <h2>{L('Services à la carte')}</h2>
      <p>{L('Choisis ton service. Le montant et la disponibilité sont confirmés avant tout paiement. Wave Business selon disponibilité.')}</p>
      <label className="c5-field">{L('Rechercher un service')}
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      {!results.length && <p role="status">{L('Aucun résultat')}</p>}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,235px),1fr))',gap:14,marginTop:18}}>
      {results.map(([name,price,detail]) => <article key={name} style={{background:'white',borderRadius:16,padding:20,display:'grid',gap:10}}>
        <h3>{L(name)}</h3><strong style={{fontSize:'1.25rem',color:'#00695c'}}>{price}</strong>
        <p>{L(detail)}</p><a className="c5-btn secondary" href={contact(name)}>{L('Demander un devis')}</a>
      </article>)}</div>
    </section>}
    {!['XOF', 'XAF'].includes(countryPack(country)?.currency ?? 'XOF') && <p className="tutorial-meta">{L('Prix affichés dans ta monnaie')} ({countryPack(country)?.currency}) · {FIXED_PEGS_PER_EUR[countryPack(country)?.currency ?? ''] ? L('Taux fixe officiel') : L('Taux du jour indicatif')}</p>}
    <p className="tutorial-meta">{L('Déjà client ? Ton prix et tes jours payés ne changent pas. Rien n’est prélevé sans ton paiement.')} {L('Les honoraires de création, les frais officiels et les experts sont payés à part.')} <a href="/cgv">{L('Conditions générales de vente')}</a></p>
  </div></PublicShell>;
}
