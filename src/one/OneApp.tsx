// @ts-nocheck -- ported from the original codebase, which used a looser TypeScript config
import { PublicProfileCard } from './PublicProfileCard';
import { ReferralCard } from './ReferralCard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LockKeyhole, ArrowDownToLine, ArrowRight, Bell, BookOpen, BriefcaseBusiness, Building2, CalendarDays, Check, ChevronDown, ChevronRight, CircleHelp, CirclePlus, Clock3, FileCheck2, FileText, FolderClosed, Handshake, LayoutDashboard, Menu, MessageCircle, Plus, Search, ShieldCheck, Sparkles, TrendingUp, Wallet, X , LogOut } from 'lucide-react';
import type { Business, NotificationItem, RecordItem, ResourceKind, Session, Space, Workspace } from './types';
import { KIND_LABELS, STATUS_LABELS } from './types';
import { request, clearOfflinePrivateData } from './api';
import { supabase } from '@/integrations/supabase/client';
import { Welcome } from './Welcome';
import { startDjeliFill } from './djeliFill';
import { L, setAppLang, appLocale } from './appI18n';
import { useUiLang } from './useUiLang';
import { UI_LANGS, isUiLang } from './i18n';
import { FirstBusiness } from './FirstBusiness';
import { PartnerView } from './PartnerView';
import { ExpertAppointments } from './ExpertAppointments';
import { Marketplace, BusinessShop } from './Marketplace';
import { AdminPartners } from './AdminPartners';
import { RecordDialog } from './RecordDialog';
import { RecordsView } from './RecordsView';
import { LedgerView } from './LedgerView';
import { DocumentsView } from './DocumentsView';
import { ActivityView, SettingsView } from './SettingsView';
import { AdminView } from './AdminView';
import { DjeliChat } from './Djeli';
import { TaxPortalLinks } from './TaxPortalLinks';
import './one.css';
import './africa.css';
import './noir.css';
import { ContractReviewPanel } from './ContractReviewPanel';
import { ContractLibraryPanel } from './ContractLibraryPanel';
import { BusinessPilot, CapTable, DashboardInsights, FiscalCalendar, TreasuryCard, VatDraftCard } from './Insights';
import sidebarLogo from '@/assets/sankofa-one-logo-bright.png';
import { useNavigate } from '@tanstack/react-router';
import { countryName, countryPack } from './countries';
import { flagBand } from './flags';
import { Subscriptions } from './Subscriptions';
import { activePlan, moduleAllowed, companyFormed } from './payments';
import { OfflineBar } from './OfflineBar';
import { registerOfflineApp } from './pwa';
import atelierImage from '@/assets/sankofa-african-atelier.jpg';
import { V5Home, V5BottomNav } from './V5Home';
import './v5.css';

const spaces = [
  { id: 'create' as const, title: 'Créer', subtitle: 'Donne vie à ton projet', description: 'De ton idée à ton dossier de création, avance étape par étape.', icon: CirclePlus, color: 'orange', tag: 'Formalisation', kind: 'formalizations' as const },
  { id: 'manage' as const, title: 'Gérer', subtitle: 'Pilote ton quotidien', description: 'Factures, obligations et suivi de ton activité. Tout au même endroit.', icon: BriefcaseBusiness, color: 'blue', tag: 'My Business · Fiscalis', kind: 'invoices' as const },
  { id: 'secure' as const, title: 'Sécuriser', subtitle: 'Protège ce qui compte', description: 'Prépare tes contrats et garde le cap sur ton conformité.', icon: ShieldCheck, color: 'green', tag: 'Juridique · Veille', kind: 'contracts' as const },
  { id: 'grow' as const, title: 'Développer', subtitle: 'Ouvre de nouvelles perspectives', description: 'Structure ton financement et tes prochaines opportunités.', icon: TrendingUp, color: 'purple', tag: 'Bankability · Business Growth', kind: 'financing' as const },
];
const nav = [{ id: 'home' as const, title: 'Vue d’ensemble', icon: LayoutDashboard }, ...spaces];
const titles: Record<Space, string> = { home: 'Vue d’ensemble', create: 'Créer mon entreprise', manage: 'Gérer mon activité', secure: 'Sécuriser mon entreprise', grow: 'Développer mon entreprise', documents: 'Mes documents', activity: 'Journal d’activité', settings: 'Mon compte & paramètres', support: 'Mon assistance', partner: 'Espace partenaire', admin: L("Administration") };
const spaceForKind: Record<ResourceKind, Space> = { formalizations: 'create', invoices: 'manage', contracts: 'secure', obligations: 'manage', financing: 'grow', opportunities: 'grow', tickets: 'support', permits: 'secure', registry: 'secure' };
const money = (value: number) => new Intl.NumberFormat(appLocale(), { maximumFractionDigits: 0 }).format(value) + ' FCFA';
const date = (value: string) => new Intl.DateTimeFormat('fr-CI', { day: 'numeric', month: 'short' }).format(new Date(value));

