import { useDomTranslation } from '../domTranslate';
import { loginHref } from '../loginLink';
// V5 shell (CDC-SANKOFA-ONE-V5-2026): top bar with the official logo and country menu, colours from the country flag,
// "Vos espaces" side menu, mobile bottom bar. Navigation only — no business rule here.
import { useEffect, useState, type ReactNode } from 'react';
import { ArrowUpRight, BadgeCheck, Bell, Diamond, FolderOpen, Handshake, Home, Landmark, LayoutGrid, Lock, LogIn, LogOut, Menu, MonitorCog, Plus, Settings, Sparkles, UserRound, X } from 'lucide-react';
import { FlagImage } from '../FlagImage';
import logo from '@/assets/sankofa-one-logo-bright.webp';
import logo700 from '@/assets/sankofa-one-logo-bright-700.webp';
import { L, setAppLang } from '../appI18n';
import { UI_LANGS, isUiLang, type UiLang } from '../i18n';
import { aiLabel } from '../djeliPersona';
import { countryTheme } from '../countryTheme';
import { flagBand } from '../flags';
import { LoadErrorNotice } from '../loadError';
import './strings';
import './homeStrings'; // footer, menu and journey rows are needed on every page, not only the home page
import './theme.css';
import './v31.css';
import './pages.css';
import { CountrySearchSelect } from '../CountrySearchSelect';
import { confirmLeave } from '../unsavedWork';
import { keyboardLikely } from '../typingField';
import '../uxLotBTerms';
import { InstallAppButton } from '../InstallAppCard';
import { supabase } from '@/integrations/supabase/client';
import { isPrivateNav, isPublicNav } from './navAccess';
import { CLIENT_ONLY_KEY } from '../navAccess';
import { rememberCountryChoice } from '../countryChoice';
import '../tutorialTerms';
import '../offersTerms';
import './homeSectionsTerms';
import { Link, useNavigate } from '@tanstack/react-router';

export type C5Nav = 'home' | 'create' | 'manage' | 'secure' | 'grow' | 'djeli' | 'dossiers' | 'countries' | 'backoffice' | 'partner' | 'settings';
/** Pages reached from the left menu by direct link (public pages, also open to signed-in users). */
export type C5Page = 'osc' | 'partners' | 'founder' | 'digital' | 'tutorials' | 'offers' | 'none';
const PAGE_LINKS: { id: Exclude<C5Page, 'none'>; label: string; href: '/partenaires' | '/guichet-numerique' | '/olivier-begro' | '/tutoriels' | '/offres'; icon: typeof Home }[] = [
  { id: 'partners', label: 'Partenaires', href: '/partenaires', icon: Handshake },
  { id: 'digital', label: 'Guichet numérique', href: '/guichet-numerique', icon: Landmark },
  { id: 'founder', label: 'Le concepteur', href: '/olivier-begro', icon: UserRound },
  { id: 'offers', label: 'Nos offres', href: '/offres', icon: BadgeCheck },
  { id: 'tutorials', label: 'Tutoriels', href: '/tutoriels', icon: FolderOpen },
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


/** On phones, the bottom bar steps aside while the keyboard is open for a field (tap or key just before, or the screen shrank). */
function useTypingClass() {
  useEffect(() => {
    const root = document.documentElement;
    let lastGesture = -Infinity;
    const shrunk = () => { const vv = window.visualViewport; return !!vv && vv.height < window.innerHeight - 150; };
    const update = (el: Element | null) => { root.classList.toggle('c5-typing', keyboardLikely(el as HTMLInputElement, Date.now() - lastGesture, shrunk())); };
    // A tap on the field that already has the cursor also opens the keyboard.
    const gesture = (e: Event) => { lastGesture = Date.now(); if (e.target === document.activeElement) update(e.target as Element); };
    const on = (e: FocusEvent) => update(e.target as Element);
    const off = () => { setTimeout(() => update(document.activeElement), 0); };
    const resize = () => update(document.activeElement);
    document.addEventListener('pointerdown', gesture, true); document.addEventListener('keydown', gesture, true);
    document.addEventListener('focusin', on); document.addEventListener('focusout', off);
    window.visualViewport?.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', gesture, true); document.removeEventListener('keydown', gesture, true);
      document.removeEventListener('focusin', on); document.removeEventListener('focusout', off);
      window.visualViewport?.removeEventListener('resize', resize); root.classList.remove('c5-typing');
    };
  }, []);
}

