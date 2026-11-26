import { GUIDE_ONLY_MESSAGE } from '../serviceLevel';
// Accueil public en 6 blocs (exigence multipays, 20 nov. 2026) : en-tête, bannière, 4 étapes, services du pays, assistant, pied de page.
// Les promesses suivent le niveau de service du pays. Textes courts, traduits par L() (homeSectionsTerms.ts), couleurs du pays via les jetons --c5-*.
import type { ReactNode } from 'react';
import { ArrowRight, BadgeCheck, Bell, FolderOpen, Handshake, HelpCircle, LifeBuoy, Mail, MapPinned, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { L } from '../appI18n';
import { COMPANY } from '../legal';
import { COUNTRIES } from '../countries';
import { serviceLevel, type ServiceTier } from '../serviceLevel';
import { AwardBanner, PlatformsPanel } from './V31';
import './homeSectionsTerms';
import './home.css';

/** Les trois parcours de l'accueil, chacun vers l'intention réelle du simulateur (pays dans l'adresse, langue gardée par pays). */
export const HOME_JOURNEYS = [
  { id: 'exerce', title: 'Formaliser mon activité', text: 'Boutique, atelier, service : tu travailles déjà, sans papiers officiels.' },
  { id: 'creer', title: 'Je crée mon entreprise', text: 'Tu as un projet ou tu démarres.' },
  { id: 'enregistree', title: 'Gérer mon entreprise', text: 'Ton entreprise a déjà ses papiers officiels : ajoute-la pour bien la gérer.' },
] as const;

export function HomeJourneys({ simHref }: { simHref: string }) {
  return <section className="v31-intents" aria-labelledby="home-journeys">
    <h2 id="home-journeys">{L('Aujourd’hui, tu veux…')}</h2>
    <div className="v31-intent-grid">{HOME_JOURNEYS.map((j, k) => <a key={j.id} className={`v31-intent ${k === 0 ? 'main' : ''}`} href={`${simHref}&intention=${j.id}`}><strong>{L(j.title)}</strong><span>{L(j.text)}</span><ArrowRight size={18} aria-hidden /></a>)}</div>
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
    <a className="home-proof" href="/confidentialite"><ShieldCheck size={20} /><span><strong>{L('Tes données protégées')}</strong><small>{L('Politique de confidentialité publiée, accès contrôlés.')}</small></span></a>
  </div>;
}

/** Nombre de pays par niveau de service (règles de serviceLevel.ts), pays affiché mis en avant. */
export function serviceTierCounts(): Record<ServiceTier, number> {
  const out: Record<ServiceTier, number> = { EXECUTION: 0, ACCOMPAGNEMENT: 0, INFORMATION: 0 };
  for (const c of COUNTRIES) out[serviceLevel(c.code).tier]++;
  return out;
}
/** Promesse affichée selon le niveau de service réel du pays (serviceLevel.ts) : jamais de dépôt promis en « Information ». */
export function availabilityText(tier: ServiceTier): { title: string; text: string } {
  return tier === 'INFORMATION'
    ? { title: 'nous te guidons pas à pas', text: 'Dans ce pays, SANKOFA ONE t’indique les démarches, les pièces et l’organisme compétent. Nous ne préparons pas encore le dossier ici.' }
    : { title: 'nous préparons et déposons ton dossier', text: 'Le dépôt se fait en ligne ou au guichet de l’autorité. Tu reçois tes documents officiels dès que l’autorité les délivre.' };
}
/** Bloc 4 de l'accueil : ce que Sankofa fait vraiment dans le pays affiché, puis les espaces et les détails à ouvrir. */
// Country switching happens only through the country menu at the top (owner rule).
const cap = (t: string) => t.charAt(0).toLocaleUpperCase() + t.slice(1);
export function CountryServices({ country, children }: { country: string; children?: ReactNode }) {
  const a = availabilityText(serviceLevel(country).tier);
  return <section className="v31-block" aria-labelledby="home-availability">
    <h2 id="home-availability" className="v31-block-title"><span className="v31-block-icon"><MapPinned size={18} /></span>{cap(L(a.title))}</h2>
    <p className="home-mine">{L(a.text)}</p>
    {children}
  </section>;
}

export function PartnersBand() {
  return <section className="home-partners" aria-labelledby="home-partners">
    <span className="v31-block-icon"><Handshake size={18} /></span>
    <div><h2 id="home-partners">{L('Nos partenaires')}</h2><p>{L('Notaires, avocats, comptables, banques, agences et réseaux d’entrepreneurs vérifiés par Legalis Africa.')}</p></div>
    <a className="c5-btn small" href="/partenaires">{L('Devenir partenaire')} →</a>
  </section>;
}

export type FaqItem = { q: string; a: string };
/** FAQ courte : réponses tirées des règles déjà en place (prix serveur, pièces, délais, suivi, preuves, abonnements). */
export function homeFaq(o: { ivorian: boolean; formalization: string; tpe: string; pme: string; guideOnly?: boolean; lang?: string }): FaqItem[] {
  // French typography puts a space before the colon; the other languages do not.
  const k = !o.lang || o.lang === 'fr' ? ' : ' : ': ';
  // Plan names in the page language (same meaning: very small business / small and medium business).
  const [nT, nP] = ({ en: ['Micro-business', 'SME'], pt: ['Microempresa', 'PME'], es: ['Microempresa', 'Pyme'], ar: ['المقاولة الصغيرة', 'المؤسسات الصغيرة والمتوسطة'] } as Record<string, [string, string]>)[o.lang ?? 'fr'] ?? ['TPE', 'PME'];
  // Information-only countries: never present file preparation, prices or delays as available.
  if (o.guideOnly) return [
    { q: 'Sankofa prépare-t-il mon dossier ici ?', a: L(GUIDE_ONLY_MESSAGE) },
    { q: 'Sankofa est-il une administration ?', a: L('Non. Seule l’autorité officielle du pays immatricule ton entreprise, et Sankofa ne fabrique jamais de document officiel.') },
  ];
  return [
    { q: 'Combien coûte la création ?', a: `${L('Honoraires Sankofa')}${k}${o.formalization}${o.ivorian ? `, ${L('hors frais officiels du CEPICI')}` : `, ${L('hors frais officiels du pays')}`}. ${L('Pas de TVA sur nos honoraires.')}` },
    { q: 'Quels papiers faut-il ?', a: o.ivorian ? L('Seulement ta carte d’identité ou ton passeport. Sankofa prépare le reste avec toi.') : L('Ta carte d’identité ou ton passeport, et les pièces demandées dans ton pays : tu trouves la liste plus haut, dans le bloc de ton pays.') },
    { q: 'Combien de temps ça prend ?', a: L('Ton dossier est prêt en 1 heure si tu as tous tes papiers, en 12 heures s’il manque des papiers administratifs (siège, statuts), et entre 24 et 72 heures s’il manque des papiers personnels et administratifs. Si une pièce doit venir d’une autre administration, ce délai est indicatif. L’autorité a ensuite ses propres délais.') },
    { q: 'Comment suivre mon dossier ?', a: L('Dans « Mes dossiers » : chaque étape s’affiche, avec des alertes dans l’appli et par e-mail.') },
    { q: 'Sankofa est-il une administration ?', a: L('Non. Sankofa prépare et suit ton dossier. Seule l’autorité officielle du pays immatricule ton entreprise, et Sankofa ne fabrique jamais de document officiel.') },
    { q: 'À quoi servent les abonnements ?', a: `${nT} ${o.tpe}${k}${L('Gérer')}. ${nP} ${o.pme}${k}${L('Gérer, Sécuriser, Développer')}. ${L('Ils s’ouvrent quand ton entreprise est créée, avec sa preuve officielle.')}` },
  ];
}
export function HomeFaq({ items }: { items: FaqItem[] }) {
  return <section className="v31-block home-faq" aria-labelledby="home-faq">
    <h2 id="home-faq" className="v31-block-title"><span className="v31-block-icon"><HelpCircle size={18} /></span>{L('Questions fréquentes')}</h2>
    {items.map(i => <details key={i.q}><summary>{L(i.q)}</summary><p>{i.a}</p></details>)}
  </section>;
}

export function AssistanceBand({ onDjeli, djeliName, languages }: { onDjeli: () => void; djeliName: string; /** Langue officielle puis langues traditionnelles du pays. */ languages?: { official: string; traditional: string[] } }) {
  // Pas de titre à bouée ni de phrase sur la validation des langues (demande d'Olivier, 20 nov.) : tout est dans la carte de l'assistant.
  // Voice in traditional languages is still a pilot: never present it as available like the official language.
  const list = languages ? `${languages.official}${languages.traditional.length ? ` · ${languages.traditional.join(', ')} (${L('écrit ; voix en essai')})` : ''}` : '';
  return <section className="v31-block" aria-label={languages ? djeliName : L('Besoin d’aide ?')}>
    {!languages && <h2 className="v31-block-title"><span className="v31-block-icon"><LifeBuoy size={18} /></span>{L('Besoin d’aide ?')}</h2>}
    <div className="home-help">
      <button type="button" className="home-help-item" onClick={onDjeli} aria-label={`${djeliName} · ${L('Écris ou parle à ton assistant IA')}`}><MessageCircle size={20} /><span><strong>{languages ? L('Écris ou parle à ton assistant IA') : djeliName}</strong><small>{languages ? list : L('Réponses tout de suite, dans ta langue')}</small></span></button>
      <a className="home-help-item" href={COMPANY.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={20} /><span><strong>WhatsApp</strong><small dir="ltr">{COMPANY.whatsappNumber}</small></span></a>
      <a className="home-help-item" href={COMPANY.phoneHref}><Phone size={20} /><span><strong>{L('Téléphone')}</strong><small dir="ltr">{COMPANY.phone}</small></span></a>
      <a className="home-help-item" href={`mailto:${COMPANY.email}`}><Mail size={20} /><span><strong>{L('E-mail')}</strong><small dir="ltr">{COMPANY.email}</small></span></a>
    </div>
  </section>;
}

/** Bloc 6, au-dessus des mentions légales : liens utiles repliés (FAQ, confiance, partenaires, appareils). */
export function HomeFooterLinks({ faq }: { faq: FaqItem[] }) {
  return <nav className="home-footer-links" aria-label={L('Liens utiles')}>
    <details className="home-more"><summary>{L('Questions fréquentes')}</summary><HomeFaq items={faq} /></details>
    <details className="home-more"><summary>{L('Confiance')}</summary><AwardBanner /><TrustProofs /></details>
    <details className="home-more"><summary>{L('Nos partenaires')}</summary><PartnersBand /></details>
    <details className="home-more"><summary>{L('Sur ordinateur et mobile')}</summary><PlatformsPanel /></details>
  </nav>;
}
