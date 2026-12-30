import './lotBTerms';
import { detailsPreference, rememberDetails } from './detailsPreference';
import { groupNotes } from './noteGroups';
import { confirmLeave } from './unsavedWork';
import { WhatsAppLinkCard } from './WhatsAppLinkCard';
import './v5/homeSectionsTerms';
import './documentPhotoTerms';
import { businessLabel, lastEntryDay } from './businessLabel';
import '@/one/v5/plainTerms';
import { takeRememberedNext } from './nextPath';
import { Suspense, lazy, type ComponentType, startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { BookOpenCheck, LockKeyhole, Plane, ArrowDownToLine, ArrowRight, BookOpen, BriefcaseBusiness, Building2, CalendarDays, Check, ChevronDown, ChevronRight, CircleHelp, CirclePlus, Clock3, FileCheck2, FileText, FolderClosed, Handshake, LayoutDashboard, Menu, MessageCircle, Plus, Search, ShieldCheck, Sparkles, TrendingUp, Wallet, X , LogOut } from 'lucide-react';
import type { Business, NotificationItem, RecordItem, ResourceKind, Session, Space, Workspace } from './types';
import { KIND_LABELS, STATUS_LABELS } from './types';
import { request, clearOfflinePrivateData, setDemoRoute } from './api';
import { latestRequest } from './latestRequest';
import type { InstitutionRole } from './desk/roles';
import { supabase } from '@/integrations/supabase/client';
import { startDjeliFill } from './djeliFill';
import { L, appLocale, setAppLang } from './appI18n';
import { SlideRow } from './SlideRow';
import { CLIENT_ONLY_KEY, clientOnlyMenu, partnerOnlyMenu } from './navAccess';
import './partnerSpace.css';
import { useUiLang } from './useUiLang';
import { useCountryTranslation } from './useCountryTranslation';
import { UI_LANGS, isUiLang } from './i18n';
// Back-office chargé à part (réservé à l'équipe) et préchargé dès qu'un compte staff est reconnu.
const loadAdminView = () => import('./AdminView');
import { SectionBoundary } from './SectionBoundary';
// V6 : modules métier chargés seulement quand l'écran les affiche (préchargés en tâche de fond selon le parcours probable).
import { MODULE_LOADERS, prefetchModules, likelyModules, preloadModule, type ModuleKey } from './moduleLoaders';
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- React.lazy accepts any component props.
// PER-05 : un écran qui ne se télécharge pas est redemandé une seule fois, puis SectionBoundary propose de recharger.
const lazyNamed = <M extends Record<K, ComponentType<any>>, K extends keyof M>(load: () => Promise<M>, name: K) => lazy(() => load().catch(() => new Promise(r => setTimeout(r, 800)).then(load)).then(m => ({ default: m[name] })));
const Welcome = lazyNamed(MODULE_LOADERS.welcome, 'Welcome');
const FirstBusiness = lazyNamed(MODULE_LOADERS.firstBusiness, 'FirstBusiness');
const PartnerView = lazyNamed(MODULE_LOADERS.partner, 'PartnerView');
const AgencyDeskApp = lazyNamed(() => import('./AgencyDesk'), 'AgencyDeskApp');
const DeskInvitation = lazyNamed(() => import('./AgencyDesk'), 'DeskInvitation');
const ExpertAppointments = lazyNamed(MODULE_LOADERS.experts, 'ExpertAppointments');
const TravelRequests = lazyNamed(MODULE_LOADERS.travel, 'TravelRequests');
const Marketplace = lazyNamed(MODULE_LOADERS.marketplace, 'Marketplace');
const BusinessShop = lazyNamed(MODULE_LOADERS.marketplace, 'BusinessShop');
const RecordDialog = lazyNamed(MODULE_LOADERS.recordDialog, 'RecordDialog');
const RecordsView = lazyNamed(MODULE_LOADERS.records, 'RecordsView');
const ActivityBookPanel = lazyNamed(MODULE_LOADERS.activityBook, 'ActivityBookPanel');
const CarnetPanel = lazyNamed(MODULE_LOADERS.carnet, 'CarnetPanel');
const CarnetToday = lazyNamed(MODULE_LOADERS.carnet, 'CarnetToday');
import { bookOffered } from './activityBook';
const LedgerView = lazyNamed(MODULE_LOADERS.ledger, 'LedgerView');
const DocumentsView = lazyNamed(MODULE_LOADERS.documents, 'DocumentsView');
const ActivityView = lazyNamed(MODULE_LOADERS.settings, 'ActivityView');
const SettingsView = lazyNamed(MODULE_LOADERS.settings, 'SettingsView');
const DjeliChat = lazyNamed(MODULE_LOADERS.djeli, 'DjeliChat');
const ContractReviewPanel = lazyNamed(MODULE_LOADERS.contractReview, 'ContractReviewPanel');
const ContractLibraryPanel = lazyNamed(MODULE_LOADERS.contractLibrary, 'ContractLibraryPanel');
const TaxProfileCard = lazyNamed(MODULE_LOADERS.taxProfile, 'TaxProfileCard');
const BusinessPilot = lazyNamed(MODULE_LOADERS.insights, 'BusinessPilot');
const BusinessAnalysisCard = lazyNamed(MODULE_LOADERS.analysis, 'BusinessAnalysisCard');
const CapTable = lazyNamed(MODULE_LOADERS.insights, 'CapTable');
const RegistryTools = lazyNamed(MODULE_LOADERS.insights, 'RegistryTools');
const FiscalCalendar = lazyNamed(MODULE_LOADERS.insights, 'FiscalCalendar');
const LegalWatchPanel = lazyNamed(MODULE_LOADERS.legalWatch, 'LegalWatchPanel');
const TreasuryCard = lazyNamed(MODULE_LOADERS.insights, 'TreasuryCard');
const VatDraftCard = lazyNamed(MODULE_LOADERS.insights, 'VatDraftCard');
const Subscriptions = lazyNamed(MODULE_LOADERS.subscriptions, 'Subscriptions');
const SubscriptionOffer = lazyNamed(MODULE_LOADERS.subscriptions, 'SubscriptionOffer');
const DossierExpress = lazyNamed(MODULE_LOADERS.express, 'DossierExpress');
const EntreprenantFollowup = lazyNamed(MODULE_LOADERS.entreprenant, 'EntreprenantFollowup');
const WhatsAppGate = lazyNamed(MODULE_LOADERS.whatsappGate, 'WhatsAppGate');
const RegistrationClaim = lazyNamed(MODULE_LOADERS.registrationClaim, 'RegistrationClaim');
const GererDemo = lazyNamed(MODULE_LOADERS.gererDemo, 'GererDemo');
const FundingPackPanel = lazyNamed(MODULE_LOADERS.funding, 'FundingPackPanel');
const PublicProfileCard = lazyNamed(MODULE_LOADERS.publicProfile, 'PublicProfileCard');
const ReferralCard = lazyNamed(MODULE_LOADERS.referral, 'ReferralCard');
const ClientYouthCard = lazyNamed(MODULE_LOADERS.youthCard, 'ClientYouthCard');
const sectionFallback = <div className="c5-panel c5-loading" role="status" aria-busy="true" />;
const AdminView = lazy(() => loadAdminView().then(m => ({ default: m.AdminView })));
const CorporateChanges = lazy(() => import('./CorporateChanges').then(m => ({ default: m.CorporateChanges })));
const ReviewerSpace = lazy(() => import('./ReviewerSpace').then(m => ({ default: m.ReviewerSpace })));
import { TaxPortalLinks } from './TaxPortalLinks';
import './one.css';
import './africa.css';
import { BootScreen } from './v5/BootScreen';
import { useNavigate } from '@tanstack/react-router';
import { COUNTRIES, countryName, countryPack } from './countries';
import { flagBand } from './flags';
import { activePlan, moduleAllowed, companyFormed, canBookExpert } from './payments';
import { OfflineBar } from './OfflineBar';
import { accountingFramework } from './accountingFramework';
import { lockVault, saveSnapshot, unlockedFor } from './offlineVault';
import { registerOfflineApp } from './pwa';
import { C5Card, C5Head, C5Shell, CountryMenu, SECTION_KEY, useC5Theme, type C5Nav, type C5Theme } from './v5/Shell';
import { DossierSteps, DossierTrack } from './v5/DossierTrack';
import { ENTREPRENANT_ORIGIN } from './entrepreneurStatus';
import { HeroV31, CtaLink, JourneyPath, ReceivePanel, SpaceTiles } from './v5/V31';
import { journeyStep } from './v5/express';
import { TRACK_BADGE } from './v5/track';
import { aiLabel } from './djeliPersona';
import { ActivityStatusBadge, LifeStageNotice, TrustPassport } from './HomeGuidance';
import { GuidedTour } from './GuidedTour';
import { AutopilotPanel } from './Autopilot';
const CoachPanel = lazyNamed(() => import('./Coach365'), 'CoachPanel');
import type { Task } from './autopilot';
const FinanceTrajectory = lazyNamed(() => import('./Trajectoire'), 'FinanceTrajectory');
import { autoActsCountry } from './nationalLaw';
import { AdaptiveSpaces } from './v53/experience/AdaptHint';
import { isRegistrationClaim } from './existingRegistration';
import { DossierCards } from './v5/DossierCards';
import { authSecurityStatus } from './authOtp.functions';
import { IdleLock } from './IdleLock';
import { RETURN_BUSINESS_KEY } from './paymentReturn';
import { captureOfferChoice, forgetOfferChoice, readOfferChoice, saveOfferChoice } from './offerChoice';
import { idleLockApplies } from './idleLock';
import { useVisitorPrefs } from './visitorPrefs';
import { sendCampaignAttribution } from './campaignAttribution';
const FinancialStatementsPanel = lazyNamed(MODULE_LOADERS.statements, 'FinancialStatementsPanel');

const spaces = [
  { id: 'create' as const, title: 'Créer', subtitle: 'Donne vie à ton projet', description: 'De ton idée à ton dossier de création, avance étape par étape.', icon: CirclePlus, color: 'orange', tag: 'Formalisation', kind: 'formalizations' as const },
  { id: 'manage' as const, title: 'Gérer', subtitle: 'Pilote ton quotidien', description: 'Factures, obligations et suivi de ton activité. Tout au même endroit.', icon: BriefcaseBusiness, color: 'blue', tag: 'My Business · Fiscalis', kind: 'invoices' as const },
  { id: 'secure' as const, title: 'Sécuriser', subtitle: 'Protège ce qui compte', description: 'Prépare tes contrats et garde le cap sur ton conformité.', icon: ShieldCheck, color: 'green', tag: 'Juridique · Veille', kind: 'contracts' as const },
  { id: 'grow' as const, title: 'Développer', subtitle: 'Ouvre de nouvelles perspectives', description: 'Structure ton financement et tes prochaines opportunités.', icon: TrendingUp, color: 'purple', tag: 'Bankability · Business Growth', kind: 'financing' as const },
];
const NAV_LABELS: Partial<Record<Space, string>> = { home: 'Accueil', create: 'Je crée mon entreprise', manage: 'Gérer mon activité' };
const nav = [{ id: 'home' as const, title: 'Vue d’ensemble', icon: LayoutDashboard }, ...spaces];
const titles: Record<Space, string> = { home: 'Accueil', create: 'Je crée mon entreprise', manage: 'Gérer mon activité', secure: 'Sécuriser mon entreprise', grow: 'Développer mon entreprise', documents: 'Mes dossiers', activity: 'Journal d’activité', settings: 'Mon compte & paramètres', support: 'Mon assistance', partner: 'Espace partenaire', admin: L("Administration"), djeli: 'Djeli', countries: 'Choisir pays' };
const SPACE_MODULES: Partial<Record<Space, ModuleKey[]>> = { create: ['express', 'records'], manage: ['carnet', 'analysis', 'records', 'travel', 'insights', 'taxProfile', 'statements', 'activityBook'], secure: ['records', 'contractLibrary', 'contractReview', 'insights'], grow: ['records', 'funding'], documents: ['documents'], activity: ['settings'], settings: ['settings', 'subscriptions', 'referral', 'publicProfile', 'marketplace'], support: ['experts', 'marketplace', 'records'], partner: ['partner'], djeli: ['djeli'] };
const spaceForKind: Record<ResourceKind, Space> = { formalizations: 'create', invoices: 'manage', contracts: 'secure', obligations: 'manage', financing: 'grow', opportunities: 'grow', tickets: 'support', permits: 'secure', registry: 'secure' };
const date = (value: string) => new Intl.DateTimeFormat('fr-CI', { day: 'numeric', month: 'short' }).format(new Date(value));

function initialSpace(): Space {
  const value = location.hash.slice(1) as Space;
  if (Object.hasOwn(titles, value)) return value;
  // Section chosen in the menu before signing in (« Gérer », « Sécuriser »…): opened directly, once.
  let asked: string | null = null;
  try { asked = sessionStorage.getItem(SECTION_KEY); sessionStorage.removeItem(SECTION_KEY); } catch { /* storage unavailable */ }
  if (asked && Object.hasOwn(titles, asked)) { history.replaceState(null, '', `/?espace=1#${asked}`); return asked as Space; }
  return 'home';
}

export default function OneApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [waGate, setWaGate] = useState<{ phone: string } | null>(null);
  const visitor = useVisitorPrefs();
  const [visitCountry, setVisitCountry] = useState<string | undefined>(visitor.country);
  useEffect(() => { try { const c = sessionStorage.getItem('sankofa.country')?.toUpperCase(); if (c && COUNTRIES.some(x => x.code === c)) setVisitCountry(c); } catch { /* stockage indisponible */ } }, []);
  const [activeId, setActiveId] = useState('');
  const [contractMode, setContractMode] = useState<'choose' | 'prepare' | 'review'>('choose');
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  // Client space: the active company's country decides the default language; an explicit choice for that country wins.
  const { lang, setLang } = useUiLang(undefined, session?.businesses.find(b => b.id === activeId)?.country);
  setAppLang(lang);
  const [space, setSpace] = useState<Space>(initialSpace);
  const [addingBusiness, setAddingBusiness] = useState(false);
  const [cashierWa, setCashierWa] = useState(false);
  const [kind, setKind] = useState<ResourceKind>('formalizations');
  const [ledgerOpen, setLedgerOpen] = useState(false);
  // Cahier UX GER-01/02 : la même comptabilité s'ouvre sur la saisie d'une dépense, sur la synthèse seule, ou en entier.
  const [ledgerIntent, setLedgerIntent] = useState<'expense' | 'treasury' | 'all'>('all');
  // Cahier UX DOC-01/02 : « Mes dossiers » sépare le suivi des demandes de la recherche d'un document.
  const [docsTab, setDocsTab] = useState<'requests' | 'files'>('requests');
  const [advanced, setAdvanced] = useState(false);
  // Cahier UX PRO-02 : « Détail et outils avancés » reste ouvert ou fermé comme la personne l'a laissé, sur cet appareil.
  useEffect(() => { setAdvanced(detailsPreference()); }, []);
  const [dialog, setDialog] = useState<{ kind: ResourceKind; item?: RecordItem; preset?: Record<string, string | number | boolean> } | null>(null);
  const [expressStep, setExpressStep] = useState<number | undefined>(undefined);
  const [express, setExpress] = useState<string | null>(null); // 'new', a formalization id, or null = latest dossier
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [menu, setMenu] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [inviteLater, setInviteLater] = useState(false);
  // Back-office « visite du guichet en mode test » (admins only): the route is installed before the desk renders.
  const [deskDemo, setDeskDemo] = useState<{ role: InstitutionRole; roles: readonly InstitutionRole[] } | null>(null);
  const isAdmin = Boolean(session?.isAdmin);
  const startDeskDemo = useCallback((role: InstitutionRole) => {
    if (!isAdmin) return;
    void import('./desk/demo').then(m => { setDemoRoute(m.demoDeskRoute(role)); setDeskDemo({ role, roles: m.DEMO_ROLES }); window.scrollTo({ top: 0 }); });
  }, [isAdmin]);
  const stopDeskDemo = useCallback(() => { setDemoRoute(null); setDeskDemo(null); window.scrollTo({ top: 0 }); }, []);
  useEffect(() => { const on = () => startDeskDemo('NATIONAL_ADMIN'); addEventListener('one:desk-demo', on); return () => removeEventListener('one:desk-demo', on); }, [startDeskDemo]);
  useEffect(() => () => setDemoRoute(null), []);
  const [plan, setPlan] = useState<ReturnType<typeof activePlan> | undefined>(undefined);
  const [paused, setPaused] = useState(false);
  // V5.4 : abonnement propre à l'entreprise active, décidé par le serveur (un paiement pour A n'ouvre rien pour B).
  // Lot A (CDC-043) : une lecture échouée n'est jamais prise pour « pas d'abonnement » : l'état reste inconnu et on propose de réessayer.
  const [planFailed, setPlanFailed] = useState(false);
  const [planTry, setPlanTry] = useState(0);
  useEffect(() => { if (session?.user?.id) void sendCampaignAttribution(); }, [session?.user?.id]);
  useEffect(() => { setPlan(undefined); setPaused(false); setPlanFailed(false); if (!session || !activeId || session.businesses.find(b => b.id === activeId)?.role === 'CASHIER') return; let live = true; void request<{ plan: 'TPE' | 'PME' | null; state?: string }>(`/v2/businesses/${activeId}/subscription`).then(r => { if (!live) return; setPaused(!session.isAdmin && r.state === 'PAUSED'); setPlan(session.isAdmin ? 'PME' : r.plan); }).catch(() => { if (!live) return; if (session.isAdmin) setPlan('PME'); else setPlanFailed(true); }); return () => { live = false; }; }, [session?.user?.id, session?.isAdmin, activeId, planTry]); // eslint-disable-line react-hooks/exhaustive-deps
  const [assistant, setAssistant] = useState(false);
  const [notes, setNotes] = useState<NotificationItem[]>([]);
  const revision = useRef(0);
  const activeRef = useRef(activeId);
  activeRef.current = activeId;

  // Bumped whenever the account leaves (sign-out, refused session): a session read still in flight is then ignored.
  const accountEpoch = useRef(0);
  const loadSession = useCallback(async () => {
    const epoch = accountEpoch.current;
    const data = await request<Session>('/v2/session');
    if (epoch !== accountEpoch.current) return data;
    setSession(data);
    setActiveId(previous => data.businesses.some(b => b.id === previous) ? previous : data.businesses[0]?.id || '');
    return data;
  }, []);
  useEffect(() => {
    const expired = () => { accountEpoch.current++; setSession(null); setWorkspace(null); setActiveId(''); setDialog(null); };
    addEventListener('one:session-expired', expired);
    return () => removeEventListener('one:session-expired', expired);
  }, []);
  useEffect(() => {
    const authLoad = latestRequest();
    // INITIAL_SESSION puis SIGNED_IN arrivent souvent ensemble au démarrage : un seul chargement par compte.
    let loadedFor: string | null = null;
    const load = async (signedIn: boolean, isCurrent: () => boolean) => {
      if (!isCurrent()) return;
      if (!signedIn) { accountEpoch.current++; clearOfflinePrivateData(); lockVault(); setSession(null); setWaGate(null); setWorkspace(null); setActiveId(''); setInitializing(false); return; }
      try {
        // Les deux lectures partent ensemble (un aller-retour de moins) : le serveur refuse déjà /v2/session (428)
        // tant que le second facteur n'est pas validé, donc la réponse de session est ignorée si l'écran WhatsApp s'impose.
        const sessionRead = request<Session>('/v2/session');
        sessionRead.catch(() => {});
        const sec = await authSecurityStatus().catch(() => null);
        if (!isCurrent()) return;
        if (sec?.whatsapp.active && !sec.sessionVerified) { loadedFor = null; setWaGate({ phone: sec.whatsapp.phone }); setInitializing(false); return; }
        setWaGate(null);
        const data = await sessionRead; if (isCurrent()) { setSession(data); setActiveId(p => data.businesses.some(b => b.id === p) ? p : data.businesses[0]?.id || ''); } }
      catch { if (isCurrent()) { loadedFor = null; setSession(null); } }
      finally { if (isCurrent()) setInitializing(false); }
    };
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT' && event !== 'INITIAL_SESSION') return;
      const uid = s?.user.id ?? '';
      if (uid && uid === loadedFor) return;
      loadedFor = uid || null;
      const isCurrent = authLoad.begin();
      setTimeout(() => void load(Boolean(s), isCurrent), 0);
    });
    // The running load is abandoned here, so its finally no longer leaves the boot screen: do it now.
    const forget = () => { loadedFor = null; authLoad.invalidate(); setInitializing(false); };
    addEventListener('one:session-expired', forget);
    return () => { authLoad.invalidate(); sub.subscription.unsubscribe(); removeEventListener('one:session-expired', forget); };
  }, []);
  // Caissier : seul le carnet lui est ouvert, l'espace de l'entreprise n'est pas lu (le serveur le refuse de toute façon).
  const cashierOnly = session?.businesses.find(b => b.id === activeId)?.role === 'CASHIER';
  const load = useCallback(async (fresh: boolean) => {
    if (!activeId || cashierOnly) return;
    const run = ++revision.current;
    setLoading(true); setError('');
    try {
      // Première ouverture : réutilise la lecture déjà lancée au démarrage (fusion en mémoire) ; après une action : lecture fraîche.
      const data = await request<Workspace>(`/v2/businesses/${activeId}/workspace`, { fresh });
      if (activeRef.current === activeId && run === revision.current) setWorkspace(data);
    } catch (e) {
      if (activeRef.current === activeId && run === revision.current) setError((e as Error).message);
    } finally {
      if (activeRef.current === activeId && run === revision.current) setLoading(false);
    }
  }, [activeId, cashierOnly]);
  const refresh = useCallback(() => load(true), [load]);
  useEffect(() => { void registerOfflineApp(); startDjeliFill(); }, []);
  useEffect(() => { setWorkspace(null); setDialog(null); setExpress(null); setSearch(''); void load(false); }, [load]);
  useEffect(() => {
    const onHash = () => { const next = initialSpace(); setSpace(next); };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  // Sign-up confirmed from the e-mail link on the home page: resume the journey that asked for the account (partner, OSC…).
  useEffect(() => { if (!session) return; const n = takeRememberedNext(); if (n && location.pathname === '/') location.href = n; }, [session]);
  // A referral or partner link kept since sign-up is attached right after sign-in, before any first payment.
  useEffect(() => { if (!session) return; let code: string | null = null; try { code = localStorage.getItem('sankofa-parrain'); } catch { /* storage unavailable */ } if (!code) return; const referral = code; try { localStorage.removeItem('sankofa-parrain'); } catch { /* ignore */ } void import('./referrals.functions').then(m => m.claimReferral({ data: { code: referral } })).catch(() => {}); }, [session?.user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Notifications belong to one account: emptied and closed as soon as the account changes or leaves.
  const noteUser = useRef<string | undefined>(undefined);
  noteUser.current = session?.user?.id;
  useEffect(() => { setNotes([]); setNotesFailed(false); setNotifications(false); }, [session?.user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (session) void reloadNotes(); }, [session]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (session?.isAdmin) void loadAdminView().catch(() => {}); }, [session?.isAdmin]);
  const [notesFailed, setNotesFailed] = useState(false);
  const [notesAt, setNotesAt] = useState<number | null>(null);
  const reloadNotes = () => { const uid = noteUser.current; return request<NotificationItem[]>('/v2/notifications').then(n => { if (uid !== noteUser.current) return; setNotesFailed(false); setNotes(n); setNotesAt(Date.now()); }).catch(() => { if (uid === noteUser.current) setNotesFailed(true); }); };
  useEffect(() => {
    if (!notifications || !session) return;
    void reloadNotes();
    void request('/v2/notifications', { method: 'POST' }).then(() => setNotes(current => current.map(n => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })))).catch(() => {});
  }, [notifications, session]);
  const go = (next: Space, nextKind?: ResourceKind) => {
    for (const m of SPACE_MODULES[next] ?? []) preloadModule(m);
    setMenu(false); setNotifications(false);
    // V6 : l'écran actuel reste affiché pendant le téléchargement du module suivant (pas d'écran vide).
    startTransition(() => {
      setSpace(next); setSearch(''); setLedgerOpen(false); setAdvanced(detailsPreference());
      setKind(nextKind || spaces.find(s => s.id === next)?.kind || (next === 'support' ? 'tickets' : kind));
    });
    window.scrollTo({ top: 0 });
    location.hash = next;
  };
  const business = session?.businesses.find(b => b.id === activeId);
  useCountryTranslation(business?.country, lang);
  // An offer chosen before sign-in opens Mon abonnement once; the choice itself stays until it is paid.
  useEffect(() => {
    if (!session) return;
    const fromAddress = captureOfferChoice(window.location.search);
    const kept = fromAddress ?? readOfferChoice();
    if (!kept || (!fromAddress && !(kept.open && session.businesses.length))) return;
    if (session.businesses.length) saveOfferChoice({ ...kept, open: false });
    go('settings');
    if (fromAddress) history.replaceState(null, '', `${window.location.pathname}?espace=1#settings`);
    setTimeout(() => document.getElementById('abonnement')?.scrollIntoView({ block: 'start' }), 300);
  }, [!!session]); // eslint-disable-line react-hooks/exhaustive-deps
  // Back from the payment page: show the company that paid (Mon abonnement then re-checks the payment).
  useEffect(() => {
    if (!session || !new URLSearchParams(window.location.search).get('paiement')) return;
    let paid: string | null = null;
    try { paid = sessionStorage.getItem(RETURN_BUSINESS_KEY); sessionStorage.removeItem(RETURN_BUSINESS_KEY); } catch { /* storage unavailable */ }
    if (paid && session.businesses.some(b => b.id === paid)) setActiveId(paid);
  }, [!!session]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const root = document.documentElement; root.style.setProperty('--one-kente', flagBand(business?.country ?? 'CI')); return () => { root.style.removeProperty('--one-kente'); }; }, [business?.country]);
  const current = workspace?.business.id === activeId ? workspace : null;
  // V5.4 : clé du coffre purgée au changement de compte ; instantané minimisé rafraîchi seulement si le coffre est déverrouillé.
  useEffect(() => { if (session && !unlockedFor(session.user.id)) lockVault(); }, [session?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!session) return;
    const snap = () => { if (unlockedFor(session.user.id) && current) void saveSnapshot(session.user.id, session.businesses, current.records).catch(() => {}); };
    snap(); addEventListener('one:vault-snapshot', snap); return () => removeEventListener('one:vault-snapshot', snap);
  }, [session, current]);
  const openNew = (nextKind: ResourceKind) => setDialog({ kind: nextKind });
  const records = current?.records || [];
  const formed = Boolean(session?.isAdmin) || companyFormed(records);
  const tasks = records.filter(r => !['CLOSED', 'WON', 'LOST', 'REVOKED'].includes(r.status));
  // V6 : une fois l'accueil affiché, télécharge en tâche de fond les modules que ce compte ouvrira le plus probablement.
  useEffect(() => {
    if (!session || (business && !current)) return;
    prefetchModules(likelyModules({ formed, hasBusiness: Boolean(business), isAdmin: Boolean(session.isAdmin), isPartner: Boolean(session.isPartner), hasPlan: Boolean(plan) }));
  }, [session?.user.id, business?.id, Boolean(current), formed, Boolean(plan)]); // eslint-disable-line react-hooks/exhaustive-deps
  const matches = search.trim() ? records.filter(r => `${r.title} ${L(KIND_LABELS[r.kind] ?? String(r.kind))}`.toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr'))) : [];

  // Partner and state-desk accounts (admins excepted) keep only the lower menu and open on their own space.
  const partnerOnly = partnerOnlyMenu(session);
  useEffect(() => { if (partnerOnly && !location.hash.slice(1)) { setSpace('partner'); history.replaceState(null, '', '/?espace=1#partner'); } }, [partnerOnly]);
  // Client accounts: neither the partner space nor the desk; remembered for the public pages, forgotten at sign-out.
  const clientOnly = clientOnlyMenu(session);
  useEffect(() => { try { if (clientOnly) sessionStorage.setItem(CLIENT_ONLY_KEY, '1'); else sessionStorage.removeItem(CLIENT_ONLY_KEY); } catch { /* storage unavailable */ } }, [clientOnly]);
  useEffect(() => { if (clientOnly && space === 'partner') { setSpace('home'); history.replaceState(null, '', '/?espace=1#home'); } }, [clientOnly, space]);
  const navigate = useNavigate();
  async function logout() {
    try {
      await supabase.auth.signOut();
      forgetOfferChoice();
      setSession(null); setWorkspace(null); setActiveId(''); setDialog(null);
      history.replaceState(null, '', '/');
      void navigate({ to: '/', replace: true });
    } catch (e) { setError((e as Error).message); }
  }

  if (initializing) return <BootScreen country={visitCountry} />;
  if (waGate !== null) return <Suspense fallback={<BootScreen country={visitCountry} />}><WhatsAppGate phone={waGate.phone} onLogout={() => { setWaGate(null); void supabase.auth.signOut(); }} onDone={() => { setWaGate(null); setInitializing(true); void loadSession().catch(() => setSession(null)).finally(() => setInitializing(false)); }} /></Suspense>;
  if (!session) return <Suspense fallback={<BootScreen country={visitCountry} />}><Welcome /></Suspense>;

  const toNav: Partial<Record<Space, C5Nav>> = { home: 'home', create: 'create', manage: 'manage', secure: 'secure', grow: 'grow', djeli: 'djeli', documents: 'dossiers', countries: 'countries', admin: 'backoffice', settings: 'settings', activity: 'settings', partner: 'partner', support: 'grow' };
  const fromNav: Record<C5Nav, Space> = { home: 'home', create: 'create', manage: 'manage', secure: 'secure', grow: 'grow', djeli: 'djeli', dossiers: 'documents', countries: 'countries', backoffice: 'admin', partner: 'partner', settings: 'settings' };
  // Without a company yet, keep the country the visitor came from: changing the language never changes it.
  const country = business?.country ?? visitCountry ?? 'CI';
  // IA du pays : pays de l'entreprise ouverte, sinon pays consulté par le visiteur (jamais la Côte d'Ivoire par défaut).
  const aiCountry = business?.country ?? visitCountry ?? 'CI';
  const formalization = [...records].filter(r => r.kind === 'formalizations' && !isRegistrationClaim(r)).sort((x, y) => (y.updatedAt ?? '').localeCompare(x.updatedAt ?? ''))[0];
  const openTool = (k: ResourceKind | 'ledger', intent: 'expense' | 'treasury' | 'all' = 'all') => { if (k === 'ledger') { setLedgerOpen(true); setLedgerIntent(intent); } else { setKind(k); setLedgerOpen(false); } setAdvanced(true); setTimeout(() => document.getElementById('c5-advanced')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); };
  const locked = (s: Space) => (s === 'manage' || s === 'secure' || s === 'grow') && (!formed || (plan !== undefined && !moduleAllowed(plan, s)));
  const alerts = tasks.length > 0 || notesFailed || notes.some(n => !n.readAt);
  const djeliName = aiLabel(aiCountry);
  const intents: Record<'manage' | 'secure' | 'grow', { head: [string, string, string]; cards: { icon: typeof FileText; title: string; text: string; open: () => void }[]; panel: [string, string] }> = {
    manage: { head: [L('Gérer'), L('Ton entreprise au quotidien'), L('Tes factures, tes dépenses et les dates à ne pas oublier.')], cards: [
      { icon: FileText, title: L('Faire une facture'), text: L('Fais une facture et vois si elle est payée.'), open: () => { openTool('invoices'); if (!locked('manage')) openNew('invoices'); } },
      { icon: ArrowDownToLine, title: L('Enregistrer une dépense'), text: L('Ajoute un reçu en photo.'), open: () => openTool('ledger', 'expense') },
      { icon: CalendarDays, title: L('Mes échéances et alertes'), text: L('Les dates à ne pas oublier.'), open: () => openTool('obligations') },
      { icon: Wallet, title: L('Ma trésorerie'), text: L('L’argent qui entre, qui sort, et ce qui reste.'), open: () => openTool('ledger', 'treasury') },
      { icon: Plane, title: L('Billet d’avion pour une mission'), text: L('Demande un prix à une agence de voyages.'), open: () => { const d = document.getElementById('c5-more') as HTMLDetailsElement | null; if (d) d.open = true; setTimeout(() => document.getElementById('c5-travel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); } },
    ], panel: [L(business && accountingFramework(business.country).framework !== 'SYSCOHADA' ? 'Fiscalis' : 'Fiscalis et SYSCOHADA'), L('Les impôts suivent les règles de ton pays. Rien n’est déclaré sans ton accord.')] },
    secure: { head: [L('Sécuriser'), L('Protège ton entreprise'), L('Tes contrats, tes registres et tes autorisations.')], cards: [
      { icon: FileCheck2, title: L('Préparer un contrat'), text: L('Choisis un modèle pour préparer un nouveau contrat.'), open: () => { setContractMode('prepare'); openTool('contracts'); } },
      { icon: Search, title: L('Examiner un contrat'), text: L('Ajoute un texte existant pour repérer les points à vérifier. Ce n’est pas une validation juridique.'), open: () => { setContractMode('review'); openTool('contracts'); } },
      { icon: BookOpen, title: L('Voir mes associés et mes décisions'), text: L('Tes associés et tes décisions.'), open: () => openTool('registry') },
      { icon: ShieldCheck, title: L('Préparer une demande d’autorisation'), text: L('Agrément · Prépare les pièces de ta demande.'), open: () => openTool('permits') },
      { icon: FolderClosed, title: L('Retrouver mes documents'), text: L('Tous tes papiers au même endroit.'), open: () => { setDocsTab('files'); go('documents'); } },
    ], panel: [L('Relu par des professionnels'), L('Chaque modèle dit s’il a été relu par un professionnel. Rien n’est dit « validé » sans cette relecture.')] },
    grow: { head: [L('Développer'), L('Fais grandir ton entreprise'), L('Trouver de l’argent, des experts et des clients.')], cards: [
      { icon: TrendingUp, title: L('Financement'), text: L('Prépare ta demande de financement.'), open: () => openTool('financing') },
      { icon: FileText, title: L('Présenter mon projet'), text: L('Business plan et pitch · Les documents de présentation.'), open: () => { openTool('financing'); setTimeout(() => document.getElementById('fp-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120); } },
      { icon: Handshake, title: L('Experts'), text: L('Prends rendez-vous avec un expert vérifié.'), open: () => go('support') },
      { icon: BriefcaseBusiness, title: L('Suivre mes prospects'), text: L('Un prospect est un client potentiel. Retrouve tes contacts et la prochaine action.'), open: () => openTool('opportunities') },
    ], panel: [L('Accompagnement Legalis Africa'), L('On t’aide à préparer ta demande. Aucun crédit n’est promis, et rien n’est envoyé à une banque sans ton accord.')] },
  };
  const businessSelect = session.businesses.length > 0 && <label className="c5-field c5-biz">{L('Mon entreprise')}<select value={activeId} onChange={e => { if (e.target.value !== activeId && confirmLeave(m => window.confirm(L(m)))) { setWorkspace(null); setActiveId(e.target.value); setExpress(null); setExpressStep(undefined); setContractMode('choose'); setNotifications(false); } }}>{session.businesses.map(b => <option value={b.id} key={b.id}>{businessLabel(b, session.businesses)}</option>)}</select></label>;
  const notificationPanel = notifications && <section className="c5-panel c5-notes" aria-label={L("Notifications")}><div className="c5-panel-head"><h2 className="c5-panel-title">{L("Notifications")}</h2><button className="c5-iconbtn" aria-label={L("Fermer les notifications")} onClick={() => setNotifications(false)}><X size={17} /></button></div><div className="c5-rows">{notesFailed && <p className="one-r-error" role="alert">{L('Les notifications n’ont pas pu être chargées.')} <button type="button" className="c5-btn secondary small" onClick={() => void reloadNotes()}>{L('Réessayer')}</button></p>}{groupNotes(notes).slice(0, 5).map(n => <div key={n.id} className="c5-row"><span>{n.title}{n.count > 1 && <em className="c5-count" aria-label={`${n.count} ${L('rappels identiques')}`}>×{n.count}</em>}<small>{n.body} · {date(n.latest)}</small></span></div>)}{tasks.slice(0, 5).map(r => <button key={r.id} className="c5-row c5-row-btn" onClick={() => go(spaceForKind[r.kind], r.kind)}><span>{r.title}<small>{L(STATUS_LABELS[r.status] ?? String(r.status)) || r.status} · {date(r.updatedAt)}</small></span><ChevronRight size={16} /></button>)}{!notesFailed && !notes.length && !tasks.length && <p className="c5-note">{L("Aucune action en attente pour cette entreprise.")}</p>}{notesAt && <p className="c5-td-sub" role="status">{L(notesFailed ? 'Liste affichée telle qu’à la dernière mise à jour :' : 'Dernière mise à jour :')} {new Date(notesAt).toLocaleTimeString(appLocale(), { hour: '2-digit', minute: '2-digit' })}</p>}</div></section>;
  const openTask = (t: Task) => { go(t.action.target); const tool = t.action.tool; if (tool) setTimeout(() => openTool(tool), 0); };

  const idleLock = <IdleLock enabled={idleLockApplies(session)} />;
  if (deskDemo && session.isAdmin) return <>{idleLock}<Suspense fallback={<div className="c5-panel" role="status">{L('Chargement du guichet…')}</div>}><AgencyDeskApp key={deskDemo.role} session={{ ...session, user: { ...session.user, id: 'demo-desk-visitor' }, desk: 'HEAD' }} lang={lang} setLang={setLang} onLogout={stopDeskDemo} demo={{ role: deskDemo.role, roles: deskDemo.roles, onRole: startDeskDemo, onExit: stopDeskDemo }} /></Suspense></>;
  // Desk accounts (agency head and agents) see only the desk; the server refuses every other space anyway.
  if (session.desk && !session.isAdmin) return <>{idleLock}<Suspense fallback={<div className="c5-panel" role="status">{L('Chargement du guichet…')}</div>}><AgencyDeskApp session={session} lang={lang} setLang={setLang} onLogout={() => void logout()} /></Suspense></>;
  if (business && cashierOnly) return <C5Shell appClass="one-app" active="manage" country={country} onNav={() => undefined} lang={lang} setLang={setLang} signedIn onLogout={() => void logout()} sideLabel="Accès caissier"
    deskNav={<>{businessSelect}<button type="button" className="c5-link active" aria-current="page"><BookOpenCheck size={17} />{L('Carnet de caisse')}</button><button type="button" className="c5-link" onClick={() => void logout()}><LogOut size={17} />{L('Se déconnecter')}</button></>}>
    {idleLock}
    <C5Head eyebrow={business.name} title={L('Carnet de caisse')} sub={L('Tu es caissier de cette entreprise : seul le carnet t’est ouvert.')} />
    <Suspense fallback={sectionFallback}><CarnetPanel key={'cn'+activeId} businessId={business.id} businessName={business.name} /></Suspense>
    <details className="c5-panel" onToggle={e => setCashierWa(e.currentTarget.open)}><summary>{L('Mon carnet sur WhatsApp')}</summary>{cashierWa && <WhatsAppLinkCard />}</details>
  </C5Shell>;
  return <C5Shell appClass="one-app" active={toNav[space] ?? 'home'} country={country} onNav={id => go(fromNav[id])} lang={lang} setLang={setLang} staff={Boolean(session.isAdmin)} partner={Boolean(session.isPartner)} partnerOnly={partnerOnly} clientOnly={clientOnly} partnerStatus={session.partnerStatus ?? null} signedIn documentsCount={current?.documents.length} business={businessSelect} onLogout={() => void logout()} hasAlerts={alerts} onAlerts={() => setNotifications(v => !v)}>
    {idleLock}
    <OfflineBar onSynced={refresh} />
    {session.deskInvite && !session.desk && !inviteLater && <Suspense fallback={null}><DeskInvitation invite={session.deskInvite} onLater={() => setInviteLater(true)} onAccepted={() => void request<Session>('/v2/session', { fresh: true }).then(setSession)} /></Suspense>}
    <SectionBoundary resetKey={`${space}-${activeId}`}><Suspense fallback={sectionFallback}>
    {notificationPanel}
    {error && <div className="one-error" role="alert">{error} <button onClick={() => void refresh()}>{L("Réessayer")}</button></div>}
    {session.reviewer && space === 'settings' && <ReviewerSpace countries={session.reviewer.countries} rights={session.reviewer.rights} />}
    {space === 'countries' ? <section className="c5-panel"><C5Head eyebrow={L('54 pays africains')} title={L('Dans quel pays veux-tu créer ton entreprise ?')} /><div className="c5-actions"><CountryMenu country={country} /></div></section>
    : space === 'djeli' ? <DjeliSpace key={business?.id ?? 'none'} country={aiCountry} businessId={business?.id} name={djeliName} signedIn onIntent={t => go(t)} />
    : space === 'partner' && !addingBusiness && !session.isPartner && !session.partnerStatus ? <><C5Head eyebrow={L('Réseau de partenaires')} title={L('Partenaires')} /><div className="c5-actions"><a className="c5-btn" href="/partenaires">{L('Partenaires')} →</a></div></>
    : space === 'partner' && !addingBusiness ? <><C5Head eyebrow={L('Partenaires')} title={L("Espace partenaire")} sub={L(session.isPartner ? "Crée et accompagne les entreprises de tes clients avec SANKOFA ONE." : 'Ton espace s’ouvre entièrement dès que Legalis Africa a vérifié ton agrément.')} /><PartnerView onCreateClient={() => setAddingBusiness(true)} onOpenClient={id => { setActiveId(id); go('home'); }} /></>
    : space === 'admin' && session.isAdmin ? <Suspense fallback={<div className="c5-panel" role="status">{L('Chargement du back-office…')}</div>}><AdminView /></Suspense>
    : !business && !addingBusiness && space === 'settings' ? <><C5Head eyebrow={L('Aide / paramètres')} title={L('Mon compte')} /><WhatsAppLinkCard /></>
    : !business || addingBusiness ? <FirstBusiness onCreated={async id => { setAddingBusiness(false); await loadSession(); setActiveId(id); go('create'); }} />
    : !current ? <div className="c5-panel" role="status">{error ? L("Les données ne sont pas disponibles.") : L("Chargement de ton entreprise…")}{error && <div className="c5-actions"><button type="button" className="c5-btn" disabled={loading} onClick={() => void load(true)}>{L('Réessayer')}</button></div>}</div> : <>
      {space === 'home' && (() => {
        const first = (session.user.name || '').trim().split(/\s+/)[0] || '';
        const step = journeyStep(formalization, current.documents);
        const pendingDossier = formalization && formalization.status !== 'OFFICIAL_PROOF_RECORDED';
        const lockBadge = (s: 'manage' | 'secure' | 'grow') => locked(s) ? <span className="c5-badge warm"><LockKeyhole size={11} />{s === 'manage' ? 'TPE · PME' : 'PME'}</span> : null;
        return <>
          <header className="v31-greet"><h1>{L('Bonjour')}{first ? ` ${first}` : ''},</h1><div className="v31-greet-sub">{L('Que souhaites-tu faire ?')} <ActivityStatusBadge records={records} intent={business.initialIntent} stage={business.lifeStage} /> <GuidedTour /></div></header>
          {formed ? <>
            <LifeStageNotice stage={business.lifeStage} onDocuments={() => go('documents')} />
            {pendingDossier && <DossierCards records={[formalization]} legalForm={business.legalForm} documents={current.documents} businessId={business.id} onRefresh={refresh} onCreate={(id, initialStep) => { setExpress(id); setExpressStep(initialStep); go('create'); }} onDocuments={() => { setDocsTab('files'); go('documents'); }} onAdvisor={() => go('djeli')} />}
            {!pendingDossier && business.lifeStage !== 'CLOSED' && moduleAllowed(plan ?? null, 'manage') && <Suspense fallback={null}><CarnetToday key={'ct'+activeId} businessId={business.id} onOpen={() => go('manage')} /></Suspense>}
            {business.lifeStage === 'CLOSED' ? <div className="c5-guidance-row"><TrustPassport records={records} documents={current.documents} shareFor={business.role === 'OWNER' ? business.id : undefined} /></div> : <div className="c5-guidance-row">{!pendingDossier && <AutopilotPanel businessId={business.id} country={business.country} records={records} documents={current.documents} onOpen={openTask} onSettings={() => go('settings')} />}<TrustPassport records={records} documents={current.documents} shareFor={business.role === 'OWNER' ? business.id : undefined} /></div>}
            {!pendingDossier && plan === null && business.lifeStage !== 'CLOSED' && <SubscriptionOffer onOpen={() => go('settings')} />}
            {plan === undefined && planFailed && <p className="one-r-error" role="alert">{L('Ton abonnement n’a pas pu être vérifié. Tes droits ne sont pas perdus.')} <button type="button" className="c5-btn secondary small" onClick={() => setPlanTry(n => n + 1)}>{L('Réessayer')}</button></p>}
            {!pendingDossier && <Suspense fallback={null}><CoachPanel business={business} records={records} documents={current.documents} journal={current.journal ?? []} onOpen={(s, tool) => { go(s); if (tool) setTimeout(() => openTool(tool), 0); }} /></Suspense>}
            <AdaptiveSpaces userId={session.user.id} business={business} formalization={formalization} onResume={() => go('create')} onSettings={() => go('settings')}>{order => <SpaceTiles order={order} onCreate={() => go('create')} onManage={() => go('manage')} onSecure={() => go('secure')} onGrow={() => go('grow')} badges={{ manage: lockBadge('manage'), secure: lockBadge('secure'), grow: lockBadge('grow') }} />}</AdaptiveSpaces>
            <div className="c5-actions"><button type="button" className="c5-btn secondary" onClick={() => go('djeli')}><Sparkles size={17} aria-hidden /> {L('Parler à')} {djeliName}</button></div>
          </> : business.initialIntent === 'ALREADY_REGISTERED' && !formalization ? <>
            <LifeStageNotice stage={business.lifeStage} onDocuments={() => go('documents')} />
            <RegistrationClaim business={business} records={records} documents={current.documents} onRefresh={() => void refresh()} onDocuments={() => go('documents')} />
            <div className="c5-guidance-row">{!pendingDossier && <AutopilotPanel businessId={business.id} country={business.country} records={records} documents={current.documents} onOpen={openTask} onSettings={() => go('settings')} />}<TrustPassport records={records} documents={current.documents} shareFor={business.role === 'OWNER' ? business.id : undefined} /></div>
            <AdaptiveSpaces userId={session.user.id} business={business} formalization={formalization} onResume={() => go('create')} onSettings={() => go('settings')}>{order => <SpaceTiles order={order} onCreate={() => go('create')} onManage={() => go('manage')} onSecure={() => go('secure')} onGrow={() => go('grow')} badges={{ manage: lockBadge('manage'), secure: lockBadge('secure'), grow: lockBadge('grow') }} />}</AdaptiveSpaces>
            <GererDemo country={business.country} />
            <div className="c5-actions"><button type="button" className="c5-btn secondary" onClick={() => go('djeli')}><Sparkles size={17} aria-hidden /> {L('Parler à')} {djeliName}</button></div>
          </> : <>
            {!formalization ? <HeroV31 country={country} title={<>{L('Crée et gère ton entreprise')}<br /><em>{L('rapidement et facilement')}</em></>} tagline={L('Simple · Rapide · Depuis ton téléphone')} actions={<><CtaLink onClick={() => { setExpressStep(undefined); go('create'); }}>{L('Je crée mon entreprise')}</CtaLink><CtaLink secondary onClick={() => go('djeli')}>{L('Parler à')} {djeliName}</CtaLink></>} /> : <>
              <DossierCards records={[formalization]} legalForm={business.legalForm} documents={current.documents} businessId={business.id} onRefresh={refresh} onCreate={(id, initialStep) => { setExpress(id); setExpressStep(initialStep); go('create'); }} onDocuments={() => { setDocsTab('files'); go('documents'); }} onAdvisor={() => go('djeli')} />
              {records.filter(r => r.kind === 'formalizations' && r.id !== formalization.id && !isRegistrationClaim(r)).length > 0 && <button type="button" className="c5-btn secondary" onClick={() => { setDocsTab('requests'); go('documents'); }}>{L('Voir mes autres dossiers')} ({records.filter(r => r.kind === 'formalizations' && r.id !== formalization.id && !isRegistrationClaim(r)).length})</button>}
            </>}
            <details className="c5-advanced"><summary>{L('Ce que je reçois et ce qui est prouvé')}</summary><div className="c5-guidance-row"><ReceivePanel country={country} /><TrustPassport records={records} documents={current.documents} shareFor={business.role === 'OWNER' ? business.id : undefined} /></div></details>
            <JourneyPath current={step} country={country} />
            <AdaptiveSpaces userId={session.user.id} business={business} formalization={formalization} onResume={() => go('create')} onSettings={() => go('settings')}>{order => <SpaceTiles order={order} onCreate={() => go('create')} onManage={() => go('manage')} onSecure={() => go('secure')} onGrow={() => go('grow')} badges={{ manage: lockBadge('manage'), secure: lockBadge('secure'), grow: lockBadge('grow') }} />}</AdaptiveSpaces>
          </>}
        </>;
      })()}

      {space === 'create' && (() => {
        const target = express === 'new' ? undefined : express ? records.find(r => r.id === express) : formalization;
        const editing = express === 'new' || !target || target.status === 'DRAFT';
        return <>
          {editing ? <DossierExpress key={`${activeId}-${express === 'new' ? 'new' : target?.id ?? 'new'}-${expressStep ?? 'resume'}`} business={business} record={target} documents={current.documents} lang={lang} initialStep={expressStep} contactDefault={session.user.email} onRefresh={refresh} onCreated={id => setExpress(id)} />
          : <>
            {target?.status === 'OFFICIAL_PROOF_RECORDED'
              ? <C5Head eyebrow={L('Dossier express')} title={L('Ton entreprise est créée')} />
              : <C5Head eyebrow={L('Dossier express')} title={L(target?.data['origin'] === ENTREPRENANT_ORIGIN ? 'Ta déclaration est préparée' : 'Ton dossier est envoyé')} />}
            <DossierSteps current={4} />
            <DossierTrack record={target} {...(business ? { businessId: business.id } : {})} onRefresh={refresh} onDocuments={() => go('documents')} onAdvisor={() => go('djeli')} />
            {target?.data['origin'] === ENTREPRENANT_ORIGIN && <EntreprenantFollowup business={business} record={target} onRefresh={refresh} />}
          </>}
          {autoActsCountry(business.country) && <section className="c5-panel c5-panel-head"><div><h2 className="c5-panel-title">{L(business.country === 'CI' ? 'Tu crées une association, une ONG ou une fondation ?' : 'Tu crées une association ou une ONG ?')}</h2></div><a className="c5-btn secondary small" href={`/osc?pays=${business.country}`}>{L('Créer mon OSC')} →</a></section>}
          <details className="c5-advanced" id="c5-advanced"><summary>{L('Toutes mes démarches')}</summary><RecordsView key={`${activeId}-formalizations`} kind="formalizations" business={business} items={records.filter(r => r.kind === 'formalizations')} documents={current.documents} onRefresh={() => void refresh()} onCreate={() => { setExpressStep(undefined); setExpress('new'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} onEdit={item => { setExpressStep(undefined); setExpress(item.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }} /></details>
        </>;
      })()}

      {(space === 'manage' || space === 'secure' || space === 'grow') && <>
        <C5Head eyebrow={intents[space].head[0]} title={intents[space].head[1]} />
        {/* Gérer, Sécuriser et Développer : les outils ne s'affichent qu'aux abonnés (l'équipe passe outre via le plan PME de session). */}
        {formed && plan !== undefined && moduleAllowed(plan, space) && <><nav className="c5-tiles" aria-label={intents[space].head[0]}>{intents[space].cards.map(c => <button type="button" key={c.title} className="c5-tile" onClick={c.open}><span className="c5-tile-icon"><c.icon size={26} aria-hidden /></span><span>{c.title}</span></button>)}</nav>
        <section className="c5-panel c5-panel-quiet">{space === 'manage' && <TaxPortalLinks country={business.country} />}{space === 'grow' && <a className="c5-btn secondary small" href="https://www.legalisafrica1.com" target="_blank" rel="noopener noreferrer">{L("Assistance juridique, fiscale et comptable · Legalis Africa")} ↗</a>}</section></>}
        {!formed && <section className="c5-panel c5-lock" aria-label={L("Entreprise à créer")}><LockKeyhole size={24} /><h2 className="c5-panel-title">{L(titles[space])}</h2><p className="c5-note">{L("Termine d’abord la création de ton entreprise : ce module s’ouvre dès l’immatriculation réalisée, puis avec un abonnement.")}</p><button className="c5-btn" onClick={() => go('create')}>{L("Continuer ma création")} →</button></section>}
        {formed && plan !== undefined && !moduleAllowed(plan, space) && <section className="c5-panel c5-lock" aria-label={L("Abonnement requis")}><LockKeyhole size={24} /><h2 className="c5-panel-title">{L(titles[space])}</h2><p className="c5-note">{paused ? L("Ton abonnement est en pause. Reprends-le dans « Mon abonnement » pour utiliser ce module.") : !['XOF', 'XAF'].includes(countryPack(business.country)?.currency ?? 'XOF') ? L('Ce module demande un abonnement. Les prix sont dans « Mon abonnement ».') : space === 'manage' ? L("Abonne-toi pour utiliser Gérer : TPE 5 000 FCFA / mois (Gérer) ou PME 15 000 FCFA / mois (Gérer, Sécuriser, Développer).") : plan === 'TPE' ? L("Ton abonnement TPE inclut uniquement Gérer. Passe à l’abonnement PME (15 000 FCFA / mois) pour ce module.") : L("Ce module est inclus dans l’abonnement PME à 15 000 FCFA / mois.")}</p><button className="c5-btn" onClick={() => go('settings')}>{L(paused ? "Reprendre mon abonnement" : "Voir les abonnements")} →</button></section>}
        {formed && plan === undefined && planFailed && <p className="one-r-error" role="alert">{L('Ton abonnement n’a pas pu être vérifié. Tes droits ne sont pas perdus.')} <button type="button" className="c5-btn secondary small" onClick={() => setPlanTry(n => n + 1)}>{L('Réessayer')}</button></p>}
        {/* Carnet de la journée (cahier du 17 déc. 2026) : premier outil de Gérer, réservé aux abonnés. */}
        {space === 'manage' && formed && moduleAllowed(plan ?? null, space) && <Suspense fallback={null}><CarnetPanel key={'cn'+activeId} businessId={business.id} businessName={business.name} records={current.records} /></Suspense>}
        {space === 'manage' && formed && moduleAllowed(plan ?? null, space) && <BusinessAnalysisCard workspace={current} />}
        {space === 'manage' && formed && <details className="c5-advanced" id="c5-more"><summary>{L('Autres services')}</summary>
        {/* États financiers : à l'acte, sans abonnement, pour une entreprise immatriculée. */}
        {space === 'manage' && formed && <Suspense fallback={null}><FinancialStatementsPanel key={'ef'+activeId} businessId={business.id} country={business.country} isOwner={business.role === 'OWNER'} /></Suspense>}
        {space === 'manage' && formed && moduleAllowed(plan ?? null, space) && bookOffered(business.country) && <Suspense fallback={null}><ActivityBookPanel key={'ab'+activeId} businessId={business.id} country={business.country} isOwner={business.role === 'OWNER'} /></Suspense>}
        {space === 'manage' && formed && moduleAllowed(plan ?? null, space) && <TravelRequests key={'tr'+activeId} businessId={business.id} isOwner={business.role === 'OWNER'} />}
        </details>}
        {formed && moduleAllowed(plan ?? null, space) && <details className="c5-advanced" id="c5-advanced" open={advanced} onToggle={e => setAdvanced((e.currentTarget as HTMLDetailsElement).open)}><summary onClick={() => rememberDetails(!advanced)}>{L('Détail et outils avancés')}</summary>
          <SlideRow><div className="one-tabs" role="tablist" aria-label={L("Rubriques")}>{tabsForSpace(space).map(t0 => ({ ...t0, label: L(t0.label) })).map(t => <button key={t.kind} role="tab" aria-selected={!ledgerOpen && kindForSpace(space, kind) === t.kind} className={!ledgerOpen && kindForSpace(space, kind) === t.kind ? 'active' : ''} onClick={() => { setKind(t.kind); setLedgerOpen(false); }}>{t.label}<span>{records.filter(r => r.kind === t.kind).length}</span></button>)}{space === 'manage' && <button role="tab" aria-selected={ledgerOpen} className={ledgerOpen ? 'active' : ''} onClick={() => { setLedgerOpen(true); setLedgerIntent('all'); }}>{L('Comptabilité')}<span>{current.journal?.length || 0}</span></button>}</div></SlideRow>
          {space === 'grow' && kindForSpace(space, kind) === 'financing' && <Suspense fallback={null}><FinanceTrajectory workspace={current} userId={session.user.id} onOpen={t => t === 'create' ? go('create') : t === 'documents' ? go('documents') : t === 'invoices' ? go('manage', 'invoices') : t === 'obligations' ? go('manage', 'obligations') : go('manage')} /></Suspense>}
          {space === 'grow' && kindForSpace(space, kind) === 'financing' && <div id="fp-panel"><FundingPackPanel business={business} userId={session.user.id} onGenerated={() => void refresh()} /></div>}
          {space === 'manage' && !ledgerOpen && kindForSpace(space, kind) === 'obligations' && <><TaxProfileCard business={current.business} documents={current.documents} /><FiscalCalendar workspace={current} /></>}
          {(space === 'manage' || space === 'secure') && !ledgerOpen && kindForSpace(space, kind) === 'obligations' && <LegalWatchPanel business={current.business} />}
          {space === 'manage' && !ledgerOpen && kindForSpace(space, kind) === 'invoices' && <BusinessPilot workspace={current} />}
          {space === 'manage' && ledgerOpen && ledgerIntent !== 'expense' && <TreasuryCard workspace={current} />}
          {space === 'manage' && ledgerOpen && ledgerIntent === 'treasury' && <div className="c5-actions">{lastEntryDay(current.journal) && <span className="c5-td-sub">{L('Dernière opération enregistrée :')} {lastEntryDay(current.journal)}</span>}<button type="button" className="c5-btn secondary" onClick={() => setLedgerIntent('all')}>{L('Voir les opérations')}</button></div>}
          {space === 'manage' && ledgerOpen && ledgerIntent !== 'expense' && <VatDraftCard workspace={current} />}
          {space === 'secure' && kindForSpace(space, kind) === 'registry' && <><CapTable workspace={current} /><RegistryTools workspace={current} /></>}
          {space === 'secure' && kindForSpace(space, kind) === 'contracts' && <div className="c5-actions" role="group" aria-label={L('Contrats')}><button type="button" className="c5-btn secondary" aria-pressed={contractMode === 'prepare'} onClick={() => setContractMode('prepare')}>{L('Préparer un contrat')}</button><button type="button" className="c5-btn secondary" aria-pressed={contractMode === 'review'} onClick={() => setContractMode('review')}>{L('Examiner un contrat')}</button></div>}
          {space === 'secure' && kindForSpace(space, kind) === 'contracts' && contractMode === 'prepare' && <ContractLibraryPanel business={business} onGenerated={() => void refresh()} />}
          {space === 'secure' && kindForSpace(space, kind) === 'contracts' && contractMode === 'review' && <ContractReviewPanel business={business} documents={current.documents} />}
          {space === 'manage' && ledgerOpen ? ledgerIntent !== 'treasury' && <><LedgerView key={`${activeId}-${ledgerIntent}`} business={business} entries={current.journal || []} documents={current.documents} onRefresh={() => void refresh()} startExpense={ledgerIntent === 'expense'} />{ledgerIntent === 'expense' && <div className="c5-actions"><button type="button" className="c5-btn secondary" onClick={() => setLedgerIntent('treasury')}>{L('Voir ma trésorerie')}</button></div>}</> : <RecordsView key={`${activeId}-${kindForSpace(space, kind)}`} kind={kindForSpace(space, kind)} business={business} items={records.filter(r => r.kind === kindForSpace(space, kind))} documents={current.documents} onRefresh={() => void refresh()} onCreate={() => openNew(kindForSpace(space, kind))} onCreateQuote={() => setDialog({ kind: 'invoices', preset: { docType: 'QUOTE', validUntil: '' } })} onEdit={item => setDialog({ kind: item.kind, item })} />}
        </details>}
      </>}

      {space === 'support' && <><C5Head eyebrow={L('Développer · Experts')} title={L('Experts')} /><ExpertAppointments key={'ap'+activeId} businessId={business.id} isOwner={business.role === 'OWNER'} subscribed={plan === undefined || canBookExpert(plan)} onSubscribe={() => go('settings')} country={business.country} /><Marketplace key={'mk'+activeId} businessId={business.id} isOwner={business.role === 'OWNER'} country={business.country} /><details className="c5-advanced"><summary>{L('Mes demandes')}</summary><RecordsView key={`${activeId}-tickets`} kind="tickets" business={business} items={records.filter(r => r.kind === 'tickets')} documents={current.documents} onRefresh={() => void refresh()} onCreate={() => openNew('tickets')} onEdit={item => setDialog({ kind: item.kind, item })} /></details></>}
      {space === 'documents' && <><C5Head eyebrow={business.name} title={L('Mes dossiers')} /><div className="one-tabs" role="tablist" aria-label={L('Mes dossiers')}><button type="button" role="tab" id="c5-tab-requests" aria-selected={docsTab === 'requests'} className={docsTab === 'requests' ? 'active' : ''} onClick={() => setDocsTab('requests')}>{L('Mes demandes')}</button><button type="button" role="tab" id="c5-tab-files" aria-selected={docsTab === 'files'} className={docsTab === 'files' ? 'active' : ''} onClick={() => setDocsTab('files')}>{L('Mes documents')}<span>{current.documents.length}</span></button></div>{docsTab === 'requests' && <div role="tabpanel" aria-labelledby="c5-tab-requests"><DossierCards records={[...records].filter(r => r.kind === 'formalizations' && !isRegistrationClaim(r)).sort((x, y) => (y.updatedAt ?? '').localeCompare(x.updatedAt ?? ''))} legalForm={business.legalForm} documents={current.documents} businessId={business.id} onRefresh={refresh} onCreate={(id, step) => { setExpress(id); setExpressStep(step); go('create'); }} onDocuments={() => setDocsTab('files')} onAdvisor={() => go('djeli')} /><Suspense fallback={null}><CorporateChanges key={'cc'+activeId} business={business} isAdmin={Boolean(session.isAdmin)} /></Suspense></div>}{docsTab === 'files' && <div id="c5-docs" role="tabpanel" aria-labelledby="c5-tab-files"><DocumentsView key={activeId} business={business} documents={current.documents} records={records} onRefresh={() => void refresh()} /></div>}</>}
      {space === 'activity' && <><C5Head eyebrow={L('Journal d’activité')} title={L('Mon activité')} /><ActivityView key={activeId} businessId={business.id} /></>}
      {space === 'settings' && <><C5Head eyebrow={L('Aide / paramètres')} title={L('Mon compte')} />
        <div className="c5-cards"><C5Card icon={Clock3} title={L('Activité')} text={L('Journal horodaté de ton entreprise.')} onOpen={() => go('activity')} />{session.isPartner ? <C5Card icon={Handshake} title={L('Espace partenaire')} text={L('Accompagne les entreprises de tes clients.')} onOpen={() => go('partner')} /> : <C5Card icon={Handshake} title={L('Partenaires')} text={L('Notaires, avocats, comptables, banques, agences de voyages…')} onOpen={() => { window.location.href = '/partenaires'; }} />}<C5Card icon={CircleHelp} title={L('Assistance')} text={L('Experts, rendez-vous et demandes.')} onOpen={() => go('support')} /><C5Card icon={MessageCircle} title="WhatsApp" text={L('Aperçu du parcours WhatsApp Business.')} onOpen={() => { window.location.href = '/whatsapp'; }} /></div>
        <ThemePicker />
        <Subscriptions country={business.country} businessId={business.id} onActivated={() => setPlanTry(n => n + 1)} /><ReferralCard />{business.country === 'CI' && <ClientYouthCard />}<PublicProfileCard key={'pp'+business.id} business={business} />{business.role === 'OWNER' && <BusinessShop key={'shop'+business.id} businessId={business.id} />}<SettingsView key={activeId} session={session} business={business} connectors={current.connectors} onBusinessCreated={async id => { await loadSession(); setActiveId(id); }} onLogout={() => void logout()} /></>}
    </>}
    {dialog && business && <RecordDialog key={`${activeId}-${dialog.kind}-${dialog.item?.id || 'new'}-${dialog.preset ? 'q' : ''}`} kind={dialog.kind} business={business} item={dialog.item} preset={dialog.preset} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); void refresh(); }} />}
    </Suspense></SectionBoundary>
    {loading && current && <span className="one-refresh-indicator" role="status">{L("Actualisation…")}</span>}
  </C5Shell>;
}

function ThemePicker() {
  const [theme, setTheme] = useC5Theme();
  const options: [C5Theme, string][] = [['clarte', L('Clarté')], ['tissage', L('Tissage')], ['horizon', L('Horizon')]];
  return <section className="c5-panel"><h2 className="c5-panel-title">{L('Apparence')}</h2><div className="c5-opts">{options.map(([id, label]) => <button key={id} type="button" className="c5-opt" aria-pressed={theme === id} onClick={() => setTheme(id)}>{label}</button>)}</div></section>;
}

function DjeliSpace({ country, businessId, name, signedIn, onIntent }: { country: string; businessId?: string | undefined; name: string; signedIn: boolean; onIntent: (s: Space) => void }) {
  const intents: { title: string; text: string; to: Space }[] = [
    { title: L('Comprendre une étape'), text: L('Une explication simple de ton parcours.'), to: 'create' },
    { title: L('Préparer une facture'), text: L('Je t’aide à remplir les informations.'), to: 'manage' },
    { title: L('Trouver un expert'), text: L('Un humain prend le relais si nécessaire.'), to: 'support' },
  ];
  return <>
    <C5Head eyebrow={`${name} & ${L('assistance')}`} title={L('De quoi as-tu besoin ?')} />
    <div className="c5-opts">{intents.map(i => <button key={i.title} type="button" className="c5-opt" onClick={() => onIntent(i.to)}><span>{i.title}<small>{i.text}</small></span></button>)}</div>
    <section className="c5-panel c5-djeli-chat"><DjeliChat country={country} businessId={businessId} /></section>
    {!signedIn && null}
  </>;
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
  return tabs.some(t => t.kind === selected) ? selected : tabs[0]?.kind ?? selected;
}