export function CountryFlag({ code, className }: { code: string; className?: string }) {
  return <FlagImage code={code} className={className ?? 'c5-flag'} eager />;
}

/** Top-bar country menu: flag + name, searchable; choosing a country opens its page directly. */
export function CountryMenu({ country }: { country: string }) {
  const navigate = useNavigate();
  // A form with typed answers not yet saved is not left without asking.
  const choose = (code: string) => { if (!code || code.toUpperCase() === country.toUpperCase()) return; if (!confirmLeave(m => window.confirm(L(m)))) return; rememberCountryChoice(code); void navigate({ to: '/pays/$code', params: { code: code.toLowerCase() } }); };
  return <CountrySearchSelect kind="operating" variant="pill" align="end" label={L('Choisir pays')} value={country} onChange={choose}
    triggerClassName="c5-pill c5-country-menu inline-flex h-auto w-auto items-center gap-2 rounded-full shadow-none" />;
}

/** Client-space section opened by each menu entry (OneApp reads it from the hash). */
export const NAV_SPACE: Record<C5Nav, string> = { home: 'home', create: 'create', manage: 'manage', secure: 'secure', grow: 'grow', djeli: 'djeli', dossiers: 'documents', countries: 'countries', backoffice: 'admin', partner: 'partner', settings: 'settings' };
/** Section requested before sign-in, opened right after it (same tab only). */
export const SECTION_KEY = 'sankofa.section';
export { isPrivateNav };
export function rememberSection(id: C5Nav) { try { sessionStorage.setItem(SECTION_KEY, NAV_SPACE[id]); } catch { /* storage unavailable */ } }

/** Public menu targets keep the country being viewed: « / » and « /pays » would redirect to the detected or remembered country instead. */
export function publicNavHref(id: C5Nav, country?: string): string {
  const cc = country && /^[A-Za-z]{2}$/.test(country) ? country.toLowerCase() : null;
  if (id === 'partner') return cc ? `/partenaires?pays=${cc}` : '/partenaires';
  return cc ? `/pays/${cc}` : '/';
}

/** Signed-out navigation targets (public pages); private entries go through sign-in, then straight to their section. */
export function publicNav(id: C5Nav, country?: string, navigatePublic?: (href: string) => void) {
  if (isPublicNav(id)) { const href = publicNavHref(id, country); if (navigatePublic) navigatePublic(href); else window.location.href = href; return; }
  // A page may not know yet that the visitor is signed in: check the session before asking to sign in.
  void supabase.auth.getSession().then(({ data }) => {
    if (data.session) { signedInNav(id, country, navigatePublic); return; }
    rememberSection(id); window.location.href = loginHref(country, 'signin');
  }).catch(() => { rememberSection(id); window.location.href = loginHref(country, 'signin'); });
}

/** The SANKOFA ONE logo always opens the page of the client's country (the country shown by the shell). */
export const brandHref = (country: string) => /^[A-Za-z]{2}$/.test(country) ? `/pays/${country.toLowerCase()}` : '/pays/ci';

/** Signed-in navigation from a public page: the client space opens directly on the chosen section. */
export function signedInNav(id: C5Nav, country?: string, navigateClient?: (href: string) => void) {
  const href = id === 'djeli' ? `/djeli${country ? `?country=${country}` : ''}` : id === 'countries' || id === 'partner' ? publicNavHref(id, country) : id === 'home' ? '/?espace=1' : `/?espace=1#${NAV_SPACE[id]}`;
  if (navigateClient) navigateClient(href); else window.location.href = href;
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
  /** Partner application status of the signed-in user: the « Partenaires » entry then opens the partner space. */
  partnerStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  signedIn?: boolean | undefined;
  documentsCount?: number | undefined;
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
  /** Desk accounts (agency head and agents): only the desk menu, none of the other spaces. */
  deskNav?: ReactNode;
  /** Title of the restricted menu when it is not a desk (cashier). */
  sideLabel?: string;
  /** Partner and state-desk accounts (not admins): only the lower part of the menu (partner space, pages, settings). */
  partnerOnly?: boolean;
  /** Client accounts (a person or a plain company): no « Partenaires », no « Guichet numérique ». */
  clientOnly?: boolean;
}

