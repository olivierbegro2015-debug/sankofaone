import { useDomTranslation } from '../domTranslate';
// V5 shell (CDC-SANKOFA-ONE-V5-2026): top bar with the official logo and country menu, colours from the country flag,
// "Vos espaces" side menu, mobile bottom bar. Navigation only — no business rule here.
import { useEffect, useState, type ReactNode } from 'react';
import { ArrowUpRight, Bell, Diamond, FolderOpen, Handshake, Home, LayoutGrid, LogOut, Menu, MonitorCog, Plus, Settings, Sparkles, UserRound, X } from 'lucide-react';
import * as Flags from 'country-flag-icons/react/3x2';
import logo from '@/assets/sankofa-one-logo-bright.png';
import { L, localCountryName, setAppLang } from '../appI18n';
import { UI_LANGS, isUiLang, type UiLang } from '../i18n';
import { COUNTRIES, countryName } from '../countries';
import { aiLabel } from '../djeliPersona';
import { countryTheme } from '../countryTheme';
import { flagBand } from '../flags';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select';
import './strings';
import './homeStrings'; // footer, menu and journey rows are needed on every page, not only the home page
import './theme.css';
import './v31.css';
import './pages.css';

export type C5Nav = 'home' | 'create' | 'manage' | 'secure' | 'grow' | 'djeli' | 'dossiers' | 'countries' | 'backoffice' | 'partner' | 'settings';
/** Pages reached from the left menu by direct link (public pages, also open to signed-in users). */
export type C5Page = 'osc' | 'partners' | 'founder' | 'none';
const PAGE_LINKS: { id: Exclude<C5Page, 'none'>; label: string; href: string; icon: typeof Home }[] = [
  { id: 'partners', label: 'Devenir partenaire', href: '/partenaires', icon: Handshake },
  { id: 'founder', label: 'Le fondateur', href: '/olivier-begro', icon: UserRound },
];
export type C5Theme = 'clarte' | 'tissage' | 'horizon';
const THEME_KEY = 'sankofa.c5theme';

/** Optional V5 themes (Clarté by default, never imposed). Read after hydration. */
export function useC5Theme(): [C5Theme, (t: C5Theme) => void] {
  const [theme, setTheme] = useState<C5Theme>('clarte');
  useEffect(() => {
    const read = () => { try { const t = localStorage.getItem(THEME_KEY); setTheme(t === 'tissage' || t === 'horizon' ? t : 'clarte'); } catch { /* ignore */ } };
    read(); addEventListener('c5theme', read); return () => removeEventListener('c5theme', read);
  }, []);
  const set = (t: C5Theme) => { try { localStorage.setItem(THEME_KEY, t); } catch { /* ignore */ } setTheme(t); dispatchEvent(new Event('c5theme')); };
  return [theme, set];
}

export function CountryFlag({ code, className }: { code: string; className?: string }) {
  const F = (Flags as Record<string, (p: { title?: string; className?: string }) => ReactNode>)[code];
  return F ? <span className={className ?? 'c5-flag'} aria-hidden><F /></span> : null;
}

/** Top-bar country menu: flag + name; choosing a country opens its page directly. */
export function CountryMenu({ country }: { country: string }) {
  const named = COUNTRIES.map(c => ({ ...c, name: localCountryName(c.code, c.name) }));
  const sorted = named.sort((a, b) => a.name.localeCompare(b.name));
  const current = named.find(c => c.code === country)?.name ?? countryName(country);
  const choose = (code: string) => { try { sessionStorage.setItem('sankofa.country', code); } catch { /* ignore */ } window.location.href = `/pays/${code}`; };
  return <Select value={country} onValueChange={choose}>
    <SelectTrigger className="c5-pill c5-country-menu h-auto w-auto gap-2 rounded-full shadow-none" aria-label={`${L('Choisir pays')} : ${current}`}>
      <div className="flex items-center gap-2"><CountryFlag code={country} className="c5-flag-sm" /><span className="c5-pill-name">{current}</span></div>
    </SelectTrigger>
    <SelectContent className="max-h-80" position="popper" align="end">
      {sorted.map(c => <SelectItem key={c.code} value={c.code} textValue={c.name}>
        <span className="flex items-center gap-3"><CountryFlag code={c.code} className="c5-flag-sm" /><span>{c.name}</span></span>
      </SelectItem>)}
    </SelectContent>
  </Select>;
}

