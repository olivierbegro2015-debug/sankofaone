// Accueil public réorganisé (cahier « Réorganisation UX/UI ») : trois parcours, suivi, confiance, disponibilité, partenaires,
// FAQ et assistance. Textes courts, traduits par L() (homeSections.strings.ts), couleurs du pays via les jetons --c5-*.
import { ArrowRight, BadgeCheck, Bell, FolderOpen, Handshake, HelpCircle, LifeBuoy, Mail, MapPinned, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { L } from '../appI18n';
import { COMPANY } from '../legal';
import { COUNTRIES } from '../countries';
import { serviceLevel, type ServiceTier } from '../serviceLevel';
import './homeSections.strings';
import './home.css';

/** Les trois parcours de l'accueil, chacun vers l'intention réelle du simulateur (pays dans l'adresse, langue gardée par pays). */
export const HOME_JOURNEYS = [
  { id: 'exerce', title: 'Formaliser mon activité', text: 'Boutique, atelier, service : tu as déjà une activité.' },
  { id: 'creer', title: 'Créer mon entreprise', text: 'Tu as un projet ou tu démarres.' },
  { id: 'enregistree', title: 'Gérer mon entreprise', text: 'Ton entreprise est déjà créée : ajoute-la pour bien la gérer.' },
] as const;
export const journeyHref = (country: string, id: string) => `/simulateur?country=${country}&intention=${id}`;

export function HomeJourneys({ country }: { country: string }) {
  return <section className="v31-intents" aria-labelledby="home-journeys">
    <h2 id="home-journeys">{L('Aujourd’hui, tu veux…')}</h2>
    <div className="v31-intent-grid">{HOME_JOURNEYS.map((j, k) => <a key={j.id} className={`v31-intent ${k === 0 ? 'main' : ''}`} href={journeyHref(country, j.id)}><strong>{L(j.title)}</strong><span>{L(j.text)}</span><ArrowRight size={18} aria-hidden /></a>)}</div>
  </section>;
}

/** Comment on suit son dossier : trois repères simples, vrais pour tous les pays. */
export function TrackingStrip() {
  const items: [typeof FolderOpen, string, string][] = [
    [FolderOpen, 'Mes dossiers', 'Chaque étape de ton dossier s’affiche, avec la prochaine chose à faire.'],
    [Bell, 'Alertes', 'Dans l’appli et par e-mail. Sur WhatsApp seulement si tu dis oui.'],
    [ShieldCheck, 'Preuve vérifiée', 'Un document n’est dit officiel qu’avec la preuve de l’autorité, contrôlée par l’équipe.'],
  ];
  return <ul className="home-track" aria-label={L('Suivre mon dossier')}>{items.map(([I, t, s]) => <li key={t}><span className="v31-block-icon"><I size={18} /></span><div><strong>{L(t)}</strong><small>{L(s)}</small></div></li>)}</ul>;
}

/** Éditeur identifiable (informations légales publiées), à côté du prix PAES. */
export function TrustProofs() {
  return <div className="home-proofs">
    <a className="home-proof" href="/mentions-legales"><BadgeCheck size={20} /><span><strong>{COMPANY.name}</strong><small>{L('Société inscrite au RCCM')} {COMPANY.rccm} · {L('Éditeur de Sankofa One')}</small></span></a>
    <a className="home-proof" href="/confidentialite"><ShieldCheck size={20} /><span><strong>{L('Tes données protégées')}</strong><small>{L('Politique de confidentialité publiée, coffre chiffré, accès contrôlés.')}</small></span></a>
  </div>;
}

const TIER_ORDER: ServiceTier[] = ['EXECUTION', 'ACCOMPAGNEMENT', 'INFORMATION'];
const TIER_TEXT: Record<ServiceTier, string> = { EXECUTION: 'Sankofa prépare et dépose ton dossier', ACCOMPAGNEMENT: 'Sankofa prépare ton dossier avec la liste officielle du pays', INFORMATION: 'Sankofa t’informe sur les démarches' };
/** Nombre de pays par niveau de service (règles de serviceLevel.ts), pays affiché mis en avant. */
export function serviceTierCounts(): Record<ServiceTier, number> {
  const out: Record<ServiceTier, number> = { EXECUTION: 0, ACCOMPAGNEMENT: 0, INFORMATION: 0 };
  for (const c of COUNTRIES) out[serviceLevel(c.code).tier]++;
  return out;
}
export function CountryAvailability({ country, countryName, onCountries }: { country: string; countryName: string; onCountries: () => void }) {
  const counts = serviceTierCounts();
  const mine = serviceLevel(country);
  return <section className="v31-block" aria-labelledby="home-availability">
    <h2 id="home-availability" className="v31-block-title"><span className="v31-block-icon"><MapPinned size={18} /></span>{L('Disponible dans')} {COUNTRIES.length} {L('pays africains')}</h2>
    <p className="home-mine">{countryName} : <b>{L(mine.label)}</b> · {L(TIER_TEXT[mine.tier])}</p>
    <ul className="home-tiers">{TIER_ORDER.map(t => <li key={t} className={t === mine.tier ? 'on' : ''}><b>{counts[t]}</b><span>{L(serviceLevel(TIER_EXAMPLE[t] ?? country).label)}</span><small>{L(TIER_TEXT[t])}</small></li>)}</ul>
    <button type="button" className="c5-btn secondary small" onClick={onCountries}>{L('Choisir un autre pays')} →</button>
  </section>;
}
// One country of each tier, so the tier label is read from the same rules (never written twice).
const TIER_EXAMPLE: Partial<Record<ServiceTier, string>> = Object.fromEntries(TIER_ORDER.map(t => [t, COUNTRIES.find(c => serviceLevel(c.code).tier === t)?.code])) as Partial<Record<ServiceTier, string>>;

export function PartnersBand() {
  return <section className="home-partners" aria-labelledby="home-partners">
    <span className="v31-block-icon"><Handshake size={18} /></span>
    <div><h2 id="home-partners">{L('Nos partenaires')}</h2><p>{L('Notaires, avocats, comptables, banques, agences et réseaux d’entrepreneurs vérifiés par Legalis Africa.')}</p></div>
    <a className="c5-btn small" href="/partenaires">{L('Devenir partenaire')} →</a>
  </section>;
}

export type FaqItem = { q: string; a: string };
/** FAQ courte : réponses tirées des règles déjà en place (prix serveur, pièces, délais, suivi, preuves, abonnements). */
export function homeFaq(o: { ivorian: boolean; formalization: string; tpe: string; pme: string }): FaqItem[] {
  return [
    { q: 'Combien coûte la création ?', a: `${L('Honoraires Sankofa')} : ${o.formalization}${o.ivorian ? `, ${L('hors frais officiels du CEPICI')}` : `, ${L('hors frais officiels du pays')}`}. ${L('Pas de TVA sur nos honoraires.')}` },
    { q: 'Quels papiers faut-il ?', a: L('Seulement ta carte d’identité ou ton passeport. Sankofa prépare le reste avec toi.') },
    { q: 'Combien de temps ça prend ?', a: L('Quand Sankofa dépose pour toi : 12 heures si tu as tout, 1 jour s’il manque le siège ou les statuts, 3 jours au plus s’il manque un papier personnel. L’autorité a ensuite ses propres délais.') },
    { q: 'Comment suivre mon dossier ?', a: L('Dans « Mes dossiers » : chaque étape s’affiche, avec des alertes dans l’appli et par e-mail.') },
    { q: 'Sankofa est-il une administration ?', a: L('Non. Sankofa prépare et suit ton dossier. Seule l’autorité officielle du pays immatricule ton entreprise, et Sankofa ne fabrique jamais de document officiel.') },
    { q: 'À quoi servent les abonnements ?', a: `TPE ${o.tpe} : ${L('Gérer')}. PME ${o.pme} : ${L('Gérer, Sécuriser, Développer')}. ${L('Ils s’ouvrent quand ton entreprise est créée, avec sa preuve officielle.')}` },
  ];
}
export function HomeFaq({ items }: { items: FaqItem[] }) {
  return <section className="v31-block home-faq" aria-labelledby="home-faq">
    <h2 id="home-faq" className="v31-block-title"><span className="v31-block-icon"><HelpCircle size={18} /></span>{L('Questions fréquentes')}</h2>
    {items.map(i => <details key={i.q}><summary>{L(i.q)}</summary><p>{i.a}</p></details>)}
  </section>;
}

export function AssistanceBand({ onDjeli, djeliName }: { onDjeli: () => void; djeliName: string }) {
  return <section className="v31-block" aria-labelledby="home-help">
    <h2 id="home-help" className="v31-block-title"><span className="v31-block-icon"><LifeBuoy size={18} /></span>{L('Besoin d’aide ?')}</h2>
    <div className="home-help">
      <button type="button" className="home-help-item" onClick={onDjeli}><MessageCircle size={20} /><span><strong>{djeliName}</strong><small>{L('Réponses tout de suite, dans ta langue')}</small></span></button>
      <a className="home-help-item" href={COMPANY.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={20} /><span><strong>WhatsApp</strong><small>{COMPANY.whatsappNumber}</small></span></a>
      <a className="home-help-item" href={COMPANY.phoneHref}><Phone size={20} /><span><strong>{L('Téléphone')}</strong><small>{COMPANY.phone}</small></span></a>
      <a className="home-help-item" href={`mailto:${COMPANY.email}`}><Mail size={20} /><span><strong>{L('E-mail')}</strong><small>{COMPANY.email}</small></span></a>
    </div>
  </section>;
}