export function C5Shell({ active, country, onNav, lang, setLang, children, staff, partner, partnerStatus, signedIn, documentsCount, business, topExtra, onLogout, hasAlerts, onAlerts, footer, appClass, deskNav, sideLabel, partnerOnly, clientOnly }: ShellProps) {
  // The pick shows at once while its translations download; otherwise the browser's follow-up change event reads the
  // previous value back and cancels the first switch.
  const [shownLang, setShownLang] = useState<UiLang>(lang);
  useEffect(() => { setShownLang(lang); }, [lang]);
  setAppLang(lang);
  useDomTranslation(lang);
  useTypingClass();
  const [theme] = useC5Theme();
  const [open, setOpen] = useState(false);
  // Public Links preload only on their own pointer/touch intent (router default), not every page when the menu opens.
  // Pages that do not pass the session (public pages) still show the right Connexion / Déconnexion control.
  const [sessionSeen, setSessionSeen] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    if (signedIn !== undefined) return;
    void supabase.auth.getSession().then(({ data }) => setSessionSeen(Boolean(data.session))).catch(() => setSessionSeen(false));
    const { data } = supabase.auth.onAuthStateChange((event, session) => { if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'INITIAL_SESSION') setSessionSeen(Boolean(session)); });
    return () => data.subscription.unsubscribe();
  }, [signedIn]);
  const isSignedIn = signedIn ?? sessionSeen ?? false;
  // Public pages do not receive the session: they reuse what the client space remembered on this device.
  const [clientSeen, setClientSeen] = useState(false);
  useEffect(() => { try { setClientSeen(sessionStorage.getItem(CLIENT_ONLY_KEY) === '1'); } catch { /* storage unavailable */ } }, []);
  const hidePartnerPages = !staff && (clientOnly ?? (isSignedIn && clientSeen));
  const logout = onLogout ?? (() => { void supabase.auth.signOut().finally(() => { window.location.href = brandHref(country); }); });
  const djeliName = aiLabel(country);
  const offersLink = <Link key="offers" to="/offres" search={{ country }} onClick={() => setOpen(false)} className={`c5-link ${active === 'offers' ? 'active' : ''}`} aria-current={active === 'offers' ? 'page' : undefined}><BadgeCheck size={17} />{L('Nos offres')}</Link>;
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
        <Link className="c5-brand" to="/pays/$code" params={{ code: country.toLowerCase() }} onClick={() => { try { sessionStorage.setItem('sankofa.country', country.toUpperCase()); } catch { /* ignore */ } }} aria-label={L('SANKOFA ONE, accueil')}><img src={logo} srcSet={`${logo700} 700w, ${logo} 1146w`} sizes="240px" alt="SANKOFA ONE, par Legalis Africa" width={1146} height={226} /></Link>
      </div>
      <div className="c5-top-right">
        <CountryMenu country={country} />
        <select className="c5-select c5-hide-sm" aria-label={L('Langue / Language')} value={shownLang} onChange={e => { if (isUiLang(e.target.value)) { setShownLang(e.target.value); setLang(e.target.value); } }}>{UI_LANGS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select>
        <select className="c5-select c5-lang-sm" aria-label={L('Langue / Language')} value={shownLang} onChange={e => { if (isUiLang(e.target.value)) { setShownLang(e.target.value); setLang(e.target.value); } }}>{UI_LANGS.map(([c, l]) => <option key={c} value={c} label={c === 'ar' ? 'عربي' : c.toUpperCase()}>{l}</option>)}</select>
        {topExtra}
        {/* Space kept from the first paint: the install icon appears only once the browser allows it, and must not push the header. */}
        <span className="c5-install-slot"><InstallAppButton /></span>
        {onAlerts && <button className="c5-iconbtn" aria-label={L('Afficher les notifications')} onClick={onAlerts}><Bell size={17} />{hasAlerts && <i />}</button>}
        <span className="c5-session-slot">
          {/* Connexion is drawn from the first paint and only swapped in place for Déconnexion: an empty slot that fills in later reads as a jumping button. */}
          {isSignedIn ? <button className="c5-iconbtn" aria-label={L('Se déconnecter')} onClick={logout}><LogOut size={17} /></button> : <><a className="c5-pill c5-hide-sm" href={loginHref(country, 'signin')}>{L('Connexion')}</a><a className="c5-iconbtn c5-show-sm" href={loginHref(country, 'signin')} aria-label={L('Connexion')}><LogIn size={17} /></a></>}
        </span>
      </div>
    </header>
    <div className="c5-body">
      <button className={`c5-backdrop ${open ? 'open' : ''}`} aria-label={L('Fermer le menu')} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1} />
      <aside className={`c5-side ${open ? 'open' : ''}`} aria-label={L('Navigation principale')}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="c5-side-label">{deskNav ? L(sideLabel ?? 'Guichet numérique') : staff && active === 'backoffice' ? L('Espace staff') : L('Tes espaces')}</span>
          <button className="c5-iconbtn c5-menu-btn" aria-label={L('Fermer le menu')} onClick={() => setOpen(false)}><X size={17} /></button>
        </div>
        {deskNav ? <div onClickCapture={() => setOpen(false)}>{deskNav}</div> : <>
        {!partnerOnly && <>
        {business}
        {items.map(n => { const locked = !isSignedIn && isPrivateNav(n.id); return <button key={n.id} className={`c5-link ${active === n.id ? 'active' : ''}`} aria-current={active === n.id ? 'page' : undefined} aria-label={locked ? `${n.label} · ${L('Connecte-toi pour ouvrir')}` : undefined} onClick={() => go(n.id)}><n.icon size={17} />{n.label}{n.id === 'dossiers' && documentsCount ? <span className="c5-count">{documentsCount}</span> : null}{locked && <Lock size={13} className="c5-lock" aria-hidden />}</button>; }).flatMap((el, i) => items[i]?.id === 'home' ? [el, offersLink] : [el])}
        <div className="c5-side-sep" aria-hidden />
        </>}
        {/* One « Partenaires » entry: the guided page before applying, the partner space once an application exists. */}
        {!partnerOnly ? null : offersLink}
        {PAGE_LINKS.filter(n => n.id !== 'offers' && !(hidePartnerPages && (n.id === 'partners' || n.id === 'digital'))).map(n => n.id === 'partners' && (partner || partnerStatus)
          ? <button key={n.id} className={`c5-link ${active === 'partner' ? 'active' : ''}`} aria-current={active === 'partner' ? 'page' : undefined} onClick={() => go('partner')}><n.icon size={17} />{L(n.label)}<span className="c5-count">{L(partner || partnerStatus === 'APPROVED' ? 'Actif' : partnerStatus === 'PENDING' ? 'En attente' : 'À revoir')}</span></button>
          : <Link key={n.id} to={n.href} search={n.id === 'partners' ? { pays: country.toLowerCase() } : { country }} onClick={() => setOpen(false)} className={`c5-link ${active === n.id ? 'active' : ''}`} aria-current={active === n.id ? 'page' : undefined}><n.icon size={17} />{L(n.label)}</Link>)}
        <div className="c5-side-bottom">
          <InstallAppButton variant="link" onDone={() => setOpen(false)} />
          <button className={`c5-link ${active === 'settings' ? 'active' : ''}`} onClick={() => go('settings')}><Settings size={17} />{L('Aide / paramètres')}</button>
          {/* Admins and super admins: the back-office comes right after « Aide / paramètres ». */}
          {staff && <button className={`c5-link ${active === 'backoffice' ? 'active' : ''}`} aria-current={active === 'backoffice' ? 'page' : undefined} onClick={() => go('backoffice')}><MonitorCog size={17} />{L('Back-office')}</button>}
          {isSignedIn ? <button className="c5-link" onClick={() => { setOpen(false); logout(); }}><LogOut size={17} />{L('Se déconnecter')}</button>
            : <a className="c5-link" href={loginHref(country, 'signin')}><LogIn size={17} />{L('Connexion')}</a>}
        </div>
        </>}
      </aside>
      <main id="c5-content" className="c5-main" tabIndex={-1}>
        <LoadErrorNotice />
        {children}
        {footer}
      </main>
    </div>
    {!deskNav && !partnerOnly && <nav className="c5-bottom" aria-label={L('Navigation mobile')}>
      {bottom.map(n => <button key={n.id} className={`${active === n.id ? 'active' : ''}${n.plus ? ' c5-bottom-plus' : ''}`} aria-current={active === n.id ? 'page' : undefined} onClick={() => go(n.id)}><n.icon size={20} /><span>{n.label}</span></button>).flatMap((el, i) => bottom[i]?.id === 'home' ? [el, <Link key="offers" to="/offres" search={{ country }} className={`c5-bottom-link ${active === 'offers' ? 'active' : ''}`} aria-current={active === 'offers' ? 'page' : undefined}><BadgeCheck size={20} /><span>{L('Nos offres')}</span></Link>] : [el])}
    </nav>}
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