function initialSpace(): Space {
  const value = location.hash.slice(1) as Space;
  return Object.hasOwn(titles, value) ? value : 'home';
}

export default function OneApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [activeId, setActiveId] = useState('');
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const { lang, setLang } = useUiLang();
  setAppLang(lang);
  const [space, setSpace] = useState<Space>(initialSpace);
  const [addingBusiness, setAddingBusiness] = useState(false);
  const [kind, setKind] = useState<ResourceKind>('formalizations');
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [dialog, setDialog] = useState<{ kind: ResourceKind; item?: RecordItem } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [menu, setMenu] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [plan, setPlan] = useState<ReturnType<typeof activePlan> | undefined>(undefined);
  useEffect(() => { void supabase.from('payments').select('product,status,created_at').in('product', ['TPE', 'PME']).eq('status', 'PAID').then(({ data }) => setPlan(session?.isAdmin ? 'PME' : activePlan(data ?? []))); }, [session?.user?.id ?? session]);
  const [assistant, setAssistant] = useState(false);
  const [notes, setNotes] = useState<NotificationItem[]>([]);
  const revision = useRef(0);
  const activeRef = useRef(activeId);
  activeRef.current = activeId;

  const loadSession = useCallback(async () => {
    const data = await request<Session>('/v2/session');
    setSession(data);
    setActiveId(previous => data.businesses.some(b => b.id === previous) ? previous : data.businesses[0]?.id || '');
    return data;
  }, []);
  useEffect(() => {
    const expired = () => { setSession(null); setWorkspace(null); setActiveId(''); setDialog(null); };
    addEventListener('one:session-expired', expired);
    return () => removeEventListener('one:session-expired', expired);
  }, []);
  useEffect(() => {
    let live = true;
    const load = async (signedIn: boolean) => {
      if (!signedIn) { clearOfflinePrivateData(); if (live) { setSession(null); setWorkspace(null); setActiveId(''); setInitializing(false); } return; }
      try { const data = await request<Session>('/v2/session'); if (live) { setSession(data); setActiveId(p => data.businesses.some(b => b.id === p) ? p : data.businesses[0]?.id || ''); } }
      catch { if (live) setSession(null); }
      finally { if (live) setInitializing(false); }
    };
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'INITIAL_SESSION') setTimeout(() => void load(Boolean(s)), 0);
    });
    return () => { live = false; sub.subscription.unsubscribe(); };
  }, []);
  const refresh = useCallback(async () => {
    if (!activeId) return;
    const run = ++revision.current;
    setLoading(true); setError('');
    try {
      const data = await request<Workspace>(`/v2/businesses/${activeId}/workspace`);
      if (activeRef.current === activeId && run === revision.current) setWorkspace(data);
    } catch (e) {
      if (activeRef.current === activeId && run === revision.current) setError((e as Error).message);
    } finally {
      if (activeRef.current === activeId && run === revision.current) setLoading(false);
    }
  }, [activeId]);
  useEffect(() => { void registerOfflineApp(); startDjeliFill(); }, []);
  useEffect(() => { setWorkspace(null); setDialog(null); setSearch(''); void refresh(); }, [refresh]);
  useEffect(() => {
    const onHash = () => { const next = initialSpace(); setSpace(next); };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => { if (session) void request<NotificationItem[]>('/v2/notifications').then(setNotes).catch(() => {}); }, [session]);
  useEffect(() => {
    if (!notifications || !session) return;
    void request<NotificationItem[]>('/v2/notifications').then(setNotes).catch(() => {});
    void request('/v2/notifications', { method: 'POST' }).then(() => setNotes(current => current.map(n => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })))).catch(() => {});
  }, [notifications, session]);
  const go = (next: Space, nextKind?: ResourceKind) => {
    setSpace(next); setMenu(false); setNotifications(false); setSearch(''); setLedgerOpen(false);
    location.hash = next;
    setKind(nextKind || spaces.find(s => s.id === next)?.kind || (next === 'support' ? 'tickets' : kind));
  };
  const business = session?.businesses.find(b => b.id === activeId);
  useEffect(() => { if (session && new URLSearchParams(window.location.search).get('offre')) { go('settings'); setTimeout(() => document.getElementById('abonnement')?.scrollIntoView({ block: 'start' }), 300); } }, [!!session]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const root = document.documentElement; root.style.setProperty('--one-kente', flagBand(business?.country ?? 'CI')); return () => { root.style.removeProperty('--one-kente'); }; }, [business?.country]);
  const current = workspace?.business.id === activeId ? workspace : null;
  const openNew = (nextKind: ResourceKind) => setDialog({ kind: nextKind });
  const records = current?.records || [];
  const formed = Boolean(session?.isAdmin) || companyFormed(records);
  const tasks = records.filter(r => !['CLOSED', 'WON', 'LOST', 'REVOKED'].includes(r.status));
  const matches = search.trim() ? records.filter(r => `${r.title} ${L(KIND_LABELS[r.kind] ?? String(r.kind))}`.toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr'))) : [];

  const navigate = useNavigate();
  async function logout() {
    try {
      await supabase.auth.signOut();
      setSession(null); setWorkspace(null); setActiveId(''); setDialog(null);
      history.replaceState(null, '', '/');
      void navigate({ to: '/', replace: true });
    } catch (e) { setError((e as Error).message); }
  }

  if (initializing) return <div className="one-boot" role="status"><span className="one-wordmark">SANKOFA <b>one</b></span><p>Ouverture de ton espace…</p></div>;
  if (!session) return <Welcome />;

  return <div className="one-app">
    <a className="one-skip" href="#one-content">Aller au contenu</a>
    {menu && <button className="one-mobile-backdrop" aria-label={L("Fermer le menu")} onClick={() => setMenu(false)} />}
    <aside className={`one-sidebar ${menu ? 'is-open' : ''}`} aria-label={L("Navigation principale")}>
      <button className="one-brand" onClick={() => go('home')} aria-label={L("Sankofa One, accueil")}><img className="one-sidebar-logo" src={sidebarLogo} alt="Sankofa One, par Legalis Africa" width={1146} height={226} /></button>
      <div className="one-business-select"><span className="one-business-avatar"><Building2 size={19} /></span><div><label htmlFor="one-business">Mon entreprise</label><select id="one-business" value={activeId} onChange={e => { setActiveId(e.target.value); setNotifications(false); }}>{session.businesses.map(b => <option value={b.id} key={b.id}>{b.name}</option>)}</select></div><ChevronDown size={15} aria-hidden="true" /></div>
      <span className="one-nav-label">{L('VOTRE ESPACE')}</span>
      <nav>{nav.map(n => <button key={n.id} className={`one-nav-item ${space === n.id ? 'active' : ''}`} onClick={() => go(n.id)} aria-current={space === n.id ? 'page' : undefined}><n.icon size={19} /><span>{L(n.title)}</span>{space === n.id && <span className="one-nav-dot" />}</button>)}</nav>
      <div className="one-nav-divider" />
      <nav><button className={`one-nav-item ${space === 'documents' ? 'active' : ''}`} onClick={() => go('documents')}><FolderClosed size={19} />{L('Mes documents')}{current && current.documents.length > 0 && <span className="one-nav-count">{current.documents.length}</span>}</button><button className={`one-nav-item ${space === 'activity' ? 'active' : ''}`} onClick={() => go('activity')}><Clock3 size={19} />{L('Activité')}</button></nav>
      <div className="one-nav-divider" /><nav><button className={`one-nav-item ${space === 'partner' ? 'active' : ''}`} onClick={() => go('partner')} aria-current={space === 'partner' ? 'page' : undefined}><Handshake size={19} />{L('Espace partenaire')}</button></nav>
      {session.isAdmin && <><div className="one-nav-divider" /><nav><button className={`one-nav-item ${space === 'admin' ? 'active' : ''}`} onClick={() => go('admin')} aria-current={space === 'admin' ? 'page' : undefined}><ShieldCheck size={19} />{L('Administration')}{space === 'admin' && <span className="one-nav-dot" />}</button></nav></>}
      <div className="one-sidebar-bottom"><div className="one-help-card"><span className="one-help-icon"><MessageCircle size={19} /></span><strong>{L("On avance ensemble ?")}</strong><p>{L("Une question, un dossier ?")}<br />{L("Ton équipe t’accompagne.")}</p><button onClick={() => go('support')}>{L("Contacter l’assistance")} <ArrowRight size={14} /></button></div><button className={`one-profile ${space === 'settings' ? 'active' : ''}`} onClick={() => go('settings')}><span className="one-avatar">{session.user.name.split(' ').map(n => n[0]).slice(0, 2).join('')}</span><span><strong>{session.user.name}</strong><small>Mon compte & paramètres</small></span><ChevronRight size={15} /></button><button className="one-logout-btn" onClick={() => void logout()}><LogOut size={16} />{L("Se déconnecter")}</button></div>
    </aside>
    <div className="one-main">
      <header className="one-topbar"><select className="wl-lang" aria-label={L("Langue / Language")} value={lang} onChange={e => { if (isUiLang(e.target.value)) setLang(e.target.value); }}>{UI_LANGS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select><div className="one-breadcrumb"><button className="one-icon-button one-menu-button" aria-label={L("Ouvrir le menu")} onClick={() => setMenu(true)}><Menu size={22} /></button><img className="v5-topbar-logo" src={sidebarLogo} alt="Sankofa One" width={1146} height={226} /><span>{L("Mon espace")}</span><ChevronRight size={13} /><strong>{L(titles[space])}</strong></div><div className="one-topbar-right"><div className="one-search"><Search size={17} /><input aria-label={L("Rechercher dans mes dossiers")} placeholder={L("Rechercher un dossier…")} value={search} onChange={e => setSearch(e.target.value)} /><span>⌕</span>{search && <div className="one-search-results"><strong>{L("Dans cette entreprise")}</strong>{matches.length ? matches.slice(0, 7).map(r => <button key={r.id} onClick={() => { go(spaceForKind[r.kind], r.kind); setDialog({ kind: r.kind, item: r }); }}><FileText size={16} /><span>{r.title}<small>{L(KIND_LABELS[r.kind] ?? String(r.kind))}</small></span><ArrowRight size={14} /></button>) : <p>{L("Aucun dossier trouvé.")}</p>}</div>}</div><span className="one-country"><span>{countryPack(business?.country ?? 'CI')?.flag}</span>{countryName(business?.country ?? 'CI')}</span><button className={`one-icon-button ${notifications ? 'selected' : ''}`} aria-label={L("Afficher les notifications")} aria-expanded={notifications} onClick={() => setNotifications(v => !v)}><Bell size={20} />{(tasks.length > 0 || notes.some(n => !n.readAt)) && <i />}</button><button className="one-logout-btn" onClick={() => void logout()} aria-label={L("Se déconnecter")}><LogOut size={16} /><span>{L("Se déconnecter")}</span></button></div>{notifications && <section className="one-notification-panel" aria-label={L("Notifications")}><div><strong>{L("Notifications")}</strong><button className="one-icon-button" aria-label={L("Fermer les notifications")} onClick={() => setNotifications(false)}><X size={17} /></button></div>{notes.length > 0 && <>{notes.slice(0, 5).map(n => <div key={n.id} className="one-notification-item"><span className="one-note-icon"><Bell size={16} /></span><span><strong>{n.title}</strong><small>{n.body} · {date(n.createdAt)}</small></span></div>)}</>}{tasks.length ? tasks.slice(0, 5).map(r => <button key={r.id} onClick={() => go(spaceForKind[r.kind], r.kind)}><span className="one-note-icon"><Clock3 size={17} /></span><span><strong>{r.title}</strong><small>{L(STATUS_LABELS[r.status] ?? String(r.status)) || r.status} · {date(r.updatedAt)}</small></span><ChevronRight size={16} /></button>) : !notes.length && <p>{L("Aucune action en attente pour cette entreprise.")}</p>}</section>}</header>
      <main id="one-content" className="one-content" tabIndex={-1}>
        <div className="one-context-line"><span><span className="one-live-dot" /> {L("Ton espace Sankofa One")}</span><span>{new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}</span></div>
        <OfflineBar onSynced={refresh} />
        {error && <div className="one-error" role="alert">{error} <button onClick={() => void refresh()}>{L("Réessayer")}</button></div>}
        {space === 'partner' && !addingBusiness ? <><PageHeading title={L("Espace partenaire")} description={L("Crée et accompagne les entreprises de tes clients avec Sankofa One.")} eyebrow="RÉSEAU DE PARTENAIRES" /><PartnerView onCreateClient={() => setAddingBusiness(true)} onOpenClient={id => { setActiveId(id); go('home'); }} /></> : !business || addingBusiness ? <FirstBusiness onCreated={async id => { setAddingBusiness(false); await loadSession(); setActiveId(id); go('home'); }} /> : !current ? <div className="one-loading" role="status">{error ? L("Les données ne sont pas disponibles.") : L("Chargement de ton entreprise…")}</div> : <>
          {space === 'home' && <>
            <div className="one-page-heading v5-heading-actions"><div><span className="one-eyebrow">{L('Tableau de bord de')} {session.user.name}</span><p>{L('Une vision claire. Les bonnes actions. Ton entreprise avance.')}</p></div><button className="one-button primary" onClick={() => openNew('formalizations')}><Plus size={17} />{L('Nouvelle démarche')}</button></div>
            <V5Home lang={lang} userName={session.user.name} workspace={current} country={business.country} go={go} onNewDossier={() => go('create')} />
            <section className="one-hero" aria-label={L("Ton entreprise")}><img className="one-africa-image" src={atelierImage} alt="" width={1536} height={1024} loading="lazy" /><div className="one-hero-copy"><span className="one-hero-overline"><span className="one-outline-icon"><Building2 size={15} /></span> {L("VOTRE ENTREPRISE, UN SEUL ESPACE")}</span><h2>{business.name}</h2><p>{business.legalForm} <span>·</span> {business.city || countryName(business.country)} <span>·</span> {business.activity || 'Projet entrepreneurial'}</p><div className="one-hero-bottom"><span className="one-hero-status"><span />{business.status === 'DRAFT' ? L("Fiche entreprise · À compléter") : L("Fiche entreprise · Démonstration")}</span><button onClick={() => go('settings')}>{L("Voir ma fiche entreprise")} <ArrowRight size={15} /></button></div></div></section>
            <section className="one-metrics" aria-label={L("Indicateurs de mon entreprise")}><Metric icon={FileText} label={L('Dossiers en cours')} value={String(records.filter(r => r.kind === 'formalizations' && r.status !== 'CLOSED').length)} sub={L("Ton parcours de création")} onClick={() => go('create')} /><Metric icon={Wallet} label={L('Factures préparées')} value={money(records.filter(r => r.kind === 'invoices').reduce((sum, r) => sum + Number(r.data.amount || 0), 0))} sub={L("Montants brouillons · hors taxes")} onClick={() => go('manage', 'invoices')} /><Metric icon={CalendarDays} label={L("Obligations à suivre")} value={String(records.filter(r => r.kind === 'obligations' && r.status !== 'CLOSED').length)} sub={L("Garde une longueur d’avance")} onClick={() => go('manage', 'obligations')} /><Metric icon={FolderClosed} label={L("Documents au coffre")} value={String(current.documents.length)} sub={L("Tes pièces, bien organisées")} onClick={() => go('documents')} /></section>
            <DashboardInsights workspace={current} onDeadlines={() => go('manage', 'obligations')} onDjeli={() => setAssistant(true)} />
            <div className="one-section-heading"><div><h2>{L('Quatre espaces. Toutes tes ambitions.')}</h2><p>{L('Le bon accompagnement, à chaque étape de ton entreprise.')}</p></div><span className="one-label-neutral">{L("VOTRE PARCOURS ONE")}</span></div>
            <section className="one-space-grid" aria-label={L("Les quatre espaces")}>{spaces.map((s, i) => <button key={s.id} className={`one-space-card ${s.color}`} onClick={() => go(s.id)}><div className="one-space-top"><span className="one-space-icon"><s.icon size={23} strokeWidth={1.7} /></span><span className="one-space-number">0{i + 1}</span></div><h3>{L(s.title)}<ArrowRight size={19} /></h3><strong>{L(s.subtitle)}</strong><p>{L(s.description)}</p><span className="one-space-tag">{s.tag}</span></button>)}</section>
            <div className="one-dashboard-lower"><section className="one-panel one-recent"><div className="one-panel-heading"><div><h2>{L('Tes prochaines actions')}</h2><p>{L('L’essentiel pour continuer à avancer.')}</p></div><button className="one-text-button" onClick={() => go('activity')}>{L("Toute l’activité")} <ArrowRight size={14} /></button></div>{tasks.length ? tasks.slice(0, 4).map(r => <button className="one-action-row" key={r.id} onClick={() => go(spaceForKind[r.kind], r.kind)}><span className={`one-action-icon ${spaces.find(s => s.id === spaceForKind[r.kind])?.color || 'blue'}`}><FileText size={18} /></span><span><strong>{r.title}</strong><small>{L(KIND_LABELS[r.kind] ?? String(r.kind))} · Modifié le {date(r.updatedAt)}</small></span><span className="one-status">{L(STATUS_LABELS[r.status] ?? String(r.status)) || r.status}</span><ChevronRight size={16} /></button>) : <div className="one-empty-small"><FileCheck2 size={29} /><strong>{L("Tu pars sur de bonnes bases.")}</strong><p>{L("Crée une démarche, une facture ou ajoute ton premier document.")}</p><button className="one-text-button" onClick={() => openNew('formalizations')}>{L("Commencer")} <ArrowRight size={15} /></button></div>}</section><section className="one-advice"><span className="one-advice-kicker"><Sparkles size={16} /> {L("LE CONSEIL ONE")}</span><h2>{L("Un dossier bien préparé,")}<br />{L("c’est déjà un pas de gagné.")}</h2><p>{L("Centralise tes pièces dès maintenant. Tu les retrouveras dans tous tes parcours, sans nouvelle saisie.")}</p><button onClick={() => go('documents')}>{L("Organiser mes documents")} <ArrowRight size={16} /></button><span className="one-advice-bottom"><ShieldCheck size={15} /> {L("Ton entreprise reste le fil conducteur.")}</span></section></div>
            <section className="one-quick-actions"><span>{L('UN RACCOURCI ?')}</span><button onClick={() => openNew('invoices')}><Plus size={15} />{L('Une facture')}</button><button onClick={() => openNew('contracts')}><Plus size={15} />{L('Un contrat')}</button><button onClick={() => openNew('obligations')}><Plus size={15} />{L('Une obligation')}</button><button onClick={() => openNew('financing')}><Plus size={15} />{L('Un financement')}</button></section>
          </>}
          {space === 'grow' && <a className="one-button primary one-legalis-link" href="https://www.legalisafrica1.com" target="_blank" rel="noopener noreferrer">{L("Assistance juridique, fiscale et comptable · Legalis Africa")} <ArrowRight size={15} /></a>}
          {['manage', 'secure', 'grow'].includes(space) && !formed && <section className="one-plan-lock" aria-label={L("Entreprise à créer")}><LockKeyhole size={28} /><h1>{L(titles[space])}</h1><p>{L("Termine d’abord la création de ton entreprise : ce module s’ouvre dès l’immatriculation réalisée, puis avec un abonnement.")}</p><button className="one-button primary" onClick={() => go('create')}>{L("Continuer ma création")} <ArrowRight size={16} /></button></section>}
          {['manage', 'secure', 'grow'].includes(space) && formed && plan !== undefined && !moduleAllowed(plan, space) && <section className="one-plan-lock" aria-label={L("Abonnement requis")}><LockKeyhole size={28} /><h1>{L(titles[space])}</h1><p>{space === 'manage' ? L("Abonne-toi pour utiliser Gérer : TPE 5 000 FCFA / mois (Gérer) ou PME 15 000 FCFA / mois (Gérer, Sécuriser, Développer).") : plan === 'TPE' ? L("Ton abonnement TPE inclut uniquement Gérer. Passe à l’abonnement PME (15 000 FCFA / mois) pour ce module.") : L("Ce module est inclus dans l’abonnement PME à 15 000 FCFA / mois.")}</p><button className="one-button primary" onClick={() => go('settings')}>{L("Voir les abonnements")} <ArrowRight size={16} /></button></section>}
          {(['create', 'support'].includes(space) || (['manage', 'secure', 'grow'].includes(space) && formed && moduleAllowed(plan ?? null, space))) && <>
            <div className="one-page-heading"><div><span className="one-eyebrow">{space === 'support' ? L("UNE ÉQUIPE À VOS CÔTÉS") : spaces.find(s => s.id === space)?.tag.toUpperCase()}</span><h1>{L(titles[space])}</h1><p>{space === 'create' ? L("Un dossier unique, des étapes claires et tes pièces à portée de main.") : space === 'manage' ? L("Prépare tes opérations et suis tes obligations en toute clarté.") : space === 'secure' ? L("Des contrats préparés avec soin et des échéances suivies.") : space === 'grow' ? L("Prépare les prochaines étapes de ton croissance.") : L("Décris ton besoin et retrouve l’historique de tes demandes.")}</p></div>{!(space === 'manage' && ledgerOpen) && <button className="one-button primary" onClick={() => openNew(kindForSpace(space, kind))}><Plus size={17} />{L(newLabels[kindForSpace(space, kind)])}</button>}</div>
            <div className="one-tabs" role="tablist" aria-label={L("Rubriques")}>{tabsForSpace(space).map(t0 => ({ ...t0, label: L(t0.label) })).map(t => <button key={t.kind} role="tab" aria-selected={!ledgerOpen && kindForSpace(space, kind) === t.kind} className={!ledgerOpen && kindForSpace(space, kind) === t.kind ? 'active' : ''} onClick={() => { setKind(t.kind); setLedgerOpen(false); }}>{t.label}<span>{records.filter(r => r.kind === t.kind).length}</span></button>)}{space === 'manage' && <button role="tab" aria-selected={ledgerOpen} className={ledgerOpen ? 'active' : ''} onClick={() => setLedgerOpen(true)}>Comptabilité<span>{current.journal?.length || 0}</span></button>}</div>
            {space === 'create' && <div className="one-process-strip">{['Projet & forme juridique', 'Identité & siège', 'Pièces & revue', 'Dépôt assisté'].map((t, i) => <span key={t}><b>{i + 1}</b>{t}{i < 3 && <ChevronRight size={15} />}</span>)}</div>}
            {space === 'grow' && kindForSpace(space, kind) === 'financing' && <Bankability workspace={current} onDocuments={() => go('documents')} />}
            {space === 'secure' && <div className="one-info-banner"><ShieldCheck size={20} /><span>Les contrats sont des projets à relire. La signature électronique et les démarches d’agrément nécessitent un prestataire habilité et des règles validées.</span></div>}
            {space === 'manage' && !ledgerOpen && kindForSpace(space, kind) === 'obligations' && <FiscalCalendar workspace={current} />}
            {space === 'manage' && !ledgerOpen && kindForSpace(space, kind) === 'invoices' && <BusinessPilot workspace={current} />}
            {space === 'manage' && ledgerOpen && <TreasuryCard workspace={current} />}
            {space === 'manage' && ledgerOpen && <VatDraftCard workspace={current} />}
            {space === 'secure' && kindForSpace(space, kind) === 'registry' && <CapTable workspace={current} />}
            {space === 'secure' && kindForSpace(space, kind) === 'contracts' && <ContractLibraryPanel business={business} onGenerated={() => void refresh()} />}
            {space === 'secure' && kindForSpace(space, kind) === 'contracts' && <ContractReviewPanel business={business} documents={current.documents} />}
            {space === 'manage' && ledgerOpen ? <LedgerView key={activeId} business={business} entries={current.journal || []} documents={current.documents} onRefresh={() => void refresh()} /> : <RecordsView key={`${activeId}-${kindForSpace(space, kind)}`} kind={kindForSpace(space, kind)} business={business} items={records.filter(r => r.kind === kindForSpace(space, kind))} documents={current.documents} onRefresh={() => void refresh()} onCreate={() => openNew(kindForSpace(space, kind))} onEdit={item => setDialog({ kind: item.kind, item })} />}
            {space === 'manage' && business.country === 'CI' && <TaxPortalLinks />}
            {space === 'manage' && <div className="one-info-banner"><BookOpen size={20} /><span>Fiscalis : aucun taux ni calendrier fiscal n’est présumé. Tes montants sont préparatoires ; certification DGI, encaissement et comptabilisation nécessitent leurs circuits validés.</span></div>}
            {space === 'grow' && <div className="one-info-banner"><Handshake size={20} /><span>Le dossier de financement prépare une analyse du dossier. Aucun crédit n’est promis et aucun document n’est transmis à une banque depuis cet environnement.</span></div>}
          </>}
          {space === 'support' && <><ExpertAppointments key={'ap'+activeId} businessId={business.id} isOwner={business.role === 'OWNER'} /><Marketplace key={'mk'+activeId} businessId={business.id} isOwner={business.role === 'OWNER'} /></>}
          {space === 'documents' && <><PageHeading title={L("Tes documents, bien gardés.")} description={L("Un coffre par entreprise. Des originaux conservés et une empreinte vérifiable.")} eyebrow="LE SOCLE DE VOS DÉMARCHES" /><DocumentsView key={activeId} business={business} documents={current.documents} onRefresh={() => void refresh()} /></>}
          {space === 'activity' && <><PageHeading title={L("Chaque action laisse une trace.")} description={L("Créations, modifications et téléchargements horodatés dans ton entreprise.")} eyebrow="JOURNAL D’ACTIVITÉ" /><ActivityView key={activeId} items={current.audit} /></>}
          {space === 'settings' && <><PageHeading title={L("Un compte, tes entreprises.")} description={L("Retrouve ton contexte et l’état des services connectés.")} eyebrow="ONE ID & BUSINESS CORE" /><Subscriptions /><ReferralCard /><PublicProfileCard key={'pp'+business.id} business={business} />{business.role === 'OWNER' && <BusinessShop key={'shop'+business.id} businessId={business.id} />}<SettingsView key={activeId} session={session} business={business} connectors={current.connectors} onBusinessCreated={async id => { await loadSession(); setActiveId(id); }} onLogout={() => void logout()} /></>}
          {space === 'admin' && session.isAdmin && <><PageHeading title={L("La plateforme, en un coup d’œil.")} description={L("Suivi des dossiers, revue des documents générés et supervision des opérations.")} eyebrow="BACK-OFFICE LEGALIS AFRICA" /><AdminView /><AdminPartners /></>}
          <footer className="one-footer"><span>SANKOFA ONE <span>·</span> {L('Par LEGALIS AFRICA')}</span><span><ShieldCheck size={13} />{countryName(business.country)} · {L('Contexte préparatoire')}</span><button onClick={() => go('support')}>{L("Besoin d’aide ?")} <ArrowRight size={13} /></button></footer>
        </>}
      </main>
      <button className="one-assistant-button" onClick={() => setAssistant(v => !v)} aria-expanded={assistant}><Sparkles size={18} /><span>{L('Djeli, ton IA')}</span>{assistant ? <X size={16} /> : <span className="one-assistant-dot" />}</button>
      {assistant && <section className="one-guide" aria-label={L("Guide ONE")}><div><span className="one-guide-icon"><Sparkles size={20} /></span><h2>{L("Ta prochaine étape ?")}</h2><button className="one-icon-button" aria-label={L("Fermer le guide")} onClick={() => setAssistant(false)}><X size={18} /></button></div><p>{L("Un guide pour t’orienter dans ONE. Les actes engageants restent soumis à ta validation et aux professionnels habilités.")}</p>{[{ text: L("Je souhaite créer une entreprise"), target: 'create' as Space }, { text: L("Je prépare ma première facture"), target: 'manage' as Space }, { text: L("Je cherche à financer mon projet"), target: 'grow' as Space }].map(q => <button key={q.text} onClick={() => { go(q.target); setAssistant(false); }}>{q.text}<ArrowRight size={16} /></button>)}<small>{L("Guide de navigation · pas de conseil juridique personnalisé.")}</small><DjeliChat country={business?.country} /></section>}
    </div>
    {session && <V5BottomNav lang={lang} space={space} go={go} onNew={() => business ? openNew('formalizations') : go('create')} />}
    {dialog && business && <RecordDialog key={`${activeId}-${dialog.kind}-${dialog.item?.id || 'new'}`} kind={dialog.kind} business={business} item={dialog.item} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); void refresh(); }} />}
    {loading && current && <span className="one-refresh-indicator" role="status">{L("Actualisation…")}</span>}
  </div>;
}

