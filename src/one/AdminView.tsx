import { AdminDashboard } from './AdminDashboard';
import './adminDashboard.css';
import { L, appLocale } from './appI18n';
// @ts-nocheck -- ported from the original codebase, which used a looser TypeScript config
import { Fragment, useCallback, useEffect, useState } from 'react';
import { ArrowRight, Building2, Check, ChevronDown, FileCheck2, FileText, LoaderCircle, RotateCcw, Search, Users } from 'lucide-react';
import { request } from './api';
import { KIND_LABELS, STATUS_LABELS, type AdminOverview, type AdminReviewItem } from './types';
import './records.css';
import { StaffFormalization } from './StaffFormalization';
import { AdminPartners } from './AdminPartners';
import { AuthChannelAdmin } from './WhatsAppSecurity';
import { AdminIntegrations } from './AdminIntegrations';
import { AdminWhatsApp } from './AdminWhatsApp';
import { AdminSupervision } from './AdminSupervision';
import { AdminFormalizationDocs } from './AdminFormalizationDocs';
import { AdminNativeVoices } from './AdminNativeVoices';
import { AdminLegalWatch } from './AdminLegalWatch';
import { AdminAutomation } from './AdminAutomation';
import { C5Head, CountryFlag } from './v5/Shell';
import { dossierReference } from './v5/track';
import { BUCKET_LABEL, BUCKET_ORDER, classify, operatorChecklist, priority, type QueueBucket, type QueueCounters } from './operatorQueue';
import { PageNav } from './AdminFormalizationDocs';
import { CountrySearchSelect } from './CountrySearchSelect';
import { AdminFunnel } from './AdminFunnel';
import { AdminMatrix } from './AdminMatrix';
import { ALL_CAPABILITIES } from './countryCapability';
import { countryName } from './countries';

const date = (value: string) => new Date(value).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

