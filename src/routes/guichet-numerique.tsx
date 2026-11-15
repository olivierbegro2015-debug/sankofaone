import { createFileRoute } from '@tanstack/react-router';
import { ArrowRight, Building2, Check, Landmark, Users } from 'lucide-react';
import { L, localCountryName } from '@/one/appI18n';
import { countryName } from '@/one/countries';
import { PublicShell } from '@/one/v5/PublicShell';
import { CountryFlag } from '@/one/v5/Shell';
import { DIGITAL_DESK, codesByLevel } from '@/one/digitalDesk';
import '@/one/v5/digitalTerms';

export const Route = createFileRoute('/guichet-numerique')({
  head: () => ({ meta: [
    { title: 'Guichet numérique de création d’entreprise · Sankofa One' },
    { name: 'description', content: 'Les pays africains où l’on ne peut pas encore créer son entreprise en ligne, et comment Sankofa One peut devenir leur guichet numérique avec l’accord de l’État.' },
    { property: 'og:title', content: 'Sankofa One, le guichet numérique pour créer son entreprise' },
    { property: 'og:description', content: '9 pays africains sans création d’entreprise en ligne, 30 en partie seulement : Sankofa One propose aux États un guichet numérique complet.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: DigitalDeskPage,
});

const FOR_PEOPLE = [
  'Tu peux préparer ton dossier sur ton téléphone, facilement et rapidement.',
  'La pièce d’identité est lue automatiquement',
  'Les statuts et documents sont préparés pour toi',
  'Signature électronique et paiement Mobile Money',
  'Le suivi du dossier en ligne, étape par étape',
  'Un assistant qui explique tout dans la langue du pays',
];
const FOR_STATE = [
  'Les dossiers arrivent complets et vérifiés',
  'Un espace réservé aux agents, limité à leur pays',
  'L’administration valide et délivre seule les documents officiels',
  'Chaque action est enregistrée et vérifiable',
  'Des chiffres en temps réel : dossiers, délais, secteurs',
  'Le dépôt en dossier papier reste possible au guichet',
];
const STEPS = [
  'Une convention est signée avec l’État',
  'Sankofa One ouvre l’espace des agents',
  'Les habitants déposent leur dossier en ligne',
  'L’administration valide et délivre les documents',
  'Le document officiel arrive dans le coffre de l’entrepreneur',
];

const name = (code: string) => localCountryName(code, countryName(code));

function CountryRow({ code }: { code: string }) {
  const d = DIGITAL_DESK[code]!;
  return <li className="dd-country">
    <CountryFlag code={code} className="dd-flag" />
    <div><strong>{name(code)}</strong><span>{L(d.note)}</span><a href={d.url} target="_blank" rel="noopener noreferrer">{new URL(d.url).hostname} ↗</a></div>
  </li>;
}

function DigitalDeskPage() {
  const none = codesByLevel('none'), partial = codesByLevel('partial'), online = codesByLevel('online');
  return <PublicShell active="digital">
    <section className="pg-hero">
      <p className="c5-eyebrow">{L('Sankofa One pour les États')}</p>
      <h1>{L('Le guichet numérique pour')} <em>{L('créer son entreprise')}</em></h1>
      <p>{L('Dans beaucoup de pays africains, on ne peut pas encore créer son entreprise en ligne. Sankofa One peut devenir ce guichet numérique, avec l’accord de l’État.')}</p>
      <ul className="pg-facts">
        <li><strong>{none.length}</strong><span>{L('pays sans création en ligne')}</span></li>
        <li><strong>{partial.length}</strong><span>{L('pays en partie en ligne')}</span></li>
        <li><strong>{online.length}</strong><span>{L('pays avec création en ligne')}</span></li>
      </ul>
      <div className="v31-hero-actions">
        <a className="v31-cta" href="/partenaires?profession=administration">{L('Proposer une convention')} <ArrowRight size={18} /></a>
        <a className="v31-cta secondary" href="/simulateur">{L('Simule gratuitement')} <ArrowRight size={18} /></a>
      </div>
    </section>

    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Pas encore de création en ligne')}</h2>
      <ul className="dd-list">{none.map(c => <CountryRow key={c} code={c} />)}</ul>
    </section>

    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('En partie en ligne')}</h2>
      <p className="c5-note">{L('Une partie se fait en ligne, mais il faut encore aller au guichet, déposer des papiers ou payer ailleurs.')}</p>
      <ul className="dd-list">{partial.map(c => <CountryRow key={c} code={c} />)}</ul>
    </section>

    <div className="pg-two">
      <section className="c5-panel"><h2 className="c5-panel-title"><Users size={18} /> {L('Pour les habitants')}</h2>
        <ul className="pg-list">{FOR_PEOPLE.map(x => <li key={x}><Check size={15} />{L(x)}</li>)}</ul></section>
      <section className="c5-panel"><h2 className="c5-panel-title"><Landmark size={18} /> {L('Pour l’administration')}</h2>
        <ul className="pg-list">{FOR_STATE.map(x => <li key={x}><Check size={15} />{L(x)}</li>)}</ul></section>
    </div>

    <section className="c5-panel">
      <h2 className="c5-panel-title"><Building2 size={18} /> {L('Comment ça marche')}</h2>
      <ol className="pg-timeline">{STEPS.map((s, k) => <li key={s}><span className="pg-date">{k + 1}</span><div><strong>{L(s)}</strong></div></li>)}</ol>
      <div className="c5-actions"><a className="c5-btn" href="/partenaires?profession=administration">{L('Proposer une convention')} →</a></div>
    </section>

    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Pays avec création en ligne')}</h2>
      <p className="c5-note">{L('Dans ces pays, Sankofa One prépare ton dossier et suit ta demande sur le portail de l’État.')}</p>
      <div className="pg-chips">{online.map(c => <span key={c}>{name(c)}</span>)}</div>
    </section>

    <p className="c5-note dd-source">{L('Relevé du 15 novembre 2026 sur les sites officiels des États. Sankofa One ne remplace pas le guichet de l’État : il devient guichet officiel seulement avec un acte écrit de l’autorité.')}</p>
  </PublicShell>;
}
