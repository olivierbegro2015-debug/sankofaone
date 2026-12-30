import { AdminDashboard } from './AdminDashboard';
import { AdminDataAnalysis } from './AdminDataAnalysis';
import './adminDashboard.css';
import { L, appLocale } from './appI18n';
import './institutionsTerms';
import { SlideRow } from './SlideRow';
import { Fragment, Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Activity, Landmark, ArrowRight, BadgeCheck, BarChart3, Bot, Building2, Check, ChevronUp, CircleCheck, ClipboardList, FileCheck2, FileStack, FileText, Filter, Globe2, Grid3x3, Handshake, Inbox, ListTodo, LoaderCircle, MapPinned, PenLine, MessageCircle, Mic, Plug, Radar, RefreshCw, RotateCcw, Scale, ScanSearch, Search, Settings2, ShieldCheck, Sparkles, TriangleAlert, Users, type LucideIcon } from 'lucide-react';
import { request } from './api';
import { userErrorText } from './userError';
import './uxLotDTerms';
import './v5/dossierNextTerms';
import { KIND_LABELS, STATUS_LABELS, type AdminOverview, type AdminReviewItem } from './types';
import './records.css';
import { StaffFormalization } from './StaffFormalization';
import { AdminFormalizationDocs } from './AdminFormalizationDocs';
import { AdminAutomation, type AutomationData } from './AdminAutomation';
import { C5Head, CountryFlag } from './v5/Shell';
import { dossierReference } from './v5/track';
import { BUCKET_LABEL, BUCKET_ORDER, classify, datePreset, isDraftLike, operatorChecklist, priority, type QueueBucket, type QueueCounters } from './operatorQueue';
import { PageNav } from './AdminFormalizationDocs';
import { CountrySearchSelect } from './CountrySearchSelect';
import { ALL_CAPABILITIES } from './countryCapability';
import { countryName } from './countries';

// Secondary tabs are loaded only when opened: the back office opens faster.
const AdminPartners = lazy(() => import('./AdminPartners').then(m => ({ default: m.AdminPartners })));
const AdminStateDesks = lazy(() => import('./AdminStateDesks').then(m => ({ default: m.AdminStateDesks })));
const AdminAgencyDesks = lazy(() => import('./AdminAgencyDesks').then(m => ({ default: m.AdminAgencyDesks })));
const AuthChannelAdmin = lazy(() => import('./WhatsAppSecurity').then(m => ({ default: m.AuthChannelAdmin })));
const AdminIntegrations = lazy(() => import('./AdminIntegrations').then(m => ({ default: m.AdminIntegrations })));
const AdminWhatsApp = lazy(() => import('./AdminWhatsApp').then(m => ({ default: m.AdminWhatsApp })));
const AdminSupervision = lazy(() => import('./AdminSupervision').then(m => ({ default: m.AdminSupervision })));
const AdminNativeVoices = lazy(() => import('./AdminNativeVoices').then(m => ({ default: m.AdminNativeVoices })));
const AdminLegalWatch = lazy(() => import('./AdminLegalWatch').then(m => ({ default: m.AdminLegalWatch })));
const AdminFunnel = lazy(() => import('./AdminFunnel').then(m => ({ default: m.AdminFunnel })));
const AdminCorrespondents = lazy(() => import('./AdminCorrespondents').then(m => ({ default: m.AdminCorrespondents })));
const AdminAuthorityCircuits = lazy(() => import('./AdminAuthorityCircuits').then(m => ({ default: m.AdminAuthorityCircuits })));
const AdminCampaigns = lazy(() => import('./AdminCampaigns').then(m => ({ default: m.AdminCampaigns })));
const AdminMatrix = lazy(() => import('./AdminMatrix').then(m => ({ default: m.AdminMatrix })));
const AdminOps = lazy(() => import('./AdminOps').then(m => ({ default: m.AdminOps })));
const AdminChanges = lazy(() => import('./AdminChanges').then(m => ({ default: m.AdminChanges })));
const AdminCreators = lazy(() => import('./AdminCreators').then(m => ({ default: m.AdminCreators })));
const AdminQuotes = lazy(() => import('./AdminQuotes').then(m => ({ default: m.AdminQuotes })));
const AdminCountryAdmins = lazy(() => import('./AdminCountryAdmins').then(m => ({ default: m.AdminCountryAdmins })));
const AdminDataDeletion = lazy(() => import('./AdminDataDeletion').then(m => ({ default: m.AdminDataDeletion })));
const AdminWaCenter = lazy(() => import('./AdminWaCenter').then(m => ({ default: m.AdminWaCenter })));
const AdminInstitutions = lazy(() => import('./AdminInstitutions').then(m => ({ default: m.AdminInstitutions })));
const AdminReviewers = lazy(() => import('./AdminReviewers').then(m => ({ default: m.AdminReviewers })));

