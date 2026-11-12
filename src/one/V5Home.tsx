// V5 dashboard (model "Cahier de charges V3.1"): hero + 5 visible steps, four intent tiles,
// dossier progress, receipts and complementary modules. Navigation only; no business rule here.
import { ArrowRight, Award, BadgeCheck, BarChart3, Calculator, Check, ChevronRight, Coins, FilePen, Fingerprint, Folder, Headphones, Home, Layers, LineChart, MonitorSmartphone, Plus, Rocket, Scale, ShieldCheck, Target, TrendingUp, User, Users, Network, Wallet, BookOpen, Eye } from 'lucide-react';
import heroImage from '@/assets/v5-hero-entrepreneure.webp';
import type { ResourceKind, Space, Workspace } from './types';
import { formalizationProgress } from './insights';
import { COUNTRIES } from './countries';
import type { UiLang } from './i18n';
import { v5Copy } from './v5Copy';
import './v5.css';

export const STEP_ICONS = [Target, Fingerprint, Layers, FilePen, BadgeCheck];
const TILE_ICONS = [Rocket, BarChart3, ShieldCheck, TrendingUp];
const TILE_TARGETS: Space[] = ['create', 'manage', 'secure', 'grow'];
// Same modules as the previous app's tabs (Gérer / Sécuriser / Développer / Assistance); 'ledger' opens Comptabilité.
export const MODULE_ICONS = [MonitorSmartphone, Calculator, Wallet, Scale, Award, BookOpen, Eye, Coins, LineChart, Network];
const MODULE_TARGETS: ([Space, ResourceKind | undefined] | 'ledger')[] = [['manage', 'invoices'], ['manage', 'obligations'], 'ledger', ['secure', 'contracts'], ['secure', 'permits'], ['secure', 'registry'], ['secure', 'obligations'], ['grow', 'financing'], ['grow', 'opportunities'], ['support', undefined]];
/** Subscription giving access (shared rules in payments.ts: TPE = Gérer, PME = Gérer + Sécuriser + Développer). */
const MODULE_PLANS = ['TPE · PME', 'TPE · PME', 'TPE · PME', 'PME', 'PME', 'PME', 'PME', 'PME', 'PME', ''];

export function StepsBand({ lang, current, doneFlags, onStep }: { lang: UiLang; current?: number; doneFlags?: boolean[]; onStep?: () => void }) {
  const c = v5Copy(lang);
  return <ol className="v5-steps">{c.steps.map(([label, sub], i) => {
    const Icon = STEP_ICONS[i]!;
    const done = doneFlags?.[i];
    const state = done ? 'done' : current === i + 1 ? 'now' : '';
    return <li key={label} className={state}>
      <button type="button" onClick={onStep} disabled={!onStep}>
        <span className="v5-step-ico">{done ? <Check size={20} /> : <Icon size={22} />}</span>
        <b>{i + 1}</b><strong>{label}</strong><small>{sub}</small>
      </button>
      {i < 4 && <ChevronRight className="v5-step-arrow" size={20} aria-hidden />}
    </li>;
  })}</ol>;
}

export function ReceiveCard({ lang, country }: { lang: UiLang; country: string }) {
  const c = v5Copy(lang);
  const ohada = COUNTRIES.find(x => x.code === country)?.ohada;
  return <section className="v5-receive" aria-label={c.receiveTitle}>
    <h2><span><Check size={20} /></span>{c.receiveTitle}</h2>
    <ul>{(ohada ? c.receiveOhada : c.receiveOther).map(x => <li key={x}><Check size={15} />{x}</li>)}</ul>
    <small>{c.receiveNote}</small>
  </section>;
}

export function ModulesGrid({ lang, onOpen }: { lang: UiLang; onOpen: (i: number) => void }) {
  const c = v5Copy(lang);
  return <section className="v5-modules" aria-label={c.modulesTitle}>
    <h2>{c.modulesTitle} <small>({c.modulesSub})</small></h2>
    <div>{c.modules.map(([t, s], i) => { const Icon = MODULE_ICONS[i]!; return <button type="button" key={t} onClick={() => onOpen(i)} className={`m${i}`}><span><Icon size={24} /></span><strong>{t}</strong><small>{s}</small>{MODULE_PLANS[i] && <em className="v5-plan">{c.plansLabel} {MODULE_PLANS[i]}</em>}</button>; })}</div>
  </section>;
}

export function V5Home({ lang, userName, workspace, country, go, onNewDossier, onLedger }: { lang: UiLang; userName: string; workspace: Workspace; country: string; go: (s: Space, k?: ResourceKind) => void; onNewDossier: () => void; onLedger: () => void }) {
  const c = v5Copy(lang);
  const p = formalizationProgress(workspace.records, workspace.documents);
  const first = userName.split(' ')[0] || userName;
  return <div className="v5-home">
    <header className="v5-greet"><h1>{c.hello} {first},</h1><p>{c.question}</p></header>
    <section className="v5-hero" aria-label={c.heroA}>
      <img src={heroImage} alt="" width={1536} height={864} />
      <div className="v5-hero-copy">
        {p.complete ? <h2>{c.formedTitle}</h2> : <h2>{c.heroA}<br /><em>{c.heroB}</em></h2>}
        <p>{c.heroTag}</p>
        <button type="button" className="v5-cta" onClick={() => p.complete ? go('manage') : go('create')}>{p.complete ? c.ctaManage : c.cta}<ArrowRight size={20} /></button>
      </div>
    </section>
    <StepsBand lang={lang} current={p.current} doneFlags={p.steps.map(s => s.done)} onStep={() => go('create')} />
    <div className="v5-row">
      <section className="v5-tiles" aria-label={c.question}>{c.tiles.map(([t, s], i) => { const Icon = TILE_ICONS[i]!; return <button type="button" key={t} className={`t${i}`} onClick={() => go(TILE_TARGETS[i]!)}><span><Icon size={26} /></span><strong>{t}</strong><small>{s}</small></button>; })}</section>
      <div className="v5-side">
        <button type="button" className="v5-dossier" onClick={() => go('create')}>
          <span><strong>{c.dossier}</strong><small>{p.complete ? c.dossierDone : c.dossierRunning}</small><small>{c.stepOf(p.current)}</small></span>
          <ArrowRight size={20} />
          <i><b style={{ width: `${(p.steps.filter(s => s.done).length / 5) * 100}%` }} /></i>
        </button>
        <ReceiveCard lang={lang} country={country} />
      </div>
    </div>
    <ModulesGrid lang={lang} onOpen={i => { const t = MODULE_TARGETS[i]!; if (t === 'ledger') onLedger(); else go(t[0], t[1]); }} />
    {!p.complete && <button type="button" className="v5-new" onClick={onNewDossier}><Plus size={18} />{c.cta}</button>}
  </div>;
}

export function V5BottomNav({ lang, space, go, onNew }: { lang: UiLang; space: Space; go: (s: Space) => void; onNew: () => void }) {
  const n = v5Copy(lang).nav;
  const item = (s: Space, Icon: typeof Home, label: string) => <button type="button" className={space === s ? 'on' : ''} aria-current={space === s ? 'page' : undefined} onClick={() => go(s)}><Icon size={21} /><span>{label}</span></button>;
  return <nav className="v5-bottom" aria-label={n[0]}>
    {item('home', Home, n[0])}{item('create', Folder, n[1])}
    <button type="button" className="v5-plus" aria-label={n[2]} onClick={onNew}><Plus size={26} /></button>
    {item('support', Headphones, n[3])}{item('settings', User, n[4])}
  </nav>;
}
