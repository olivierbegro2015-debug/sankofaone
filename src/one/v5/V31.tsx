// V3.1 visual layer (infographie « Cahier de charges additionnel V3.1 ») over the V5 screens.
// Presentation only: every action still goes through the existing V5 flows and server checks.
import type { ReactNode } from 'react';
import { ArrowRight, BadgeCheck, BookOpen, BriefcaseBusiness, Building2, Calculator, Check, FileCheck2, FileText, Globe2, HandCoins, Handshake, IdCard, Layers, LineChart, Monitor, PenLine, Radar, Receipt, Rocket, ShieldCheck, Smartphone, Store, Target, TrendingUp, Users, MessageCircle, Settings2 } from 'lucide-react';
import heroImage from '@/assets/v5-hero-entrepreneure.jpg';
import { L } from '../appI18n';

type Icon = typeof Target;
export const JOURNEY: { icon: Icon; title: string; sub: string }[] = [
  { icon: Target, title: 'Mon activité', sub: 'quelques choix' },
  { icon: IdCard, title: 'Mes infos', sub: 'CNI ou passeport' },
  { icon: Layers, title: 'Ma structure', sub: 'conseillée' },
  { icon: PenLine, title: 'Je valide', sub: 'ma confirmation' },
  { icon: BadgeCheck, title: 'Mon entreprise', sub: 'formalisée' },
];

/** Five-step journey; `current` = step in progress (0–4), 5 = all done, undefined = neutral presentation. */
export function JourneyStrip({ current, compact }: { current?: number; compact?: boolean }) {
  return <ol className={`v31-journey${compact ? ' compact' : ''}`} aria-label={L('Parcours de formalisation')}>{JOURNEY.map((s, i) => {
    const state = current === undefined ? (i === 4 ? 'goal' : '') : i < current ? 'done' : i === current ? 'now' : '';
    return <li key={s.title} className={state} aria-current={state === 'now' ? 'step' : undefined}>
      <span className="v31-journey-icon">{state === 'done' ? <Check size={compact ? 16 : 20} /> : <s.icon size={compact ? 18 : 22} />}</span>
      <span className="v31-journey-text">{!compact && <b>{i + 1}</b>}<strong>{L(s.title)}</strong><small>{L(s.sub)}</small></span>
    </li>;
  })}</ol>;
}

