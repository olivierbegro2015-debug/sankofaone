import { useLangRefresh } from '@/one/useUiLang';
import { createFileRoute } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, Check, ClipboardList, Landmark, MessageCircle, Stamp } from 'lucide-react';
import { L, localCountryName } from '@/one/appI18n';
import { countryName } from '@/one/countries';
import { PublicShell, usePublicCountry } from '@/one/v5/PublicShell';
import { CountryFlag } from '@/one/v5/Shell';
import { DIGITAL_LABEL, deskStructures, digitalDesk } from '@/one/digitalDesk';
import { deskAgencies } from '@/one/partnerProfessions';
import '@/one/v5/digitalTerms';

export const Route = createFileRoute('/guichet-numerique')({
  head: () => ({ meta: [
    { title: 'Guichet numérique des agences de formalisation · Sankofa One' },
    { name: 'description', content: 'Agences de formalisation et de développement des PME : formalise ou préformalise les entrepreneurs du secteur informel avec Sankofa One, pays par pays.' },
    { property: 'og:title', content: 'Le guichet numérique de Sankofa One pour les agences' },
    { property: 'og:description', content: 'Tes agents font tout pour l’entrepreneur, jusqu’à la création de son entreprise.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: DigitalDeskPage,
});

const MODES = [
  { icon: ClipboardList, title: 'Préformaliser', text: 'L’entrepreneur vient au guichet. Ton agent l’inscrit et prépare son dossier pour lui.' },
  { icon: Stamp, title: 'Formaliser', text: 'Ton agent va jusqu’au bout : paiement au guichet, signature sur papier, dépôt et preuve officielle.' },
];
const TOOLS = [
  'Un espace réservé à tes agents, avec seulement le guichet',
  'Chaque agent suit ses dossiers ; le responsable voit tout',
  'Paiement encaissé au guichet, avec un reçu',
  'Signature des actes sur papier, scan envoyé en un clic',
  'À la fin, l’entrepreneur reçoit ses documents et récupère son entreprise',
];
const STEPS = [
  'L’agence crée son compte et signe sa convention en ligne',
  'Legalis Africa vérifie et ouvre son espace',
  'Le responsable donne l’accès à ses agents',
  'L’agent fait tout pour l’entrepreneur, qui signe sur papier au guichet',
  'L’agent suit le dossier jusqu’à la création, puis remet l’entreprise',
];

const name = (code: string) => localCountryName(code, countryName(code));

/** One digital desk per country, opened from its country page (?pays=). Côte d'Ivoire: GUDE-PME and CEPICI. */
function DigitalDeskPage() {
  useLangRefresh();
  const country = usePublicCountry();
  const ci = country === 'CI';
  const desk = digitalDesk(country);
  const structures = deskStructures(country);
  // Côte d'Ivoire: the GUDE-PME and the CEPICI each open their own desk.
  const joins = deskAgencies(country).map(p => ({ href: `/partenaires?profession=${p}&pays=${country.toLowerCase()}`, label: p === 'gude_pme' ? 'Le GUDE-PME ouvre son espace' : p === 'cepici' ? 'Le CEPICI ouvre son espace' : 'Mon agence ouvre son espace' }));
  const page = `/pays/${country.toLowerCase()}`;
  return <PublicShell active="digital">
    <section className="pg-hero">
      <a className="dd-back" href={page}><ArrowLeft size={15} /> {name(country)}</a>
      <p className="c5-eyebrow"><CountryFlag code={country} className="dd-flag" /> {L('Guichet numérique')} · {name(country)}</p>
      <h1>{ci ? <>{L('Le guichet du')} <em>GUDE-PME</em> {L('et du')} <em>CEPICI</em></> : <>{L('Le guichet des')} <em>{L('agences de formalisation')}</em></>}</h1>
      <p>{L(ci ? 'Le GUDE-PME utilise Sankofa One pour préformaliser ou formaliser les entrepreneurs et le secteur informel.' : 'Les agences de formalisation et de développement des PME utilisent Sankofa One pour préformaliser ou formaliser les entrepreneurs et le secteur informel.')}</p>
      <div className="v31-hero-actions">
        {joins.map(j => <a key={j.href} className="v31-cta" href={j.href}>{L(j.label)} <ArrowRight size={18} /></a>)}
      </div>
    </section>

    <div className="pg-two">{MODES.map(m => <section key={m.title} className="c5-panel">
      <h2 className="c5-panel-title"><m.icon size={18} /> {L(m.title)}</h2>
      <p className="c5-note">{L(m.text)}</p>
    </section>)}</div>

    <section className="c5-panel">
      <h2 className="c5-panel-title"><MessageCircle size={18} /> {L('Ce que fait l’agence')}</h2>
      <ul className="pg-list">{TOOLS.map(x => <li key={x}><Check size={15} />{L(x)}</li>)}</ul>
    </section>

    <section className="c5-panel">
      <h2 className="c5-panel-title"><ArrowRight size={18} /> {L('Comment ça marche')}</h2>
      <ol className="pg-timeline">{STEPS.map((s, k) => <li key={s}><span className="pg-date">{k + 1}</span><div><strong>{L(s)}</strong></div></li>)}</ol>
      <div className="c5-actions">
        {joins.map(j => <a key={j.href} className="c5-btn" href={j.href}>{L(j.label)} →</a>)}
      </div>
    </section>

    <section className="c5-panel">
      <h2 className="c5-panel-title"><Landmark size={18} /> {L(structures.length > 1 ? 'Les structures officielles' : 'La structure officielle')}</h2>
      {structures.length ? <ul className="dd-list">{structures.map(x => <li key={x.name} className="dd-country">
        <CountryFlag code={country} className="dd-flag" />
        <div><strong>{L(x.name)}</strong><span>{L(x.role)}</span><a href={x.url} target="_blank" rel="noopener noreferrer">{new URL(x.url).hostname} ↗</a></div>
      </li>)}</ul> : <p className="c5-note">{L('Structure à confirmer dans ce pays.')}</p>}
      {desk && !ci && <div className="c5-row"><span>{L('Création en ligne')}</span><span className={`c5-badge${desk.level === 'online' ? '' : ' warm'}`}>{L(DIGITAL_LABEL[desk.level])}</span></div>}
      {!ci && <div className="c5-actions"><a className="c5-btn secondary" href={`/partenaires?profession=administration&pays=${country.toLowerCase()}`}>{L('Tu représentes l’État ? Proposer une convention')} →</a></div>}
    </section>

    <p className="c5-note dd-source">{L('Sankofa One prépare et suit les dossiers. Il n’agit jamais au nom de l’agence ou de l’État, et seule l’administration délivre les documents officiels.')}</p>
  </PublicShell>;
}