type TabId = 'queue' | 'ops' | 'docs' | 'packs' | 'stats' | 'funnel' | 'matrix' | 'partners' | 'state' | 'desks' | 'security' | 'supervision' | 'integrations' | 'whatsapp' | 'voices' | 'watch' | 'auto' | 'rules' | 'changes' | 'quotes' | 'access' | 'circuits' | 'deletion' | 'conversations' | 'institutions';
type Tab = { id: TabId; label: string; icon: LucideIcon };
/** Rubriques groupées : le quotidien d'abord, puis le pilotage, puis les réglages techniques. */
const GROUPS: { id: string; label: string; icon: LucideIcon; tabs: Tab[] }[] = [
  { id: 'daily', label: 'Au quotidien', icon: ClipboardList, tabs: [{ id: 'queue', label: 'File des dossiers', icon: Inbox }, { id: 'ops', label: 'À faire', icon: ListTodo }, { id: 'auto', label: 'Automatique', icon: Bot }, { id: 'docs', label: 'Documents', icon: FileStack }, { id: 'changes', label: 'Modifications', icon: PenLine }, { id: 'quotes', label: 'Devis', icon: FileText }, { id: 'partners', label: 'Partenaires', icon: Handshake }, { id: 'institutions', label: 'Administrations', icon: Landmark }, { id: 'state', label: 'Guichets État', icon: Landmark }, { id: 'desks', label: 'Guichets agences', icon: Building2 }, { id: 'watch', label: 'Veille IA', icon: Radar }, { id: 'deletion', label: 'Suppressions de données', icon: ShieldCheck }] },
  { id: 'comms', label: 'Communications', icon: MessageCircle, tabs: [{ id: 'conversations', label: 'Conversations WhatsApp', icon: MessageCircle }] },
  { id: 'pilot', label: 'Pilotage', icon: BarChart3, tabs: [{ id: 'stats', label: 'Statistiques', icon: BarChart3 }, { id: 'funnel', label: 'Entonnoir', icon: Filter }, { id: 'matrix', label: 'Pays × services', icon: Grid3x3 }, { id: 'packs', label: 'Packs pays', icon: Globe2 }, { id: 'circuits', label: 'Lieux de dépôt', icon: MapPinned }] },
  { id: 'setup', label: 'Réglages', icon: Settings2, tabs: [{ id: 'supervision', label: 'Supervision', icon: Activity }, { id: 'integrations', label: 'Connexions & API', icon: Plug }, { id: 'whatsapp', label: 'WhatsApp Business', icon: MessageCircle }, { id: 'security', label: 'Sécurité WhatsApp', icon: ShieldCheck }, { id: 'voices', label: 'Voix natives', icon: Mic }, { id: 'rules', label: 'Règles et relecteur', icon: Scale }, { id: 'access', label: 'Admins pays', icon: Users }] },
];
const TAB_IDS = GROUPS.flatMap(g => g.tabs.map(t => t.id));
const TITLES: Record<TabId, [string, string]> = {
  institutions: ['Administrations', 'Les accès aux administrations de Côte d’Ivoire, classés par module : portail officiel vérifié ou démarche traitée dans SANKOFA ONE.'],
  conversations: ['WhatsApp Business Center', 'Conversations du numéro officiel : lire, répondre dans la fenêtre de 24 heures, reprendre la main ou réactiver Djeli.'],
  deletion: ['Suppressions de données', 'Demandes reçues par la page publique : vérifier l’identité, respecter le délai d’un mois, tout garder au journal.'],
  queue: ['Centre opérateur', 'Les dossiers sont classés par priorité, pays et niveau de vérification.'],
  ops: ['À faire', 'Dossiers, documents, paiements, rendez-vous et connexions à traiter, avec responsable, suppléant et échéance.'],
  auto: ['Automatique', 'Tâches automatiques, preuves à revérifier et pièces douteuses.'],
  docs: ['Documents de formalisation', 'Tous les dossiers, brouillons compris, avec les documents qui leur sont réellement rattachés.'],
  partners: ['Partenaires', 'Candidatures et professionnels partenaires.'],
  state: ['Guichets de l’État', 'Administrations partenaires et dossiers qui leur sont transmis.'],
  desks: ['Guichets des agences', 'Frais proposés par les guichets (GUDE-PME…) et part payée par les agences.'],
  watch: ['Veille IA', 'Veille juridique et fiscale des 54 pays.'],
  stats: ['Statistiques', 'Clients, chiffre d’affaires et dossiers par pays.'],
  funnel: ['Entonnoir', 'Parcours des visiteurs jusqu’au paiement.'],
  matrix: ['Pays × services', 'Services ouverts dans chaque pays.'],
  packs: ['Packs pays — 54 pays', 'Les règles nationales sont activées seulement après validation juridique, sources officielles et version datée.'],
  supervision: ['Supervision', 'État des services de la plateforme.'],
  integrations: ['Connexions & API', 'Services externes et accès partenaires.'],
  whatsapp: ['WhatsApp Business', 'Numéros, modèles et messages WhatsApp.'],
  security: ['Sécurité WhatsApp', 'Code de connexion et protections du compte.'],
  voices: ['Djeli IA · Voix natives', 'Bibliothèques de voix des langues traditionnelles.'],
  changes: ['Modifications d’entreprise', 'Devis avec les frais du tribunal, dépôt et preuve officielle vérifiée.'],
  quotes: ['Devis', 'Associations, formes sans prix, Groupe et Institution.'],
  access: ['Admins pays', 'Super admins et admins de chaque pays.'],
  circuits: ['Lieux de dépôt', 'Pour chaque ville : guichet ou greffe, tribunal compétent, source, date de revue et correspondants. Visa de l’administration globale.'],
  rules: ['Règles et second relecteur', 'Règles versionnées à deux personnes et accès du second relecteur.'],
};
const COUNTERS: [string, 'nouveaux' | 'aControler' | 'exceptions' | 'preuves', QueueBucket, LucideIcon][] = [
  ['Nouveaux', 'nouveaux', 'TO_QUALIFY', Sparkles], ['À contrôler', 'aControler', 'STANDARD_CHECK', ScanSearch], ['Exceptions', 'exceptions', 'LEGAL_EXCEPTION', TriangleAlert], ['Preuves', 'preuves', 'AWAITING_AUTHORITY', BadgeCheck],
];