/** Photo hero of the V3.1 model. */
export function HeroV31({ eyebrow, title, tagline, actions, children, note }: { eyebrow?: string; title: ReactNode; tagline: string; actions: ReactNode; children?: ReactNode; note?: ReactNode }) {
  return <section className="v31-hero" aria-label={L('Présentation')}>
    <img className="v31-hero-img" src={heroImage} alt="" width={1536} height={864} />
    <div className="v31-hero-copy">
      {eyebrow && <p className="v31-hero-eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      <p className="v31-hero-tag">{tagline}</p>
      <div className="v31-hero-actions">{actions}</div>
      {note && <p className="v31-hero-note">{note}</p>}
    </div>
    {children && <div className="v31-hero-strip">{children}</div>}
  </section>;
}

export function CtaLink({ href, onClick, children, secondary }: { href?: string; onClick?: () => void; children: ReactNode; secondary?: boolean }) {
  const cls = `v31-cta${secondary ? ' secondary' : ''}`;
  return href ? <a className={cls} href={href}>{children} <ArrowRight size={18} /></a> : <button type="button" className={cls} onClick={onClick}>{children} <ArrowRight size={18} /></button>;
}

/** « À la fin, je reçois » — documents delivered by the competent authority at the end of the journey. */
export function ReceivePanel({ ohada = true }: { ohada?: boolean }) {
  const items = [ohada ? 'Mon RCCM / récépissé' : 'Mon immatriculation / récépissé', 'Mes statuts / actes', 'Mon NIF / compte contribuable', 'Mon dossier numérique', 'Un accompagnement après la création'];
  return <section className="v31-receive" aria-label={L('À la fin, je reçois')}>
    <h2><BadgeCheck size={26} />{L('À la fin, je reçois :')}</h2>
    <ul>{items.map(i => <li key={i}><Check size={16} />{L(i)}</li>)}</ul>
    <p>{L('Les documents officiels sont délivrés par l’autorité compétente, selon ton pays et tes options.')}</p>
  </section>;
}

export type Tone = 'orange' | 'blue' | 'violet' | 'green' | 'gold' | 'teal';
/** Coloured action tile (« Formaliser mon activité », « Gérer mon entreprise »…). */
export function Tile({ icon: I, title, sub, tone, onOpen, badge }: { icon: Icon; title: string; sub?: string; tone: Tone; onOpen: () => void; badge?: ReactNode }) {
  return <button type="button" className={`v31-tile tone-${tone}`} onClick={onOpen}>
    <span className="v31-tile-icon"><I size={26} /></span>
    <strong>{title}</strong>
    {sub && <small>{sub}</small>}
    {badge}
  </button>;
}

export function SpaceTiles({ onCreate, onManage, onSecure, onGrow, badges }: { onCreate: () => void; onManage: () => void; onSecure: () => void; onGrow: () => void; badges?: Partial<Record<'manage' | 'secure' | 'grow', ReactNode>> }) {
  return <div className="v31-tiles">
    <Tile icon={Rocket} tone="orange" title={L('Formaliser mon activité')} sub={L('Créer mon entreprise')} onOpen={onCreate} />
    <Tile icon={LineChart} tone="blue" title={L('Gérer mon entreprise')} sub={L('Factures, compta, fiscalité')} onOpen={onManage} badge={badges?.manage} />
    <Tile icon={ShieldCheck} tone="violet" title={L('Sécuriser')} sub={L('Juridique et contrats')} onOpen={onSecure} badge={badges?.secure} />
    <Tile icon={TrendingUp} tone="green" title={L('Développer')} sub={L('Financement et croissance')} onOpen={onGrow} badge={badges?.grow} />
  </div>;
}

export type ModuleId = 'invoices' | 'obligations' | 'ledger' | 'contracts' | 'permits' | 'registry' | 'watch' | 'financing' | 'opportunities' | 'experts';
export const MODULES: { id: ModuleId; icon: Icon; title: string; sub: string; tone: Tone }[] = [
  { id: 'invoices', icon: Receipt, title: 'Factures & ventes', sub: 'Devis, factures, paiements', tone: 'blue' },
  { id: 'obligations', icon: Calculator, title: 'Fiscalis & échéances', sub: 'Mes obligations fiscales', tone: 'violet' },
  { id: 'ledger', icon: FileText, title: 'Comptabilité', sub: 'Gestion et compta simplifiée', tone: 'teal' },
  { id: 'contracts', icon: FileCheck2, title: 'Contrats', sub: 'Contrats et actes préparés', tone: 'orange' },
  { id: 'permits', icon: BadgeCheck, title: 'Agréments', sub: 'Autorisations et licences', tone: 'green' },
  { id: 'registry', icon: BookOpen, title: 'Registre légal', sub: 'Associés, AG, décisions', tone: 'gold' },
  { id: 'watch', icon: Radar, title: 'Veille & conformité', sub: 'Alertes juridiques', tone: 'violet' },
  { id: 'financing', icon: HandCoins, title: 'Dossiers de financement', sub: 'Accès et dossier bancable', tone: 'gold' },
  { id: 'opportunities', icon: BriefcaseBusiness, title: 'Opportunités & CRM', sub: 'Marchés, clients, prospects', tone: 'green' },
  { id: 'experts', icon: Handshake, title: 'Experts & marketplace', sub: 'Experts et partenaires vérifiés', tone: 'blue' },
];

export function ModulesGrid({ onOpen, badgeFor }: { onOpen: (id: ModuleId) => void; badgeFor?: (id: ModuleId) => ReactNode }) {
  return <section className="v31-block" aria-labelledby="v31-modules">
    <h2 id="v31-modules" className="v31-block-title"><span className="v31-block-icon"><Settings2 size={18} /></span>{L('Modules complémentaires')} <small>{L('(simples et performants)')}</small></h2>
    <div className="v31-modules">{MODULES.map(m => <button key={m.id} type="button" className={`v31-module tone-${m.tone}`} onClick={() => onOpen(m.id)}><span className="v31-module-icon"><m.icon size={24} /></span><strong>{L(m.title)}</strong><small>{L(m.sub)}</small>{badgeFor?.(m.id)}</button>)}</div>
  </section>;
}

/** « Ce que Sankofa automatise » — wording limited to what the platform really does. */
export function AutomationPanel() {
  const items = ['Génération automatique des documents (statuts, formulaires, PV…)', 'Contrôles de conformité (OHADA et droit national)', 'Préparation du dépôt et suivi de ton dossier', 'Notifications automatiques à chaque étape', 'Archivage sécurisé et traçable'];
  return <section className="v31-block v31-auto" aria-labelledby="v31-auto">
    <h2 id="v31-auto" className="v31-block-title"><span className="v31-block-icon"><Settings2 size={18} /></span>{L('Automatisation Back Office')} <small>{L('(moteur invisible)')}</small></h2>
    <ul>{items.map(i => <li key={i}><Check size={16} />{L(i)}</li>)}</ul>
    <p className="v31-fine">{L('Le dépôt officiel est réalisé par un intervenant habilité, après contrôle de ton dossier.')}</p>
  </section>;
}

export function PlatformsPanel() {
  return <section className="v31-block" aria-labelledby="v31-platforms">
    <h2 id="v31-platforms" className="v31-block-title"><span className="v31-block-icon"><Globe2 size={18} /></span>{L('Disponible partout')}</h2>
    <div className="v31-platforms">
      <div><Monitor size={30} /><strong>{L('Ordinateur')}</strong><small>{L('Complet et professionnel')}</small></div>
      <div><Smartphone size={30} /><strong>{L('Mobile')}</strong><small>{L('Android et iOS, fluide et simple')}</small></div>
      <div><MessageCircle size={30} /><strong>WhatsApp</strong><small>{L('Conversationnel · bientôt')}</small></div>
    </div>
  </section>;
}

export function AudienceBand() {
  const items: [Icon, string][] = [[Users, 'Pour les entrepreneurs du secteur informel'], [Store, 'Pour les TPE, PME et start-up'], [Building2, 'Pour les OSC et associations'], [Globe2, 'Dans les 54 pays africains']];
  return <section className="v31-audience" aria-label={L('Pour qui ?')}>
    <p><strong>Sankofa One</strong> · {L('La LegalTech africaine de formalisation et de croissance des entrepreneurs')}</p>
    <ul>{items.map(([I, t]) => <li key={t}><span><I size={18} /></span>{L(t)}</li>)}</ul>
  </section>;
}

/** « Mon dossier · Étape x sur 5 » progress card. */
export function DossierProgress({ step, title, onOpen }: { step: number; title: string; onOpen: () => void }) {
  const shown = Math.min(5, step + 1);
  return <button type="button" className="v31-progress" onClick={onOpen}>
    <span><strong>{L('Mon dossier')}</strong><small>{title}</small><small>{step >= 5 ? L('Entreprise formalisée') : `${L('Étape')} ${shown} ${L('sur')} 5 · ${L(JOURNEY[Math.min(4, step)]!.title)}`}</small></span>
    <ArrowRight size={20} />
    <i style={{ ['--v31-pct' as string]: `${Math.round((Math.min(5, step) / 5) * 100)}%` }} />
  </button>;
}
