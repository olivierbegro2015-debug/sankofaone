import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { ArrowRight, Building2, Check, Landmark, Users } from 'lucide-react';
import { L, localCountryName } from '@/one/appI18n';
import { countryName } from '@/one/countries';
import { PublicShell, usePublicCountry } from '@/one/v5/PublicShell';
import { CountrySearchSelect } from '@/one/CountrySearchSelect';
import { CountryFlag } from '@/one/v5/Shell';
import { DIGITAL_LABEL, DIGITAL_STATE, SANKOFA_ROLE, deskStructures, digitalDesk } from '@/one/digitalDesk';
import '@/one/v5/digitalTerms';

export const Route = createFileRoute('/guichet-numerique')({
  head: () => ({ meta: [
    { title: 'Guichet numérique de création d’entreprise · Sankofa One' },
    { name: 'description', content: 'Pays par pays : les structures officielles de création d’entreprise, où en est le numérique et ce que Sankofa One fait pour toi.' },
    { property: 'og:title', content: 'Sankofa One, le guichet numérique pour créer son entreprise' },
    { property: 'og:description', content: 'Pour chaque pays africain : les structures officielles, la création en ligne et l’aide de Sankofa One.' },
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

function DigitalDeskPage() {
  const country = usePublicCountry();
  const navigate = useNavigate();
  const desk = digitalDesk(country);
  const structures = deskStructures(country);
  const level = desk?.level ?? 'none';
  const choose = (code: string) => {
    if (!code) return;
    try { sessionStorage.setItem('sankofa.country', code); } catch { /* ignore */ }
    void navigate({ to: '/guichet-numerique', search: { pays: code.toLowerCase() } as never, replace: true });
  };
  return <PublicShell active="digital">
    <section className="pg-hero">
      <p className="c5-eyebrow">{L('Guichet numérique')} · {name(country)}</p>
      <h1>{L('Créer son entreprise')}<br /><em>{name(country)}</em></h1>
      <p>{L(DIGITAL_STATE[level])}</p>
      <div className="dd-pick"><CountrySearchSelect kind="operating" label={L('Choisis un pays')} value={country} onChange={choose} /></div>
      <div className="v31-hero-actions">
        <a className="v31-cta" href={`/pays/${country.toLowerCase()}`}>{L('Je crée mon entreprise')} <ArrowRight size={18} /></a>
        <a className="v31-cta secondary" href="/simulateur">{L('Simule gratuitement')} <ArrowRight size={18} /></a>
      </div>
    </section>

    <section className="c5-panel">
      <h2 className="c5-panel-title"><Landmark size={18} /> {L('Les structures officielles')}</h2>
      {structures.length ? <ul className="dd-list">{structures.map(x => <li key={x.name} className="dd-country">
        <CountryFlag code={country} className="dd-flag" />
        <div><strong>{L(x.name)}</strong><span>{L(x.role)}</span><a href={x.url} target="_blank" rel="noopener noreferrer">{new URL(x.url).hostname} ↗</a></div>
      </li>)}</ul> : <p className="c5-note">{L('Structure à confirmer dans ce pays.')}</p>}
    </section>

    <section className="c5-panel">
      <h2 className="c5-panel-title"><Building2 size={18} /> {L('Où en est le numérique')}</h2>
      <div className="c5-row"><span>{L('Création en ligne')}</span><span className={`c5-badge${level === 'online' ? '' : ' warm'}`}>{L(DIGITAL_LABEL[level])}</span></div>
      {desk && <p className="c5-note">{L(desk.note)}</p>}
      <p className="c5-note"><strong>{L(SANKOFA_ROLE[level])}</strong></p>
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

    <p className="c5-note dd-source">{L('Relevé du 15 novembre 2026 sur les sites officiels des États. Sankofa One ne remplace pas le guichet de l’État : il devient guichet officiel seulement avec un acte écrit de l’autorité.')}</p>
  </PublicShell>;
}