/** Signed-out navigation targets (public pages). */
export function publicNav(id: C5Nav, country?: string) {
  const q = country ? `?country=${country}` : '';
  const to: Record<C5Nav, string> = {
    home: '/', create: `/simulateur${q}`, manage: '/?mode=signin#acces', secure: '/?mode=signin#acces', grow: '/?mode=signin#acces',
    djeli: `/djeli${q}`, dossiers: '/?mode=signin#acces', countries: '/pays', backoffice: '/?mode=signin#acces', partner: '/partenaires', settings: '/?mode=signin#acces',
  };
  window.location.href = to[id];
}

interface ShellProps {
  active: C5Nav | C5Page;
  country: string;
  onNav: (id: C5Nav) => void;
  lang: UiLang;
  setLang: (l: UiLang) => void;
  children: ReactNode;
  staff?: boolean;
  partner?: boolean;
  signedIn?: boolean;
  documentsCount?: number;
  /** Optional business selector rendered at the top of the menu. */
  business?: ReactNode;
  /** Extra controls in the top bar (notifications…). */
  topExtra?: ReactNode;
  onLogout?: () => void;
  hasAlerts?: boolean;
  onAlerts?: () => void;
  footer?: ReactNode;
  /** Extra class on the root (e.g. one-app for legacy inner screens). */
  appClass?: string;
}