export function AdminView() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [queue, setQueue] = useState<AdminReviewItem[]>([]);
  const [queueMeta, setQueueMeta] = useState<{ page: number; total: number; active: number; buckets: Record<QueueBucket, number>; counters: QueueCounters; truncated: boolean } | null>(null);
  const [filter, setFilter] = useState<QueueBucket | 'ALL'>('ALL');
  const [queuePage, setQueuePage] = useState(1);
  const [queueCountry, setQueueCountry] = useState('');
  const [typed, setTyped] = useState('');
  const [queueSearch, setQueueSearch] = useState('');
  const [queueLoading, setQueueLoading] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  useEffect(() => { const t = setTimeout(() => setQueueSearch(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);
  useEffect(() => { setQueuePage(1); }, [filter, queueCountry, queueSearch]);
  // V6.0 P2 : une page de 20 dossiers ; compteurs et étapes calculés par le serveur sur tout le périmètre.
  const load = useCallback(async () => {
    setError(''); setQueueLoading(true);
    try {
      const [o, r] = await Promise.all([
        request<AdminOverview>('/v2/admin/overview'),
        request<{ page: number; total: number; active: number; buckets: Record<QueueBucket, number>; counters: QueueCounters; truncated: boolean; items: AdminReviewItem[] }>('/v2/admin/review/queue', { body: JSON.stringify({ page: queuePage, filter: filter === 'ALL' ? 'ACTIVE' : filter, country: queueCountry || null, search: queueSearch }) }),
      ]);
      setOverview(o); setQueue(r.items); setQueueMeta(r);
    } catch (e) { setError((e as Error).message); }
    finally { setQueueLoading(false); }
  }, [queuePage, filter, queueCountry, queueSearch]);
  useEffect(() => { void load(); }, [load]);

  const decide = async (item: AdminReviewItem, action: 'APPROVED' | 'DRAFT') => {
    setPending(item.id); setError(''); setNotice('');
    try {
      await request('/v2/admin/review', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, kind: item.kind, id: item.id, action, note: reviewNotes[item.id] ?? '' }) });
      setNotice(action === 'APPROVED' ? `« ${item.title} » validé. Le client a été notifié.` : `« ${item.title} » renvoyé en brouillon. Le client a été notifié.`);
      await load();
    } catch (e) { setError((e as Error).message); }
    finally { setPending(null); }
  };

  const [tab, setTab] = useState<'queue' | 'docs' | 'packs' | 'stats' | 'funnel' | 'matrix' | 'partners' | 'security' | 'supervision' | 'integrations' | 'whatsapp' | 'voices' | 'watch' | 'auto'>('queue');
  const count = queueMeta?.counters ?? { nouveaux: 0, aControler: 0, exceptions: 0, preuves: 0 };
  const shown = queue;
  const tabs = [['queue', 'File des dossiers'], ['docs', 'Documents de formalisation'], ['packs', 'Packs pays'], ['stats', 'Statistiques'], ['funnel', 'Entonnoir'], ['matrix', 'Pays × services'], ['partners', 'Partenaires'], ['watch', 'Veille IA'], ['auto', 'Automatique'], ['supervision', 'Supervision'], ['voices', 'Djeli IA · Voix natives'], ['integrations', 'Connexions & API'], ['whatsapp', 'WhatsApp Business'], ['security', 'Sécurité WhatsApp']] as const;

  return <section className="c5-bo" aria-label="Administration Legalis Africa">
    <C5Head eyebrow={L('Back-office · Legalis Africa')} title={tab === 'packs' ? L('Packs pays — 54 pays') : tab === 'docs' ? L('Documents de formalisation') : L('Centre opérateur')} sub={tab === 'packs' ? L('Les règles nationales sont activées seulement après validation juridique, sources officielles et version datée.') : tab === 'docs' ? L('Tous les dossiers, brouillons compris, avec les documents qui leur sont réellement rattachés.') : L('Les dossiers sont classés par priorité, pays et niveau de vérification.')} />
    <div className="c5-auth-tabs" role="tablist" aria-label={L('Rubriques')}>{tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{L(label)}</button>)}</div>
    {error && <div className="one-r-error" role="alert">{error}</div>}
    {notice && <div className="one-r-success" role="status"><Check size={16} />{notice}</div>}

    {tab === 'queue' && <>
      <div className="c5-cards c5-counters">
        {([['Nouveaux', count.nouveaux, 'TO_QUALIFY'], ['À contrôler', count.aControler, 'STANDARD_CHECK'], ['Exceptions', count.exceptions, 'LEGAL_EXCEPTION'], ['Preuves', count.preuves, 'AWAITING_AUTHORITY']] as const).map(([label, n, b]) => <button key={label} className={`c5-card c5-counter ${filter === b ? 'active' : ''}`} onClick={() => setFilter(filter === b ? 'ALL' : b)}><span>{L(label)}</span><strong>{n}</strong></button>)}
      </div>
      <div className="c5-chips c5-bucket-filter" role="group" aria-label={L('Étapes de la file')}>
        <button type="button" className={filter === 'ALL' ? 'on' : ''} onClick={() => setFilter('ALL')}>{L('Tous en cours')} · {queueMeta?.active ?? '—'}</button>
        {BUCKET_ORDER.map(b => <button type="button" key={b} className={filter === b ? 'on' : ''} onClick={() => setFilter(b)}>{L(BUCKET_LABEL[b])} · {queueMeta?.buckets[b] ?? '—'}</button>)}
      </div>
      <div className="c5-docs-filters">
        <label className="c5-field"><span><Search size={14} /> {L('Rechercher')}</span><input type="search" value={typed} onChange={e => setTyped(e.target.value)} placeholder={L('Référence SNK, dossier ou entreprise')} maxLength={80} /></label>
        <CountrySearchSelect kind="filter" label={L('Pays')} allLabel={L('Tous les pays')} value={queueCountry} onChange={setQueueCountry} />
        {queueLoading && <LoaderCircle size={16} className="one-r-spin" aria-label={L('Chargement…')} />}
      </div>
      {queueMeta?.truncated && <p className="c5-td-sub" role="status">{L('File très longue : seuls les 5 000 dossiers les plus récents sont comptés. Affine avec le pays ou la recherche.')}</p>}
      {!shown.length ? <div className="c5-panel"><h2 className="c5-panel-title">{L('Aucun dossier en attente')}</h2></div> : <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>{L('Dossier')}</th><th>{L('Pays')}</th><th>{L('Statut')}</th><th>{L('Priorité')}</th><th>{L('Action')}</th></tr></thead>
        <tbody>{shown.map(item => {
          const open = expanded === item.id; const bucket = classify(item); const prio = priority(item);
          return <Fragment key={item.id}><tr>
            <td><strong>{dossierReference(item.id)}</strong><small className="c5-td-sub">{item.title} · {item.businessName} · {date(item.updatedAt)}</small></td>
            <td>{item.business?.country ? <span className="c5-td-country"><CountryFlag code={item.business.country} className="c5-flag-sm" />{countryName(item.business.country)}</span> : L('À qualifier')}</td>
            <td><span className={`c5-badge ${bucket === 'LEGAL_EXCEPTION' || bucket === 'TO_QUALIFY' ? 'warm' : ''}`}>{L(BUCKET_LABEL[bucket])}</span></td>
            <td><span className={prio === 'Haute' ? 'c5-prio-high' : ''}>{L(prio)}</span></td>
            <td><button className="c5-btn small secondary" aria-expanded={open} onClick={() => setExpanded(open ? null : item.id)}>{open ? L('Fermer') : bucket === 'PROOF_TO_VERIFY' || bucket === 'AWAITING_AUTHORITY' ? L('Vérifier') : L('Traiter')}</button></td>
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
      {overview && <div className="c5-cards c5-counters">
        <div className="c5-card c5-counter"><span><Building2 size={15} /> {L('Entreprises')}</span><strong>{overview.businesses}</strong></div>
        <div className="c5-card c5-counter"><span><Users size={15} /> {L('Comptes clients')}</span><strong>{overview.users}</strong></div>
        <div className="c5-card c5-counter"><span><FileText size={15} /> {L('Dossiers en revue')}</span><strong>{overview.inReview}</strong></div>
        <div className="c5-card c5-counter"><span><FileCheck2 size={15} /> {L('Dossiers générés')}</span><strong>{overview.generated}</strong></div>
      </div>}
    </>}

    {tab === 'docs' && <AdminFormalizationDocs />}
    {tab === 'funnel' && <AdminFunnel />}
    {tab === 'matrix' && <AdminMatrix />}
    {tab === 'partners' && <AdminPartners />}
    {tab === 'security' && <AuthChannelAdmin />}
    {tab === 'supervision' && <AdminSupervision />}
    {tab === 'integrations' && <AdminIntegrations />}
    {tab === 'whatsapp' && <AdminWhatsApp />}
    {tab === 'voices' && <AdminNativeVoices />}
    {tab === 'watch' && <AdminLegalWatch />}
    {tab === 'auto' && <AdminAutomation />}
  </section>;
}