function PageHeading({ title, description, eyebrow }: { title: string; description: string; eyebrow: string }) {
  return <div className="one-page-heading"><div><span className="one-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div></div>;
}
function Metric({ icon: Icon, label, value, sub, onClick }: { icon: typeof FileText; label: string; value: string; sub: string; onClick: () => void }) {
  return <button className="one-metric" onClick={onClick}><span className="one-metric-label"><Icon size={16} />{label}</span><strong>{value}</strong><small>{sub}</small></button>;
}
const newLabels: Record<ResourceKind, string> = { formalizations: 'Nouvelle démarche', invoices: 'Nouvelle facture', contracts: 'Nouveau contrat', obligations: 'Nouvelle obligation', financing: 'Préparer un financement', opportunities: 'Nouvelle opportunité', tickets: 'Nouvelle demande', permits: L("Préparer un agrément"), registry: L("Nouvelle inscription") };
function tabsForSpace(space: Space): { kind: ResourceKind; label: string }[] {
  if (space === 'create') return [{ kind: 'formalizations', label: L("Mes démarches") }];
  if (space === 'manage') return [{ kind: 'invoices', label: L("Factures & ventes") }, { kind: 'obligations', label: L("Fiscalis & échéances") }];
  if (space === 'secure') return [{ kind: 'contracts', label: L("Contrats") }, { kind: 'permits', label: L("Agréments") }, { kind: 'registry', label: L("Registre légal") }, { kind: 'obligations', label: L("Veille & conformité") }];
  if (space === 'grow') return [{ kind: 'financing', label: L("Dossiers de financement") }, { kind: 'opportunities', label: L("Opportunités & CRM") }];
  return [{ kind: 'tickets', label: L("Mes demandes") }];
}
function kindForSpace(space: Space, selected: ResourceKind): ResourceKind {
  const tabs = tabsForSpace(space);
  return tabs.some(t => t.kind === selected) ? selected : tabs[0].kind;
}
function Bankability({ workspace, onDocuments }: { workspace: Workspace; onDocuments: () => void }) {
  const categories = ['Identité', 'Juridique', 'Financier', 'Fiscal'];
  const met = categories.filter(c => workspace.documents.some(d => c === 'Financier' ? ['Financier', 'Financement', 'Comptabilité'].includes(d.category) : d.category === c));
  return <section className="one-bankability"><div><span className="one-eyebrow">BANKABILITY · PRÉPARATION DU DOSSIER</span><h2>Rends ton projet plus lisible.</h2><p>Cette checklist mesure la présence de pièces, sans évaluer leur validité ni ton solvabilité.</p><div className="one-checklist">{categories.map(c => <span key={c} className={met.includes(c) ? 'done' : ''}>{met.includes(c) ? <Check size={14} /> : <span className="one-check-circle" />}{c}</span>)}</div><button className="one-text-button" onClick={onDocuments}>Compléter les pièces <ArrowRight size={15} /></button><ol className="one-fin-steps"><li className={workspace.business?.name ? 'done' : ''}><b>01</b><span><strong>Présenter ton activité</strong><small>Profil de l’entreprise renseigné</small></span></li><li className={met.length === 4 ? 'done' : ''}><b>02</b><span><strong>Réunir les pièces</strong><small>{met.length} catégorie{met.length > 1 ? 's' : ''} sur 4 dans ton coffre</small></span></li><li><b>03</b><span><strong>Préparer le dossier de financement</strong><small>Analyse par un professionnel, sans promesse de crédit</small></span></li></ol></div><div className="one-completion"><strong>{met.length}<small>/ 4</small></strong><span>catégories documentées</span><div><i style={{ width: `${met.length * 25}%` }} /></div></div></section>;
}

