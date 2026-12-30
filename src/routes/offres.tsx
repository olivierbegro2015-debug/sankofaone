import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState, type MouseEvent } from 'react';
import { Check, MessageCircle } from 'lucide-react';
import { countryPack } from '@/one/countries';
import { waveLine } from '@/one/waveCountries';
import { FIXED_PEGS_PER_EUR, RATES_UNAVAILABLE, localTariff, type Rates } from '@/one/countryPresentation';
import { getRates } from '@/one/exchange.functions';
import { PublicShell, usePublicCountry, useSignedIn } from '@/one/v5/PublicShell';
import { L, appLang } from '@/one/appI18n';
import { useLangRefresh } from '@/one/useUiLang';
import { OFFERS_2027, SERVICES_2027, offerPrice, type Tier2027 } from '@/one/pricing2027';
import { COMPANY } from '@/one/legal';
import '@/one/offersTerms';
import '@/one/offers/offersPageTerms';
import { offerSignupHref, readOfferChoice, saveOfferChoice, type OfferPeriod } from '@/one/offerChoice';
import { OfferGuide } from '@/one/offers/OfferGuide';
import { ServicesSearch } from '@/one/offers/ServicesSearch';
import { OrgQuoteForm } from '@/one/offers/OrgQuoteForm';
import type { GuideResult } from '@/one/offers/offerGuide';
import { getYouthOfferOpen } from '@/one/offers/offers.functions';
import '@/one/offers/offersPage.css';

