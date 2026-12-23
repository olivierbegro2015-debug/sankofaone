// V3.1 visual layer (infographie « Cahier de charges additionnel V3.1 ») over the V5 screens.
// Presentation only: every action still goes through the existing V5 flows and server checks.
import '@/one/v5/plainTerms';
import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import type { HomeIntention } from '../simulatorEntry';
import { ArrowRight, Award, Trophy, BadgeCheck, Building2, Check, Globe2, IdCard, LineChart, Monitor, Rocket, Route, ShieldCheck, Smartphone, Store, Mail, Mic, WifiOff, Phone, Target, TrendingUp, Users, MessageCircle } from 'lucide-react';
import heroImage from '@/assets/v5-hero-entrepreneure.webp';
import heroImageLite from '@/assets/v5-hero-entrepreneure-lite.webp';
import heroImageAvif from '@/assets/v5-hero-entrepreneure.avif';
import heroAvifSmall from '@/assets/hero-ci-700.avif.asset.json';
import { preload } from 'react-dom';
import { useDataSaver } from '../dataSaver';
import { HERO_TONES } from './heroTones';

// Per-country hero portraits (src/assets/heroes/hero-<code>.webp); Côte d'Ivoire keeps the original image.
// Data saver keeps the photo but uses the small copies in src/assets/heroes-lite (≈20 KB instead of ≈120 KB).
const COUNTRY_HEROES = import.meta.glob('@/assets/heroes/hero-*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const COUNTRY_HEROES_LITE = import.meta.glob('@/assets/heroes-lite/hero-*.webp', { eager: true, import: 'default' }) as Record<string, string>;
export function heroImageFor(country?: string, lite = false): string {
  const code = (country ?? '').toLowerCase();
  const fallback = lite ? heroImageLite : heroImage;
  if (!code || code === 'ci') return fallback;
  const hit = Object.entries(lite ? COUNTRY_HEROES_LITE : COUNTRY_HEROES).find(([path]) => path.endsWith(`/hero-${code}.webp`));
  return hit ? hit[1] : fallback;
}
import { L } from '../appI18n';
import './homeStrings';
import { journeyDetails, receiveDocs } from '../countryJourney';

type Icon = typeof Target;
// Same four steps as « Mon suivi » (track.ts / DossierTrack): one way of counting everywhere.
export const JOURNEY: { icon: Icon; title: string; sub: string }[] = [
  { icon: IdCard, title: 'Dossier enregistré', sub: 'CNI ou passeport' },
  { icon: ShieldCheck, title: 'Contrôle LEGALIS AFRICA', sub: 'vérification de ton dossier' },
  { icon: Building2, title: 'Dépôt auprès de l’autorité', sub: 'dépôt' },
  { icon: BadgeCheck, title: 'Preuve officielle', sub: 'Ton entreprise est créée seulement à cette étape' },
];

/** Home page wording of the same four steps (owner text, 19 nov. 2026); progress screens keep the tracking titles. */
export const HOME_JOURNEY: { title: string; sub: string }[] = [
  { title: 'Lance ta demande', sub: 'Renseigne ton projet et ton identité avec CNI ou passeport.' },
  { title: 'On prépare ton dossier', sub: 'SANKOFA ONE vérifie et prépare tes documents.' },
  { title: 'On dépose pour toi', sub: 'Ton dossier est transmis à l’autorité compétente.' },
  { title: 'Reçois tes documents', sub: 'Retrouve tes documents officiels après la création.' },
];

/** Same four steps where Sankofa only informs (service level « Information ») : no preparation or filing promised. */
export const HOME_JOURNEY_GUIDE: { title: string; sub: string }[] = [
  { title: 'Lance ta demande', sub: 'Renseigne ton projet et ton identité avec CNI ou passeport.' },
  { title: 'On te guide', sub: 'SANKOFA ONE t’indique les pièces à réunir et l’organisme compétent.' },
  { title: 'Tu déposes ton dossier', sub: 'Tu le remets à l’autorité compétente, avec nos explications.' },
  { title: 'Reçois tes documents', sub: 'L’autorité te délivre tes documents officiels.' },
];

/** Four-step journey; `current` = step in progress (0–3), 4 = all done, undefined = neutral presentation. */
export function JourneyStrip({ current, compact, country = 'CI', home, guideOnly }: { current?: number | undefined; compact?: boolean; country?: string | undefined; home?: boolean | undefined; guideOnly?: boolean | undefined }) {
  const homeSteps = guideOnly ? HOME_JOURNEY_GUIDE : HOME_JOURNEY;
  const details = home ? homeSteps : journeyDetails(country);
  return <ol className={`v31-journey${compact ? ' compact' : ''}`} aria-label={L('Parcours de formalisation')}>{JOURNEY.map((s, i) => {
    const state = current === undefined ? (i === JOURNEY.length - 1 ? 'goal' : '') : i < current ? 'done' : i === current ? 'now' : '';
    return <li key={s.title} className={state} aria-current={state === 'now' ? 'step' : undefined}>
      {!compact && <span className="v31-journey-num" aria-hidden>{home ? String(i + 1).padStart(2, '0') : state === 'done' || state === 'goal' ? <Check size={16} /> : i + 1}</span>}
      <span className="v31-journey-icon"><s.icon size={compact ? 18 : 24} /></span>
      <span className="v31-journey-text"><strong>{L(home ? homeSteps[i]?.title ?? s.title : s.title)}</strong><small>{L(details[i]?.sub ?? s.sub)}</small></span>
    </li>;
  })}</ol>;
}

/** Formalization journey panel: title, connected 5-step path. */
export function JourneyPath({ current, country, home, guideOnly, children }: { current?: number | undefined; country?: string | undefined; home?: boolean | undefined; guideOnly?: boolean | undefined; children?: ReactNode }) {
  const lead = !home ? 'Tout se fait depuis ton téléphone' : guideOnly ? 'Tu démarres en ligne. SANKOFA ONE te guide pas à pas jusqu’à l’immatriculation.' : 'Tu démarres en ligne. SANKOFA ONE s’occupe des formalités et t’accompagne jusqu’à l’immatriculation.';
  return <section className="v31-path" aria-labelledby="v31-path-title">
    <div className="v31-path-head">
      <span className="v31-block-icon"><Route size={18} /></span>
      <div><h2 id="v31-path-title">{L('Crée ton entreprise en 4 étapes')}</h2><p>{L(lead)}</p></div>
    </div>
    <JourneyStrip current={current} country={country} home={home} guideOnly={guideOnly} />
    {children}
  </section>;
}

/** Photo hero of the V3.1 model. */
export function HeroV31({ eyebrow, title, tagline, actions, country }: { eyebrow?: string; title: ReactNode; tagline: string; actions?: ReactNode; country?: string | undefined }) {
  const lite = useDataSaver(); // data saver: small photo (≈20 KB) instead of the large one (≈120 KB)
  const src = heroImageFor(country, lite);
  // Same photo in AVIF (≈43 KB instead of ≈74 KB) for browsers that read it; the WebP stays for the others.
  const avif = src === heroImage ? heroImageAvif : undefined;
  const sizes = '(max-width: 700px) 100vw, (max-width: 1100px) 80vw, 1000px';
  const avifSet = avif ? `${heroAvifSmall.url} 700w, ${avif} 1280w` : undefined;
  if (avif) preload(avif, { as: 'image', type: 'image/avif', fetchPriority: 'high', imageSrcSet: avifSet, imageSizes: sizes });
  const smaller = heroImageFor(country, true);
  // Start the exact picture source from the head, before styles/hydration; matching srcset avoids a second image request.
  preload(avif ?? src, { as: 'image', type: avif ? 'image/avif' : 'image/webp', fetchPriority: 'high', imageSrcSet: avifSet ?? (!lite ? `${smaller} 640w, ${src} 1280w` : undefined), imageSizes: sizes });
  const img = <img className="v31-hero-img" src={src} srcSet={!lite ? `${smaller} 640w, ${src} 1280w` : undefined} sizes={sizes} alt="" width={1280} height={720} fetchPriority="high" decoding="async" />;
  // While the photo arrives (slow networks, slow phones) the frame shows the photo's own tones, not a black box.
  const tones = HERO_TONES[(country ?? '').toLowerCase()] ?? HERO_TONES['ci'];
  const toneStyle = tones ? { backgroundImage: `linear-gradient(180deg, ${tones[0]}, ${tones[1]})` } : undefined;
  return <section className="v31-hero" aria-label={L('Présentation')} style={toneStyle}>
    {avif ? <picture><source type="image/avif" srcSet={avifSet} sizes={sizes} />{img}</picture> : img}
    <div className="v31-hero-copy">
      {eyebrow && <p className="v31-hero-eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      <p className="v31-hero-tag">{tagline}</p>
      {actions && <div className="v31-hero-actions">{actions}</div>}
    </div>
  </section>;
}

export function CtaLink({ href, simulator, onClick, children, secondary }: { href?: string; simulator?: { country: string; intention: HomeIntention }; onClick?: () => void; children: ReactNode; secondary?: boolean }) {
  const cls = `v31-cta${secondary ? ' secondary' : ''}`;
  if (simulator) return <Link className={cls} to="/simulateur" search={simulator} preload="intent">{children} <ArrowRight size={18} /></Link>;
  return href ? <a className={cls} href={href}>{children} <ArrowRight size={18} /></a> : <button type="button" className={cls} onClick={onClick}>{children} <ArrowRight size={18} /></button>;
}

/** « À la fin, je reçois » — documents listed per country (src/one/countryJourney.ts). */
export function ReceivePanel({ country = 'CI', wide }: { country?: string; wide?: boolean }) {
  const items = receiveDocs(country);
  return <section className={`v31-receive${wide ? ' wide' : ''}`} aria-label={L('À la fin, je reçois')}>
    <h2><BadgeCheck size={26} />{L('À la fin, je reçois :')}</h2>
    <ul>{items.map(d => <li key={d.label}><Check size={16} /><span>{L(d.label)}{d.option && <em className="v31-opt">{L('option')}</em>}{d.sub && <small>{L(d.sub)}</small>}</span></li>)}</ul>
  </section>;
}

export type Tone = 'orange' | 'blue' | 'violet' | 'green' | 'gold' | 'teal';
/** Coloured action tile (« Formaliser mon activité », « Gérer mon entreprise »…). */
export function Tile({ icon: I, title, sub, tone, onOpen, badge }: { icon: Icon; title: string; sub?: string; tone: Tone; onOpen: () => void; badge?: ReactNode }) {
  return <button type="button" className={`v31-tile tone-${tone}`} onClick={onOpen}>
    <span className="v31-tile-icon"><I size={24} aria-hidden /></span>
    <span className="v31-tile-copy"><strong>{title}</strong>{sub && <small>{sub}</small>}{badge}</span>
    <ArrowRight className="v31-tile-arrow" size={18} aria-hidden />
  </button>;
}

export function SpaceTiles({ onCreate, onManage, onSecure, onGrow, badges, order }: { onCreate: () => void; onManage: () => void; onSecure: () => void; onGrow: () => void; badges?: Partial<Record<'manage' | 'secure' | 'grow', ReactNode>>; /** SANKOFA ADAPT order; all four tiles always render. */ order?: readonly ('create' | 'manage' | 'secure' | 'grow')[] }) {
  const tiles = {
    create: <Tile key="create" icon={Rocket} tone="orange" title={L('Je crée mon entreprise')} sub={L('Tes papiers officiels en 4 étapes')} onOpen={onCreate} />,
    manage: <Tile key="manage" icon={LineChart} tone="blue" title={L('Gérer mon entreprise')} sub={L('Factures, comptes, impôts')} onOpen={onManage} badge={badges?.manage} />,
    secure: <Tile key="secure" icon={ShieldCheck} tone="violet" title={L('Sécuriser')} sub={L('Contrats et papiers')} onOpen={onSecure} badge={badges?.secure} />,
    grow: <Tile key="grow" icon={TrendingUp} tone="green" title={L('Développer')} sub={L('Trouver de l’argent, grandir')} onOpen={onGrow} badge={badges?.grow} />,
  };
  const keys = order && order.length === 4 && new Set(order).size === 4 ? order : (['create', 'manage', 'secure', 'grow'] as const);
  return <div className="v31-tiles">{keys.map(k => tiles[k])}</div>;
}

/** Every channel that really exists today (no store app or SMS claimed). */
const PLATFORM_CHANNELS: [Icon, string, string][] = [
  [Monitor, 'Ordinateur', 'Complet et professionnel'],
  [Smartphone, 'Mobile', 'Sur le navigateur, à installer sur ton écran d’accueil'],
  [MessageCircle, 'WhatsApp', 'Conversationnel, avec un conseiller'],
  [Mail, 'E-mail', 'Codes de connexion, alertes et suivi de ton dossier'],
  [Mic, 'Djeli à l’oral', 'L’assistant IA dans les langues de ton pays'],
  [WifiOff, 'Hors connexion', 'Tes brouillons gardés et chiffrés, envoyés quand le réseau revient'],
  [Store, 'Guichet', 'Un agent fait la démarche avec toi, au guichet de ton pays'],
  [Phone, 'Téléphone', 'Un conseiller LEGALIS AFRICA au +225 07 77 34 61 36'],
  [Users, 'Partenaires', 'Notaires, cabinets, banques et chambres de commerce agréés'],
];

export function PlatformsPanel() {
  return <section className="v31-block" aria-labelledby="v31-platforms">
    <h2 id="v31-platforms" className="v31-block-title"><span className="v31-block-icon"><Globe2 size={18} /></span>{L('Disponible partout')}</h2>
    <div className="v31-platforms">
      {PLATFORM_CHANNELS.map(([I, title, sub]) => <div key={title}><I size={30} /><strong>{L(title)}</strong><small>{L(sub)}</small></div>)}
    </div>
  </section>;
}

export function AudienceBand() {
  const items: [Icon, string][] = [[Users, 'Pour les entrepreneurs du secteur informel'], [Store, 'Pour les TPE, PME et start-up'], [Building2, 'Pour les OSC et associations'], [Globe2, 'Service adapté à chaque pays africain']];
  return <section className="v31-audience" aria-label={L('Pour qui ?')}>
    <p><strong>SANKOFA ONE</strong> · {L('L’appli africaine pour créer et faire grandir ton entreprise')}</p>
    <ul>{items.map(([I, t]) => <li key={t}><span><I size={18} /></span>{L(t)}</li>)}</ul>
  </section>;
}

/** Annonce officielle des résultats du PAES 2026, fournie par Olivier (16 nov. 2026). */
export const PAES_SOURCE = 'https://cdccapital.ci/publications/rci-10-startups-du-paes-2026-senvoleront-vers-le-maroc/';
/** Prix PAES 2026 (CDC-CI Capital) — mis en avant sur l'accueil. */
export function AwardBanner() {
  return <section className="v31-award" aria-label={L('Prix PAES 2026')}>
    <span className="v31-award-medal" aria-hidden><Trophy size={30} /></span>
    <div>
      <p className="v31-award-kicker">{L('Lauréat')} · PAES 2026 · CDC-CI CAPITAL</p>
      <h2>{L('LEGALIS AFRICA et SANKOFA, parmi les 10 startups primées au PAES 2026 de CDC-CI CAPITAL')}</h2>
      <a className="v31-award-link" href={PAES_SOURCE} target="_blank" rel="noopener noreferrer">{L('Voir l’annonce de CDC-CI Capital')} ↗</a>
    </div>
    <span className="v31-award-badge" aria-hidden><Award size={18} />Top 10</span>
  </section>;
}

/** « Mon dossier · Étape x sur 5 » progress card. */
export function DossierProgress({ step, title, onOpen }: { step: number; title: string; onOpen: () => void }) {
  const total = JOURNEY.length, shown = Math.min(total, step + 1);
  return <button type="button" className="v31-progress" onClick={onOpen}>
    <span><strong>{L('Mon dossier')}</strong><small>{title}</small><small>{step >= total ? L('Entreprise formalisée') : `${L('Étape')} ${shown} ${L('sur')} ${total} · ${L(JOURNEY[Math.min(total - 1, step)]?.title ?? '')}`}</small></span>
    <ArrowRight size={20} />
    <i style={{ ['--v31-pct' as string]: `${Math.round((Math.min(total, step) / total) * 100)}%` }} />
  </button>;
}