export function C5Shell({ active, country, onNav, lang, setLang, children, staff, partner, signedIn, documentsCount, business, topExtra, onLogout, hasAlerts, onAlerts, footer, appClass }: ShellProps) {
  setAppLang(lang);
  useDomTranslation(lang);
  const [theme] = useC5Theme();
  const [open, setOpen] = useState(false);
  const djeliName = aiLabel(country);
  const go = (id: C5Nav) => { setOpen(false); onNav(id); };
  const items: { id: C5Nav; label: string; icon: typeof Home }[] = [
    { id: 'home', label: L('Accueil'), icon: Home },
    { id: 'create', label: L('Créer'), icon: Plus },
    { id: 'manage', label: L('Gérer'), icon: LayoutGrid },
    { id: 'secure', label: L('Sécuriser'), icon: Diamond },
    { id: 'grow', label: L('Développer'), icon: ArrowUpRight },
    { id: 'djeli', label: djeliName, icon: Sparkles },
    { id: 'dossiers', label: L('Mes dossiers'), icon: FolderOpen },
  ];
  if (partner) items.push({ id: 'partner', label: L('Espace partenaire'), icon: Handshake });
  if (staff) items.push({ id: 'backoffice', label: L('Back-office'), icon: MonitorCog });
  // V3.1 mobile bar: Accueil, Dossiers, « + » Créer au centre, assistant, profil.
  const bottom: { id: C5Nav; label: string; icon: typeof Home; plus?: boolean }[] = [
    { id: 'home', label: L('Accueil'), icon: Home },
    { id: 'dossiers', label: L('Dossiers'), icon: FolderOpen },
    { id: 'create', label: L('Créer'), icon: Plus, plus: true },
    { id: 'djeli', label: djeliName, icon: Sparkles },
    { id: 'settings', label: L('Profil'), icon: Settings },
  ];
  return <div className={`c5 c5-shell ${appClass ?? ''}`} data-c5-theme={theme} dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ ...countryTheme(country), ['--one-kente' as string]: flagBand(country) }}>
    <a className="one-skip" href="#c5-content">{L('Aller au contenu')}</a>
    <header className="c5-top">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button className="c5-iconbtn c5-menu-btn" aria-label={L('Ouvrir le menu')} onClick={() => setOpen(true)}><Menu size={19} /></button>
        <button className="c5-brand" onClick={() => go('home')} aria-label={L('Sankofa One, accueil')}><img src={logo} alt="Sankofa One, par Legalis Africa" width={1146} height={226} /></button>
      </div>
      <div className="c5-top-right">
        <CountryMenu country={country} />
        <select className="c5-select c5-hide-sm" aria-label={L('Langue / Language')} value={lang} onChange={e => { if (isUiLang(e.target.value)) setLang(e.target.value); }}>{UI_LANGS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select>
        <select className="c5-select c5-lang-sm" aria-label={L('Langue / Language')} value={lang} onChange={e => { if (isUiLang(e.target.value)) setLang(e.target.value); }}>{UI_LANGS.map(([c, l]) => <option key={c} value={c} label={c === 'ar' ? 'عربي' : c.toUpperCase()}>{l}</option>)}</select>
        {topExtra}
        {onAlerts && <button className="c5-iconbtn" aria-label={L('Afficher les notifications')} onClick={onAlerts}><Bell size={17} />{hasAlerts && <i />}</button>}
        {signedIn && onLogout ? <button className="c5-iconbtn" aria-label={L('Se déconnecter')} onClick={onLogout}><LogOut size={17} /></button> : !signedIn && <a className="c5-pill c5-hide-sm" href="/?mode=signin#acces">{L('Connexion')}</a>}
      </div>
    </header>
    <div className="c5-body">
      <button className={`c5-backdrop ${open ? 'open' : ''}`} aria-label={L('Fermer le menu')} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1} />
      <aside className={`c5-side ${open ? 'open' : ''}`} aria-label={L('Navigation principale')}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="c5-side-label">{staff && active === 'backoffice' ? L('Espace staff') : L('Vos espaces')}</span>
          <button className="c5-iconbtn c5-menu-btn" aria-label={L('Fermer le menu')} onClick={() => setOpen(false)}><X size={17} /></button>
        </div>
        {business}
        {items.map(n => <button key={n.id} className={`c5-link ${active === n.id ? 'active' : ''}`} aria-current={active === n.id ? 'page' : undefined} onClick={() => go(n.id)}><n.icon size={17} />{n.label}{n.id === 'dossiers' && documentsCount ? <span className="c5-count">{documentsCount}</span> : null}</button>)}
        <div className="c5-side-sep" aria-hidden />
        {PAGE_LINKS.map(n => <a key={n.id} href={n.href} className={`c5-link ${active === n.id ? 'active' : ''}`} aria-current={active === n.id ? 'page' : undefined}><n.icon size={17} />{L(n.label)}</a>)}
        <div className="c5-side-bottom">
          <button className={`c5-link ${active === 'settings' ? 'active' : ''}`} onClick={() => go('settings')}><Settings size={17} />{L('Aide / paramètres')}</button>
        </div>
      </aside>
      <main id="c5-content" className="c5-main" tabIndex={-1}>
        {children}
        {footer}
      </main>
    </div>
    <nav className="c5-bottom" aria-label={L('Navigation mobile')}>
      {bottom.map(n => <button key={n.id} className={`${active === n.id ? 'active' : ''}${n.plus ? ' c5-bottom-plus' : ''}`} aria-current={active === n.id ? 'page' : undefined} onClick={() => go(n.id)}><n.icon size={20} /><span>{n.label}</span></button>)}
    </nav>
  </div>;
}

/** Page header vocabulary: eyebrow + headline + subtitle. */
export function C5Head({ eyebrow, title, sub }: { eyebrow: string; title: ReactNode; sub?: ReactNode }) {
  return <header><p className="c5-eyebrow">{eyebrow}</p><h1 className="c5-headline">{title}</h1>{sub && <p className="c5-sub">{sub}</p>}</header>;
}

/** Intent card (Créer, Faire une facture…) with an "Ouvrir" action. */
export function C5Card({ icon: Icon, title, text, onOpen, badge, cta }: { icon: typeof Home; title: string; text: string; onOpen: () => void; badge?: ReactNode; cta?: string }) {
  return <article className="c5-card">
    <span className="c5-glyph"><Icon size={22} /></span>
    <h3>{title}</h3>
    <p>{text}</p>
    <div className="c5-card-foot"><button className="c5-btn secondary small" onClick={onOpen}>{cta ?? L('Ouvrir')} →</button>{badge}</div>
  </article>;
}