export const Route = createFileRoute('/offres')({
  head: () => ({ meta: [
    { title: 'Nos offres et abonnements 2027 · SANKOFA ONE' },
    { name: 'description', content: 'Crée ou gère ton entreprise avec SANKOFA ONE : entreprise individuelle 20 000 FCFA hors frais officiels, abonnements Essentiel 5 000 et Business 15 000 FCFA par mois, services à la carte.' },
    { property: 'og:title', content: 'Offres SANKOFA ONE 2027' },
    { property: 'og:description', content: 'Ton ambition mérite les bons outils : crée, gère, sécurise et développe ton entreprise.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Offers,
});

type Card = { tier: Tier2027; name: string; short: string; pitch: string; features: string[]; action: string };
const CARDS: Card[] = [
  { tier: 'FREE', name: 'Découverte', short: 'Découverte', pitch: 'Je découvre les outils', features: ['Diagnostic et simulation', 'Informations pratiques', 'Découverte de Djeli'], action: 'Je commence gratuitement' },
  { tier: 'TPE', name: 'Essentiel / TPE', short: 'Essentiel', pitch: 'Je sais où va mon argent', features: ['Devis et factures', 'Recettes et dépenses', 'Rappels fiscaux'], action: 'Je choisis Essentiel' },
  { tier: 'PME', name: 'Business / PME', short: 'Business', pitch: 'Je structure mon entreprise', features: ['Tout Essentiel', 'Contrats et registres', 'Préparation au financement'], action: 'Je choisis Business' },
  { tier: 'BUSINESS_PRO', name: 'Premium / PRO', short: 'Premium', pitch: 'Je veux un suivi prioritaire', features: ['Tout Business', 'Assistance prioritaire', 'Accompagnement croissance'], action: 'Je demande mon accès' },
];

type Creation = { id: string; title: string; price: number; from: boolean; line: string; action: string; structure: string; explain: string; pieces: string };
const CREATIONS: Creation[] = [
  { id: 'ei', title: 'Entreprise individuelle', price: SERVICES_2027.FORM_EI.amount, from: false, line: 'Je démarre seul.', action: 'Calculer mon budget', structure: 'EI', explain: 'Tu exerces en ton nom : formalités légères, pas de capital, tes biens personnels ne sont pas séparés.', pieces: 'Pièce d’identité, adresse de l’activité, activité exercée.' },
  { id: 'sarl', title: 'SARL ou SARLU', price: SERVICES_2027.FORM_SARL.amount, from: true, line: 'Je structure mon activité.', action: 'Estimer mon dossier', structure: 'SARLU', explain: 'Société à responsabilité limitée, seul ou à plusieurs : tu es engagé à hauteur de tes apports.', pieces: 'Pièces d’identité, siège (bail ou domiciliation), capital, gérant.' },
  { id: 'sas', title: 'SAS ou SASU', price: SERVICES_2027.FORM_SAS.amount, from: true, line: 'Je prépare ma société.', action: 'Comparer les formes', structure: 'SASU', explain: 'Société par actions aux statuts souples, adaptée pour accueillir des investisseurs.', pieces: 'Pièces d’identité, siège, capital, président et statuts.' },
  { id: 'osc', title: 'Association et OSC', price: SERVICES_2027.FORM_ASSOC.amount, from: true, line: 'Je constitue mon organisation.', action: 'Choisir ma catégorie', structure: 'ASSOCIATION', explain: 'Association, ONG, fondation ou autre organisation sans but lucratif : douze catégories, chacune avec son minimum.', pieces: 'Statuts, procès-verbal de l’assemblée, listes des membres et des dirigeants.' },
];
const OSC_PRICES: [string, number][] = [
  ['Association nationale', 200_000], ['ONG nationale', 300_000], ['Représentation étrangère', 500_000], ['Organisation cultuelle exclusive', 250_000], ['Organisation cultuelle mixte', 300_000], ['Congrégation', 350_000], ['Réseau d’OSC', 300_000], ['Fédération d’OSC', 350_000], ['Plateforme', 300_000], ['Confédération', 450_000], ['Fondation d’utilité publique', 600_000], ['Fondation d’entreprise', 500_000],
];
const SERVICE_LABELS: Record<keyof typeof SERVICES_2027, string> = {
  FORM_EI: 'Entreprise individuelle', FORM_SARL: 'SARL / SARLU', FORM_SAS: 'SAS / SASU', FORM_GIE: 'GIE (groupement d’intérêt économique)',
  FORM_COOP: 'Société coopérative', FORM_ASSOC: 'Association, ONG, fondation', FORM_SA: 'SA (société anonyme)', FORM_BRANCH: 'Succursale',
  FORM_FOREIGN: 'Filiale d’une société étrangère', MOD_SIMPLE: 'Modification simple', MOD_COMPLEX: 'Modification complexe',
};
const MILESTONES = ['Je remplis mes informations', 'LEGALIS AFRICA vérifie mon dossier', 'Le dossier est déposé', 'Je reçois mes documents officiels'];

const DEMOS = [
  { id: 'create', tab: 'Créer', promise: 'Passe de ton idée à ton entreprise.', lines: [['Forme choisie', 'SARLU'], ['Pièces préparées', 'Statuts, formulaires, liste des pièces'], ['Honoraires', 'À partir de 35 000 FCFA']], cta: 'Ouvrir le simulateur', href: '/simulateur' },
  { id: 'manage', tab: 'Gérer', promise: 'Sais combien tu gagnes et combien tu dépenses.', lines: [['Facture F-001 (exemple)', '+ 45 000 FCFA'], ['Dépense transport (exemple)', '− 5 000 FCFA'], ['Solde', '40 000 FCFA']], cta: 'Comparer les abonnements', href: '#abonnements' },
  { id: 'secure', tab: 'Sécuriser', promise: 'Anticipe tes obligations.', lines: [['Contrat de bail (exemple)', 'Échéance dans 30 jours'], ['Rappel', 'Avant la date prévue']], cta: 'Vérifier le droit associé', href: '#comparer' },
  { id: 'grow', tab: 'Développer', promise: 'Prépare ta demande de financement.', lines: [['Relevé d’activité', 'Prêt'], ['Certificat d’immatriculation', 'Prêt'], ['Prévisionnel', 'À faire']], cta: 'Vérifier le droit associé', href: '#comparer' },
];

// Effective module rights (payments.ts PLAN_MODULES): no « Voir accès » placeholder.
const COMPARE: [string, string, string, string, string][] = [
  ['Simuler mon projet', 'Oui', 'Oui', 'Oui', 'Oui'],
  ['Facturer et suivre la caisse', 'Non', 'Inclus', 'Inclus', 'Inclus'],
  ['Calendrier fiscal', 'Non', 'Inclus', 'Inclus', 'Inclus'],
  ['Contrats et registres', 'Non', 'Non', 'Inclus', 'Inclus'],
  ['Dossier de financement', 'Non', 'Non', 'Inclus', 'Inclus'],
  ['Support prioritaire', 'Non', 'Non', 'Non', 'Sur demande'],
  ['Souscrire', 'Gratuit', 'En ligne', 'En ligne', 'Sur demande'],
];

const FAQ: [string, string][] = [
  ['La création est-elle comprise ?', 'Les honoraires de création sont payés séparément, sauf pack précisant explicitement leur inclusion.'],
  ['Quels frais restent à payer ?', 'Ouvre le détail du budget pour distinguer les honoraires, les frais officiels et les autres dépenses.'],
  ['Puis-je payer avec Wave ?', 'Le bouton apparaît quand le dossier est prêt et que Wave est disponible. Le montant exact est affiché avant confirmation.'],
  ['Mon compte sera-t-il débité à nouveau ?', 'Tu renouvelles toi-même ton abonnement. Aucun prélèvement automatique.'],
  ['Je suis débité sans confirmation.', 'Ne repaie pas. Ouvre « Mon abonnement », touche « Vérifier mon paiement » et contacte-nous avec la référence si nécessaire.'],
];

/** In-page link that also moves keyboard focus to the section title. */
const jump = (id: string) => (e: MouseEvent) => {
  const target = document.getElementById(`${id}-title`);
  if (!target) return;
  e.preventDefault();
  history.replaceState(null, '', `#${id}`);
  target.scrollIntoView({ block: 'start' });
  target.focus({ preventScroll: true });
};

function Offers() {
  useLangRefresh();
  // « Au mois » first; a duration already chosen on this device stays selected.
  const [period, setPeriod] = useState<OfferPeriod>('monthly');
  const [selected, setSelected] = useState<Tier2027 | null>(null);
  const [guide, setGuide] = useState(false);
  const [org, setOrg] = useState<'GROUP' | 'INSTITUTION'>('GROUP');
  const [demo, setDemo] = useState('create');
  const [columns, setColumns] = useState<[number, number]>([1, 2]);
  const [youth, setYouth] = useState(false);
  const signedIn = useSignedIn();
  useEffect(() => {
    const kept = readOfferChoice();
    if (kept) { setPeriod(kept.period); if (kept.tier) setSelected(kept.tier); }
    void getYouthOfferOpen().then(r => setYouth(r.open)).catch(() => setYouth(false));
  }, []);
  const remember = (tier: Tier2027 | null, next: OfferPeriod) => saveOfferChoice({ tier: tier === 'TPE' || tier === 'PME' ? tier : null, period: next, open: readOfferChoice()?.open ?? false });
  const choosePeriod = (next: OfferPeriod) => { setPeriod(next); remember(selected, next); };
  const select = (tier: Tier2027) => { setSelected(tier); remember(tier, period); };
  const country = usePublicCountry();
  const [rates, setRates] = useState<Rates | null>(null);
  useEffect(() => {
    const pack = countryPack(country);
    if (pack && !FIXED_PEGS_PER_EUR[pack.currency] && pack.currency !== 'XOF' && pack.currency !== 'XAF') void getRates().then(r => setRates(r ?? RATES_UNAVAILABLE)).catch(() => setRates(RATES_UNAVAILABLE));
  }, [country]);
  const currency = countryPack(country)?.currency ?? 'XOF';
  const isCfa = currency === 'XOF' || currency === 'XAF';
  const money = (n: number) => isCfa ? `${n.toLocaleString('fr-FR')} FCFA` : localTariff(country, n, appLang(), rates);
  const signup = `/pays/${country.toLowerCase()}?mode=signup`;
  const request = (name: string) => `${COMPANY.whatsapp}?text=${encodeURIComponent(`Bonjour, je souhaite l’offre ${name} de SANKOFA ONE.`)}`;

  const cardAction = (c: Card) => c.tier === 'FREE' ? <a className="c5-btn small" href={signup}>{L(c.action)}</a>
    : c.tier === 'TPE' || c.tier === 'PME' ? <a className="c5-btn small" href={offerSignupHref(c.tier, period)} onClick={() => select(c.tier)}>{L(c.action)}</a>
    : <a className="c5-btn small secondary" href={request(c.name)} target="_blank" rel="noopener">{L(c.action)}</a>;

  const recommended: Tier2027 = selected === 'TPE' || selected === 'BUSINESS_PRO' ? selected : 'PME';
  const chosenCard = CARDS.find(c => c.tier === selected);
  const selectedPrice = chosenCard ? (chosenCard.tier === 'TPE' || chosenCard.tier === 'PME' ? offerPrice(chosenCard.tier, period)! : OFFERS_2027[chosenCard.tier].monthly) : null;
  const onGuide = (r: GuideResult) => {
    setGuide(false);
    const to = r.kind === 'CREATE' || r.kind === 'OSC' ? 'creer' : r.kind === 'GROUP' ? 'sur-mesure' : 'abonnements';
    if (r.kind === 'TPE' || r.kind === 'PME') select(r.kind);
    if (r.kind === 'PRO') select('BUSINESS_PRO');
    if (r.kind === 'GROUP') setOrg('GROUP');
    setTimeout(() => { const t = document.getElementById(`${to}-title`); t?.scrollIntoView({ block: 'start' }); t?.focus({ preventScroll: true }); }, 0);
  };
  const demoShown = DEMOS.find(d => d.id === demo) ?? DEMOS[0]!;

  return <PublicShell active="offers"><div className="tutorial-page offers-page">
    <header className="offers-hero">
      <h1>{L('Ton ambition mérite les bons outils.')}</h1>
      <p>{L('De la création de ton entreprise à ta demande de financement, choisis ce dont tu as besoin aujourd’hui.')}</p>
      <ul className="offers-modules">{['Créer', 'Gérer', 'Sécuriser', 'Développer'].map(m => <li key={m}>{L(m)}</li>)}</ul>
      <div className="offers-needs">
        <a className="offers-need" href="#creer" onClick={jump('creer')}>{L('Je crée mon entreprise')}</a>
        <a className="offers-need" href="#abonnements" onClick={jump('abonnements')}>{L('Je gère mon entreprise')}</a>
      </div>
      <p className="offers-hero-links">
        <button type="button" className="c5-link" aria-expanded={guide} onClick={() => setGuide(v => !v)}>{L('Aide-moi à choisir mon offre')}</button>
        <a className="c5-link" href="#services" onClick={jump('services')}>{L('Voir les services à la carte')}</a>
      </p>
      <p className="offers-hero-price"><strong>{L('Entreprise individuelle')}</strong> · {money(SERVICES_2027.FORM_EI.amount)} {L('hors frais officiels')} · <a className="c5-link" href="/simulateur">{L('Calculer mon budget')}</a></p>
    </header>

    {guide && <OfferGuide onClose={() => setGuide(false)} onResult={onGuide} />}

    <section className="offers-section" aria-labelledby="creer-title" id="creer">
      <h2 id="creer-title" tabIndex={-1}>{L('Deviens officiellement entrepreneur')}</h2>
      <p>{L('La création se paie une seule fois, à part de l’abonnement.')}</p>
      <div className="offers-cards">
        {CREATIONS.map(c => <article key={c.id} className="c5-card">
          <h3>{L(c.title)}</h3>
          <p className="offers-price">{c.from ? `${L('À partir de')} ` : ''}{money(c.price)}</p>
          <p>{L(c.line)}</p>
          <details><summary>{L('Comprendre')}</summary><p>{L(c.explain)}</p><p><strong>{L('Pièces attendues')} :</strong> {L(c.pieces)}</p>
            {c.id === 'osc' && <ul className="offers-osc">{OSC_PRICES.map(([name, price]) => <li key={name}><span>{L(name)}</span><b>{money(price)}</b></li>)}</ul>}
          </details>
          <div className="c5-card-foot">
            {c.id === 'osc' ? <a className="c5-btn small" href={`/osc?pays=${country}`}>{L(c.action)}</a> : <a className="c5-btn small" href="/simulateur">{L(c.action)}</a>}
            <a className="c5-btn small secondary" href={`${signup}&structure=${c.structure}#acces`}>{L('Commencer')}</a>
          </div>
        </article>)}
        <article className="c5-card">
          <h3>{L('Autre forme')}</h3>
          <p>{L('Coopérative, GIE, SA, succursale, modifications…')}</p>
          <details><summary>{L('Voir la liste complète')}</summary>
            <ul className="offers-osc">{(Object.keys(SERVICES_2027) as (keyof typeof SERVICES_2027)[]).map(k => { const sv = SERVICES_2027[k]; return <li key={k}><span>{L(SERVICE_LABELS[k])}</span><b>{sv.from ? `${L('À partir de')} ` : ''}{money(sv.amount)}</b></li>; })}</ul>
            <p>{L('SCI et toute forme sans prix publié : sur devis.')}</p>
          </details>
          <div className="c5-card-foot"><a className="c5-btn small secondary" href="/simulateur">{L('Je trouve ma forme d’entreprise')}</a></div>
        </article>
      </div>
      <p className="tutorial-meta">{L('Honoraires, frais officiels, capital, déplacements et frais de tiers sont montrés séparément. Aucune option payante n’est cochée d’avance.')}</p>
      <ol className="offers-milestones">{MILESTONES.map(m => <li key={m}>{L(m)}</li>)}</ol>
      <p className="tutorial-meta">{L('Le paiement confirme ta commande. Seule la preuve officielle confirme l’immatriculation.')}</p>
    </section>

    <section className="offers-section" aria-labelledby="abonnements-title" id="abonnements">
      <h2 id="abonnements-title" tabIndex={-1}>{L('Gère ton activité')}</h2>
      <div className="c5-actions" role="group" aria-label={L('Durée')}>
        <button type="button" className={`c5-btn small ${period === 'monthly' ? '' : 'secondary'}`} aria-pressed={period === 'monthly'} onClick={() => choosePeriod('monthly')}>{L('Au mois')}</button>
        <button type="button" className={`c5-btn small ${period === 'annual' ? '' : 'secondary'}`} aria-pressed={period === 'annual'} onClick={() => choosePeriod('annual')}>{L('À l’année')} <span className="annual-deal-badge">{L('2 mois offerts')}</span></button>
      </div>
      <div className="offers-cards offers-plans">
        {CARDS.map(c => {
          const monthly = OFFERS_2027[c.tier].monthly ?? 0;
          const yearly = period === 'annual' && (c.tier === 'TPE' || c.tier === 'PME');
          const price = yearly ? offerPrice(c.tier, 'annual')! : monthly;
          return <article key={c.tier} className={`c5-card c5-plan${selected === c.tier ? ' offers-selected' : ''}`}>
            {recommended === c.tier && <span className="offers-reco">{L(c.tier === 'PME' ? 'Recommandée pour les PME' : 'Recommandée pour toi')}</span>}
            <label className="offers-pick"><input type="radio" name="offer-pick" checked={selected === c.tier} onChange={() => select(c.tier)} /><strong>{L(c.name)}</strong></label>
            <p>{L(c.pitch)}</p>
            <p className="offers-price">{money(price)}{c.tier !== 'FREE' && <small> {yearly ? L('/ an') : L('/ mois')}</small>}</p>
            <p className="offers-sub">{c.tier === 'FREE' ? L('Accès gratuit') : yearly
              ? <>{L('360 jours')} · {L('économie')} {money(monthly * 12 - price)} · ≈ {money(Math.round(price / 12))} {L('/ mois')}</>
              : <>{L('pour 30 jours')} · ≈ {money(Math.round(monthly / 30))} {L('par jour')}{period === 'annual' && <> · {L('au mois seulement')}</>}</>}</p>
            <ul>{c.features.map(f => <li key={f}><Check size={14} />{L(f)}</li>)}</ul>
            <div className="c5-card-foot">{cardAction(c)}</div>
          </article>;
        })}
      </div>
      <p className="tutorial-meta">{L('Aucun prélèvement automatique : tu renouvelles quand tu veux. Les outils s’ouvrent quand ton entreprise est immatriculée et ton abonnement payé.')}</p>
      <p>{L('Groupe de sociétés ou institution ?')} <a className="c5-link" href="#sur-mesure" onClick={jump('sur-mesure')}>{L('Demander un devis')}</a></p>
    </section>

    {youth && country === 'CI' && <section className="offers-youth" aria-labelledby="jeunes-title" id="jeunes">
      <h2 id="jeunes-title" tabIndex={-1}>{L('Jeune aujourd’hui. Entrepreneur dès maintenant.')}</h2>
      <p>{L('– 50 % sur la création, les abonnements TPE et PME et la modification d’entreprise, avec une Carte Jeunes vérifiée.')}</p>
      <table><thead><tr><th>{L('Exemples')}</th><th>{L('Prix normal')}</th><th>{L('Avec la carte')}</th></tr></thead><tbody>
        {([['Création EI', 20_000], ['Essentiel • mois', 5_000], ['Business • mois', 15_000]] as [string, number][]).map(([n, p]) => <tr key={n}><td>{L(n)}</td><td>{money(p)}</td><td><b>{money(p / 2)}</b></td></tr>)}
      </tbody></table>
      <p className="tutorial-meta">{L('Frais officiels exclus. Pour les associations et les devis, la remise est examinée par l’équipe.')}</p>
      <a className="c5-btn small" href="/partenaires">{L('Vérifier mon éligibilité')}</a>
    </section>}

    <section className="offers-section" aria-labelledby="modules-title" id="modules">
      <h2 id="modules-title" tabIndex={-1}>{L('Les quatre modules')}</h2>
      <div className="offers-tabs" role="tablist" aria-label={L('Les quatre modules')}>{DEMOS.map(d => <button key={d.id} type="button" role="tab" id={`demo-tab-${d.id}`} aria-selected={demo === d.id} aria-controls="demo-panel" className={demo === d.id ? 'on' : ''} onClick={() => setDemo(d.id)}>{L(d.tab)}</button>)}</div>
      <div role="tabpanel" id="demo-panel" aria-labelledby={`demo-tab-${demoShown.id}`} className="offers-demo">
        <h3>{L(demoShown.promise)}</h3>
        <dl>{demoShown.lines.map(([k, v]) => <div key={k}><dt>{L(k!)}</dt><dd>{L(v!)}</dd></div>)}</dl>
        {demoShown.id === 'grow' && <p className="tutorial-meta">{L('Aucune promesse de financement.')}</p>}
        <p className="tutorial-meta">{L('Exemple fictif : aucune donnée de client, aucune vraie facture ni vrai dossier.')}{country !== 'CI' ? ` ${L('Selon ton pays, certaines fonctions sont encore en préparation.')}` : ''}</p>
        <a className="c5-btn small secondary" href={demoShown.href} onClick={demoShown.href.startsWith('#') ? jump(demoShown.href.slice(1)) : undefined}>{L(demoShown.cta)}</a>
      </div>
    </section>

    <section className="offers-section" aria-labelledby="services-title" id="services">
      <h2 id="services-title" tabIndex={-1}>{L('Services à la carte')}</h2>
      <ServicesSearch country={country} money={money} />
    </section>

    <section className="offers-section" aria-labelledby="comparer-title" id="comparer">
      <h2 id="comparer-title" tabIndex={-1}>{L('Comparer les offres')}</h2>
      <div className="offers-compare-pick">{[0, 1].map(i => <label key={i} className="c5-field">{i === 0 ? L('Première offre') : L('Deuxième offre')}<select value={columns[i]} onChange={e => setColumns(c => i === 0 ? [Number(e.target.value), c[1]] : [c[0], Number(e.target.value)])}>{CARDS.map((c, j) => <option key={c.tier} value={j}>{L(c.short)}</option>)}</select></label>)}</div>
      <table className="offers-compare">
        <thead><tr><th scope="col">{L('Besoin')}</th>{CARDS.map((c, j) => <th key={c.tier} scope="col" className={columns.includes(j) ? '' : 'offers-col-off'}>{L(c.short)}</th>)}</tr></thead>
        <tbody>{COMPARE.map(([need, ...values]) => <tr key={need}><th scope="row">{L(need)}</th>{values.map((v, j) => <td key={j} className={columns.includes(j) ? '' : 'offers-col-off'}>{L(v)}</td>)}</tr>)}</tbody>
      </table>
    </section>

    <section className="offers-section" aria-labelledby="sur-mesure-title" id="sur-mesure">
      <h2 id="sur-mesure-title" tabIndex={-1}>{L('Offres sur mesure')}</h2>
      <p>{L('Groupe : à partir de')} {money(OFFERS_2027.ENTERPRISE.monthly!)} {L('/ mois')}. {L('Institution : sur devis.')}</p>
      <div className="c5-actions" role="group" aria-label={L('Type de demande')}>
        <button type="button" className={`c5-btn small ${org === 'GROUP' ? '' : 'secondary'}`} aria-pressed={org === 'GROUP'} onClick={() => setOrg('GROUP')}>{L('Groupe')}</button>
        <button type="button" className={`c5-btn small ${org === 'INSTITUTION' ? '' : 'secondary'}`} aria-pressed={org === 'INSTITUTION'} onClick={() => setOrg('INSTITUTION')}>{L('Institution')}</button>
      </div>
      <OrgQuoteForm key={org} kind={org} country={country} />
    </section>

    <section className="offers-section" aria-labelledby="paiement-title" id="paiement">
      <h2 id="paiement-title" tabIndex={-1}>{L('Paiement et assistance')}</h2>
      <p>{L('Tu paies par Wave ou Mobile Money, selon la disponibilité. Le montant exact s’affiche avant que tu confirmes, et son état apparaît dans « Mon abonnement ».')}</p>
      {waveLine(country, appLang()) && <p className="offers-wave"><strong>{waveLine(country, appLang())}</strong></p>}
      <p>{L('LEGALIS AFRICA, cabinet d’accompagnement juridique, fiscal et comptable, suit ton dossier.')}</p>
      <a className="c5-btn small secondary" href={COMPANY.whatsapp} target="_blank" rel="noopener"><MessageCircle size={16} /> {L('Aide sur WhatsApp')}</a>
    </section>

    <section className="offers-section" aria-labelledby="faq-title" id="faq">
      <h2 id="faq-title" tabIndex={-1}>{L('Questions fréquentes')}</h2>
      {FAQ.map(([q, a]) => <details key={q} className="offers-faq"><summary>{L(q)}</summary><p>{L(a)}</p></details>)}
    </section>

    <section className="offers-final" aria-labelledby="fin-title">
      <h2 id="fin-title">{L('Tu as le talent. Nous avons les outils.')}</h2>
      <p>{L('Toute la vie de ton entreprise, dans ta poche.')}</p>
      <a className="c5-btn" href={signedIn ? '/?espace=1' : signup}>{L(signedIn ? 'Reprendre mon dossier' : 'Je commence maintenant')}</a>
      <a className="c5-link" href={COMPANY.whatsapp} target="_blank" rel="noopener">{L('Nous écrire sur WhatsApp')}</a>
    </section>
    <p className="tutorial-meta">{L('Déjà client ? Ton prix et tes jours payés ne changent pas. Rien n’est prélevé sans ton paiement.')} <a href="/cgv">{L('Conditions générales de vente')}</a></p>
    {!isCfa && <p className="tutorial-meta">{L('Prix affichés dans ta monnaie')} ({currency}) · {FIXED_PEGS_PER_EUR[currency] ? L('Taux fixe officiel') : L('Taux du jour indicatif')}</p>}

    <div className="offers-bar">
      {!chosenCard ? <button type="button" className="c5-btn" onClick={() => { setGuide(true); setTimeout(() => document.getElementById('offers-guide-title')?.scrollIntoView({ block: 'center' }), 0); }}>{L('Aide-moi à choisir')}</button> : <>
        <span><b>{L(chosenCard.name)}</b><small>{chosenCard.tier === 'FREE' ? L('Accès gratuit') : `${money(selectedPrice!)} ${period === 'annual' && (chosenCard.tier === 'TPE' || chosenCard.tier === 'PME') ? L('/ an') : L('/ mois')}`}</small></span>
        {chosenCard.tier === 'TPE' || chosenCard.tier === 'PME'
          ? <a className="c5-btn" href={offerSignupHref(chosenCard.tier, period)}>{L('Choisir')} {L(chosenCard.short)} • {money(selectedPrice!)}</a>
          : cardAction(chosenCard)}
      </>}
    </div>
  </div></PublicShell>;
}