const date = (value: string) => new Date(value).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

export function AdminView() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [queue, setQueue] = useState<AdminReviewItem[]>([]);
  const [queueMeta, setQueueMeta] = useState<{ page: number; total: number; active: number; drafts?: number; buckets: Record<QueueBucket, number>; counters: QueueCounters; truncated: boolean } | null>(null);
  const [filter, setFilter] = useState<QueueBucket | 'ALL' | 'DRAFTS'>('ALL');
  // Lot 1 : période de dernière mise à jour (préréglages ou dates choisies).
  const [period, setPeriod] = useState<'' | 'today' | '7d' | '30d' | 'custom'>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [queuePage, setQueuePage] = useState(1);
  const [queueCountry, setQueueCountry] = useState('');
  const [typed, setTyped] = useState('');
  const [queueSearch, setQueueSearch] = useState('');
  const [queueLoading, setQueueLoading] = useState(false);
  const [activeTotal, setActiveTotal] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState('');
  // The empty « Tout est à jour » is shown only after a successful load, never while loading or after a failure.
  const [queueFailed, setQueueFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  useEffect(() => { const t = setTimeout(() => setQueueSearch(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);
  useEffect(() => { setQueuePage(1); }, [filter, queueCountry, queueSearch, period, dateFrom, dateTo]);
  const range = period === 'custom' ? { from: dateFrom || null, to: dateTo || null } : period ? datePreset(period) : { from: null, to: null };
  // V6.0 P2 : une page de 20 dossiers ; compteurs et étapes calculés par le serveur sur tout le périmètre.
  const load = useCallback(async () => {
    setError(''); setQueueLoading(true);
    try {
      const [o, r] = await Promise.all([
        request<AdminOverview>('/v2/admin/overview'),
        request<{ page: number; total: number; active: number; drafts?: number; buckets: Record<QueueBucket, number>; counters: QueueCounters; truncated: boolean; items: AdminReviewItem[] }>('/v2/admin/review/queue', { body: JSON.stringify({ page: queuePage, filter: filter === 'ALL' ? 'ACTIVE' : filter, country: queueCountry || null, search: queueSearch, from: range.from, to: range.to }) }),
      ]);
      setOverview(o); setQueue(r.items); setQueueMeta(r); setQueueFailed(false);
      if (!queueSearch && !queueCountry && !range.from && !range.to) setActiveTotal(r.active);
    } catch (e) { setQueueFailed(true); setError(userErrorText(e, L('La liste n’a pas pu être chargée. Réessaie.'))); }
    finally { setQueueLoading(false); }
  }, [queuePage, filter, queueCountry, queueSearch, range.from, range.to]);
  useEffect(() => { void load(); }, [load]);

  const decide = async (item: AdminReviewItem, action: 'APPROVED' | 'DRAFT') => {
    setPending(item.id); setError(''); setNotice('');
    try {
      await request('/v2/admin/review', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, kind: item.kind, id: item.id, action, note: reviewNotes[item.id] ?? '' }) });
      setNotice(action === 'APPROVED' ? `« ${item.title} » validé. Le client a été notifié.` : `« ${item.title} » renvoyé en brouillon. Le client a été notifié.`);
      await load();
    } catch (e) { setError(userErrorText(e, L('Action impossible. Réessaie.'))); }
    finally { setPending(null); }
  };

  const [tab, setTabState] = useState<TabId>('queue');
  const setTab = (t: TabId) => { setTabState(t); try { sessionStorage.setItem('sankofa-bo-tab', t); } catch { /* stockage indisponible */ } };
  useEffect(() => { try { const t = sessionStorage.getItem('sankofa-bo-tab'); if (t && TAB_IDS.includes(t as TabId)) setTabState(t as TabId); } catch { /* stockage indisponible */ } }, []);
  // Preuves à revérifier et pièces douteuses : badges du menu (réservé aux admins globaux, absent sinon).
  const [auto, setAuto] = useState<{ recheck: number; doubtful: number } | null>(null);
  const [autoFailed, setAutoFailed] = useState(false);
  const loadAuto = useCallback(() => { request<AutomationData>('/v2/admin/automation').then(d => { setAuto({ recheck: d.spotChecks.length, doubtful: d.doubtful?.length ?? 0 }); setAutoFailed(false); }).catch(() => { setAuto(null); setAutoFailed(true); }); }, []);
  useEffect(() => { loadAuto(); }, [loadAuto, tab]);
  const openDossier = (id: string) => { setFilter('ALL'); setQueueCountry(''); setTyped(dossierReference(id)); setExpanded(id); setTab('queue'); };

  const count = queueMeta?.counters ?? { nouveaux: 0, aControler: 0, exceptions: 0, preuves: 0 };
  const shown = queue;
  const badges: Partial<Record<TabId, number>> = { queue: activeTotal ?? 0, auto: (auto?.recheck ?? 0) + (auto?.doubtful ?? 0) };
  const group = GROUPS.find(g => g.tabs.some(t => t.id === tab)) ?? GROUPS[0]!;
  const [title, sub] = TITLES[tab];

  return <section className="c5-bo bo" aria-label="Administration Legalis Africa">
    <div className="bo-head">
      <C5Head eyebrow={L('Back-office · Legalis Africa')} title={L(title)} sub={L(sub)} />
      <button type="button" className="c5-btn small secondary bo-refresh" onClick={() => { void load(); loadAuto(); }} disabled={queueLoading}><RefreshCw size={15} className={queueLoading ? 'one-r-spin' : ''} />{L('Actualiser')}</button>
    </div>

    <nav className="bo-nav" aria-label={L('Rubriques')}>
      <SlideRow><div className="bo-groups">{GROUPS.map(g => { const Icon = g.icon; const n = g.tabs.reduce((a, t) => a + (badges[t.id] ?? 0), 0); return <button key={g.id} type="button" className={g.id === group.id ? 'on' : ''} aria-pressed={g.id === group.id} onClick={() => { const first = g.tabs[0]; if (first) setTab(first.id); }}><Icon size={17} /><span>{L(g.label)}</span>{n > 0 ? <b className="bo-count">{n}</b> : autoFailed && g.tabs.some(t => t.id === 'auto') && <b className="bo-count" title={L('Lecture impossible.')} aria-label={L('Lecture impossible.')}>!</b>}</button>; })}</div></SlideRow>
      <SlideRow><div className="bo-tabs" role="tablist" aria-label={L(group.label)}>{group.tabs.map(t => { const Icon = t.icon; const n = badges[t.id] ?? 0; return <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}><Icon size={16} />{L(t.label)}{n > 0 ? <b className="bo-count">{n}</b> : autoFailed && t.id === 'auto' && <b className="bo-count" title={L('Lecture impossible.')} aria-label={L('Lecture impossible.')}>!</b>}</button>; })}</div></SlideRow>
    </nav>
    {error && <div className="one-r-error" role="alert">{error}</div>}
    {notice && <div className="one-r-success" role="status"><Check size={16} />{notice}</div>}

    {tab === 'queue' && <>
      {auto && (auto.recheck > 0 || auto.doubtful > 0) && <button type="button" className="bo-todo" onClick={() => setTab('auto')}>
        <TriangleAlert size={18} />
        <span>{[auto.recheck ? `${auto.recheck} ${L(auto.recheck > 1 ? 'preuves à revérifier' : 'preuve à revérifier')}` : '', auto.doubtful ? `${auto.doubtful} ${L(auto.doubtful > 1 ? 'pièces douteuses' : 'pièce douteuse')}` : ''].filter(Boolean).join(' · ')}</span>
        <strong>{L('Ouvrir')} <ArrowRight size={15} /></strong>
      </button>}
      <div className="bo-kpis">
        {COUNTERS.map(([label, key, b, Icon]) => <button key={label} type="button" className={`bo-kpi ${filter === b ? 'on' : ''} ${count[key] > 0 ? 'has' : ''}`} aria-pressed={filter === b} onClick={() => setFilter(filter === b ? 'ALL' : b)}><Icon size={18} /><strong>{count[key]}</strong><span>{L(label)}</span></button>)}
      </div>
      <div className="bo-toolbar">
        <label className="bo-search"><Search size={16} aria-hidden /><input type="search" aria-label={L('Rechercher')} value={typed} onChange={e => setTyped(e.target.value)} placeholder={L('Référence SNK, entreprise, nom ou téléphone du client')} maxLength={80} />{queueLoading && <LoaderCircle size={16} className="one-r-spin" aria-label={L('Chargement…')} />}</label>
        <CountrySearchSelect kind="filter" label={L('Pays')} allLabel={L('Tous les pays')} value={queueCountry} onChange={setQueueCountry} />
      </div>
      <SlideRow><div className="bo-chips" role="group" aria-label={L('Période')}>
        {([['', 'Toutes les dates'], ['today', 'Aujourd’hui'], ['7d', '7 jours'], ['30d', '30 jours'], ['custom', 'Dates choisies']] as const).map(([k, label]) => <button type="button" key={k || 'all'} className={period === k ? 'on' : ''} aria-pressed={period === k} onClick={() => setPeriod(k)}>{L(label)}</button>)}
      </div></SlideRow>
      {period === 'custom' && <div className="bo-toolbar"><label className="c5-field">{L('Du')}<input type="date" value={dateFrom} max={dateTo || undefined} onChange={e => setDateFrom(e.target.value)} /></label><label className="c5-field">{L('Au')}<input type="date" value={dateTo} min={dateFrom || undefined} onChange={e => setDateTo(e.target.value)} /></label></div>}
      {queueSearch && <p className="c5-td-sub" role="status">{L('La recherche couvre tous les dossiers, brouillons et finalisés compris.')}</p>}
      <SlideRow><div className="bo-chips" role="group" aria-label={L('Étapes de la file')}>
        <button type="button" className={filter === 'ALL' ? 'on' : ''} onClick={() => setFilter('ALL')}>{L('Tous en cours')} <b>{queueMeta?.active ?? '—'}</b></button>
        {(filter === 'DRAFTS' || (queueMeta?.drafts ?? 0) > 0) && <button type="button" className={filter === 'DRAFTS' ? 'on' : ''} onClick={() => setFilter('DRAFTS')}>{L('Brouillons clients')} <b>{queueMeta?.drafts ?? 0}</b></button>}
        {BUCKET_ORDER.filter(b => filter === b || (queueMeta?.buckets[b] ?? 0) > 0).map(b => <button type="button" key={b} className={`${filter === b ? 'on' : ''} bo-b-${b}`} onClick={() => setFilter(b)}>{L(BUCKET_LABEL[b])} <b>{queueMeta?.buckets[b] ?? 0}</b></button>)}
      </div></SlideRow>
      {queueMeta?.truncated && <p className="c5-td-sub" role="status">{L('File très longue : seuls les 5 000 dossiers les plus récents sont comptés. Affine avec le pays ou la recherche.')}</p>}
      {queueFailed ? <div className="bo-empty" role="alert"><TriangleAlert size={28} /><strong>{L('La liste n’a pas pu être chargée')}</strong><button type="button" className="c5-btn small secondary" onClick={() => void load()} disabled={queueLoading}><RefreshCw size={15} />{L('Réessayer')}</button></div>
      : !queueMeta || (queueLoading && !shown.length) ? <div className="bo-empty" role="status"><LoaderCircle size={28} className="one-r-spin" /><strong>{L('Chargement…')}</strong></div>
      : !shown.length ? <div className="bo-empty"><CircleCheck size={28} /><strong>{L('Aucun dossier en attente')}</strong><span>{typed || queueCountry || period || filter !== 'ALL' ? L('Change les filtres pour voir d’autres dossiers.') : L('Tout est à jour.')}</span></div> : <div className="c5-table-wrap"><table className="c5-table c5-table-stack bo-queue">
        <thead><tr><th>{L('Dossier')}</th><th>{L('Pays')}</th><th>{L('Étape')}</th><th>{L('Priorité')}</th><th><span className="sr-only">{L('Action')}</span></th></tr></thead>
        <tbody>{shown.map(item => {
          const open = expanded === item.id; const draft = isDraftLike(item); const bucket = classify(item); const prio = priority(item); const high = !draft && prio === 'Haute';
          return <Fragment key={item.id}><tr className={`${high ? 'bo-high' : ''} ${open ? 'bo-open' : ''}`}>
            <td><strong className="bo-ref">{dossierReference(item.id)}</strong><span className="bo-title">{item.title}</span><small className="c5-td-sub">{item.businessName} · {date(item.updatedAt)}</small></td>
            <td>{item.business?.country ? <span className="c5-td-country"><CountryFlag code={item.business.country} className="c5-flag-sm" />{countryName(item.business.country)}</span> : L('À qualifier')}</td>
            <td><span className={`bo-stage bo-b-${draft ? 'INCOMPLETE' : bucket}`}>{draft ? L('Brouillon client') : L(BUCKET_LABEL[bucket])}</span></td>
            <td>{draft ? <span className="c5-td-sub">—</span> : <span className={`bo-prio ${high ? 'high' : ''}`}><i aria-hidden />{L(prio)}</span>}</td>
            <td className="bo-act"><button className={`c5-btn small ${high && !open ? '' : 'secondary'}`} aria-expanded={open} onClick={() => setExpanded(open ? null : item.id)}>{open ? <><ChevronUp size={15} />{L('Fermer')}</> : <>{draft ? L('Voir') : bucket === 'PROOF_TO_VERIFY' || bucket === 'AWAITING_AUTHORITY' ? L('Vérifier') : L('Traiter')}<ArrowRight size={15} /></>}</button></td>
          </tr>
          {open && <tr className="c5-td-detail"><td colSpan={5}>
            <div className="c5-split">
              <div className="c5-panel">
                <p className="c5-eyebrow">{L('Traitement dossier')} · {dossierReference(item.id)}</p>
                <h2 className="c5-panel-title">{item.title}</h2>
                {item.kind === 'formalizations' ? <StaffFormalization item={item} onRefresh={() => void load()} /> : <><label className="c5-field">{L('Motif de la décision')}<textarea value={reviewNotes[item.id] ?? ''} onChange={e => setReviewNotes(previous => ({ ...previous, [item.id]: e.target.value }))} /></label><div className="one-r-detail-grid">{Object.entries(item.data).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{typeof v === 'boolean' ? (v ? 'Oui' : 'Non') : String(v)}</dd></div>)}<div><dt>Statut</dt><dd>{STATUS_LABELS[item.status] ?? item.status}</dd></div></div>
                  <div className="c5-actions"><button className="c5-btn" disabled={pending === item.id} onClick={() => decide(item, 'APPROVED')}>{pending === item.id ? <LoaderCircle size={15} className="one-r-spin" /> : <Check size={15} />}{L('Valider')}</button><button className="c5-btn secondary" disabled={pending === item.id} onClick={() => decide(item, 'DRAFT')}><RotateCcw size={15} />{L('Renvoyer')}</button></div></>}
              </div>
              <div className="c5-panel">
                <h2 className="c5-panel-title">{L('Contrôle')}</h2>
                <ol className="c5-timeline">{operatorChecklist(item).map((c, i) => <li key={c.label} className={c.state}><b>{c.state === 'done' ? '✓' : i + 1}</b><div><strong>{L(c.label)}</strong></div></li>)}</ol>
              </div>
            </div>
          </td></tr>}</Fragment>;
        })}</tbody>
      </table></div>}
      {queueMeta && <PageNav page={queueMeta.page} total={queueMeta.total} onPage={setQueuePage} />}
    </>}

    {tab === 'packs' && <>
      <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>{L('Pays')}</th><th>{L('Base')}</th><th>{L('Niveau')}</th><th>{L('Modèles')}</th><th>{L('Dépôt automatique')}</th></tr></thead>
        <tbody>{ALL_CAPABILITIES.map(c => <tr key={c.code}><td><span className="c5-td-country"><CountryFlag code={c.code} className="c5-flag-sm" />{c.name}</span><small className="c5-td-sub">{c.authority ?? '—'}{c.authority && !c.authorityConfirmed ? ` · ${L('à confirmer')}` : ''}</small></td><td>{c.legalBase === 'OHADA' ? 'OHADA' : L('National')}</td><td><span className={`c5-badge ${c.level === 'PILOT' ? '' : 'warm'}`}>{c.level === 'PILOT' ? L('Opérationnel') : L('Sur accompagnement')}</span></td><td>{c.templates === 'VERSIONED' ? L('Versionnés') : c.templates === 'UNIFORM_ACTS_ONLY' ? L('Actes uniformes OHADA') : L('Aucun')}</td><td><span className="c5-badge warm">{L('Bloqué')}</span></td></tr>)}</tbody>
      </table></div>
    </>}

    {tab === 'stats' && <>
      <AdminDashboard />
      <AdminDataAnalysis />
      {overview && <div className="c5-cards c5-counters">
        <div className="c5-card c5-counter"><span><Building2 size={15} /> {L('Entreprises')}</span><strong>{overview.businesses}</strong></div>
        <div className="c5-card c5-counter"><span><Users size={15} /> {L('Comptes clients')}</span><strong>{overview.users}</strong></div>
        <div className="c5-card c5-counter"><span><FileText size={15} /> {L('Dossiers en revue')}</span><strong>{overview.inReview}</strong></div>
        <div className="c5-card c5-counter"><span><FileCheck2 size={15} /> {L('Dossiers générés')}</span><strong>{overview.generated}</strong></div>
      </div>}
    </>}

    {tab === 'docs' && <AdminFormalizationDocs />}
    <Suspense fallback={<p className="c5-note">{L('Chargement…')}</p>}>
    {tab === 'ops' && <AdminOps onOpen={i => { if (i.kind === 'dossier') openDossier(i.key.slice('dossier:'.length)); else setTab(i.tab as TabId); }} />}
    {tab === 'funnel' && <><AdminCampaigns /><Suspense fallback={null}><AdminCreators /></Suspense><AdminFunnel /></>}
    {tab === 'matrix' && <AdminMatrix />}
    {tab === 'circuits' && <><AdminAuthorityCircuits /><AdminCorrespondents /></>}
    {tab === 'partners' && <AdminPartners />}
    {tab === 'institutions' && <Suspense fallback={null}><AdminInstitutions onOpenTab={t => setTab(t)} /></Suspense>}
    {tab === 'state' && <AdminStateDesks />}
    {tab === 'desks' && <AdminAgencyDesks />}
    {tab === 'security' && <AuthChannelAdmin />}
    {tab === 'supervision' && <AdminSupervision />}
    {tab === 'integrations' && <AdminIntegrations />}
    {tab === 'whatsapp' && <AdminWhatsApp />}
    {tab === 'conversations' && <Suspense fallback={null}><AdminWaCenter /></Suspense>}
    {tab === 'deletion' && <Suspense fallback={null}><AdminDataDeletion /></Suspense>}
    {tab === 'voices' && <AdminNativeVoices />}
    {tab === 'rules' && <AdminReviewers />}
    {tab === 'access' && <AdminCountryAdmins />}
    {tab === 'changes' && <AdminChanges />}
    {tab === 'quotes' && <Suspense fallback={null}><AdminQuotes /></Suspense>}
    {tab === 'watch' && <AdminLegalWatch />}
    </Suspense>
    {tab === 'auto' && <AdminAutomation onOpenDossier={openDossier} />}
  </section>;
}
