// V6 performance: every business module of the client space is a separate download, fetched when its screen opens.
// likelyModules() is a pure rule (tested) choosing what to fetch in the background once the home screen is visible;
// prefetchModules() skips it on data-saver or 2G connections so limited data plans only pay for what is opened.
export const MODULE_LOADERS = {
  welcome: () => import('./Welcome'),
  firstBusiness: () => import('./FirstBusiness'),
  partner: () => import('./PartnerView'),
  experts: () => import('./ExpertAppointments'),
  travel: () => import('./TravelRequests'),
  marketplace: () => import('./Marketplace'),
  recordDialog: () => import('./RecordDialog'),
  records: () => import('./RecordsView'),
  ledger: () => import('./LedgerView'),
  documents: () => import('./DocumentsView'),
  settings: () => import('./SettingsView'),
  djeli: () => import('./Djeli'),
  contractReview: () => import('./ContractReviewPanel'),
  contractLibrary: () => import('./ContractLibraryPanel'),
  taxProfile: () => import('./v52/TaxProfileCard'),
  insights: () => import('./Insights'),
  legalWatch: () => import('./LegalWatchPanel'),
  subscriptions: () => import('./Subscriptions'),
  express: () => import('./v5/DossierExpress'),
  entreprenant: () => import('./v5/EntreprenantFollowup'),
  whatsappGate: () => import('./WhatsAppSecurity'),
  registrationClaim: () => import('./RegistrationClaim'),
  gererDemo: () => import('./v53/experience/GererDemo'),
  funding: () => import('./FundingPackPanel'),
  publicProfile: () => import('./PublicProfileCard'),
  referral: () => import('./ReferralCard'),
  youthCard: () => import('./YouthCard'),
  // Écran Gérer : ces morceaux sont demandés ensemble au clic, au lieu de l'un après l'autre.
  carnet: () => import('./CarnetPanel'),
  analysis: () => import('./BusinessAnalysisCard'),
  statements: () => import('./FinancialStatementsPanel'),
  activityBook: () => import('./ActivityBookPanel'),
} as const;
export type ModuleKey = keyof typeof MODULE_LOADERS;

export interface PrefetchState { formed: boolean; hasBusiness: boolean; isAdmin: boolean; isPartner: boolean; hasPlan: boolean }

/** Modules the user is most likely to open next, most probable first (at most 6). */
export function likelyModules(s: PrefetchState): ModuleKey[] {
  if (!s.hasBusiness) return s.isPartner ? ['firstBusiness', 'partner'] : ['firstBusiness'];
  const out: ModuleKey[] = s.formed
    ? ['records', 'recordDialog', 'documents', 'insights', ...(s.hasPlan ? [] as ModuleKey[] : ['subscriptions'] as ModuleKey[]), 'djeli']
    : ['express', 'documents', 'djeli', 'records'];
  if (s.isPartner) out.push('partner');
  return [...new Set(out)].slice(0, 6);
}

type NetInfo = { saveData?: boolean; effectiveType?: string };
/** True when background downloads should be skipped (data saver or very slow network). */
export function shouldSkipPrefetch(conn: NetInfo | undefined): boolean {
  if (!conn) return false;
  return Boolean(conn.saveData) || conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g';
}

const started = new Set<ModuleKey>();
/** Fetches the given modules one after another during idle time; never blocks the interface. */
export function prefetchModules(keys: ModuleKey[]): void {
  if (typeof window === 'undefined') return;
  const conn = (navigator as Navigator & { connection?: NetInfo }).connection;
  if (shouldSkipPrefetch(conn) || document.documentElement.hasAttribute('data-lite')) return;
  const queue = keys.filter(k => !started.has(k));
  const idle = (cb: () => void) => ('requestIdleCallback' in window ? (window as Window & { requestIdleCallback: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback(cb, { timeout: 4000 }) : setTimeout(cb, 1500));
  const next = () => {
    const k = queue.shift();
    if (!k) return;
    started.add(k);
    void MODULE_LOADERS[k]().catch(() => { started.delete(k); }).finally(() => idle(next));
  };
  idle(next);
}

/** Starts one module download right away (e.g. when a menu entry is pressed). */
export function preloadModule(key: ModuleKey): void {
  if (started.has(key)) return;
  started.add(key);
  void MODULE_LOADERS[key]().catch(() => { started.delete(key); });
}
