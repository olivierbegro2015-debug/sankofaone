import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileText, Link2, LoaderCircle, RefreshCw, Search } from 'lucide-react';
import { L, appLocale } from './appI18n';
import { request } from './api';
import { STATUS_LABELS, type AdminReviewItem, type DocumentItem } from './types';
import { CountryFlag } from './v5/Shell';
import { countryName } from './countries';
import { dossierReference } from './v5/track';
import { CountrySearchSelect } from './CountrySearchSelect';
import { CepiciOfficialList } from './CepiciOfficialList';
import { resolveRoute, type Circuit, type Contribution } from './cepiciLibrary';
import { ENTREPRENANT_ORIGIN } from './entrepreneurStatus';
import { dossierChecks } from './compliance';
import { DOC_PAGE_SIZE, DOSSIER_STATUSES, JOB_HEALTH_LABELS, JOB_LABELS, SLOW_JOB_MS, type JobHealth, REGENERABLE_STATUSES, SOURCE_LABELS, fieldLabel, groupDossierDocuments, pairFormats, approvalStatus, type DocumentReview, type DossierLink, type GenerationJob, type LinkedDocument, jobNeedsRelaunch } from './dossierDocuments';
import { downloadAdminFile, zipAdminFiles } from './adminFiles';
import { DocCorrections } from './AdminDocCorrections';

type ListItem = { id: string; title: string; status: string; updatedAt: string; businessId: string; businessName: string; country: string; legalForm: string; counts: { generated: number; pieces: number; proofs: number } };
type ListResult = { page: number; total: number; counters: Record<string, number>; failedJobs: number; slowJobs: number; items: ListItem[] };
type MonitorItem = { id: string; recordId: string; health: JobHealth; state: string; trigger: 'SUBMISSION' | 'REGENERATION' | 'PREPARATION'; attempts: number; errorCode: string | null; files: number; durationMs: number | null; createdAt: string; updatedAt: string; title: string; recordStatus: string; businessName: string; country: string };
type MonitorResult = { page: number; total: number; windowDays: number; truncated: boolean; kpis: { total: number; completed: number; failed: number; resolved: number; stuck: number; slow: number; running: number; p50Ms: number | null; p95Ms: number | null }; items: MonitorItem[] };
type Unlinked = DocumentItem & { businessName: string; country: string; candidates: { id: string; title: string; status: string }[] };
type UnlinkedResult = { page: number; total: number; items: Unlinked[] };
type AllDoc = DocumentItem & { businessName: string; country: string; dossiers: { id: string; title: string; status: string }[] };
type AllResult = { page: number; total: number; kpis: { total: number; formalisation: number; linked: number; unlinked: number }; items: AllDoc[] };
type Detail = { item: AdminReviewItem; links: DossierLink[]; documents: DocumentItem[]; jobs: GenerationJob[]; reviews: DocumentReview[]; producerKnown?: string[] };

const STATUS_SHORT: Record<string, string> = { DRAFT: 'Brouillons', IN_REVIEW: 'En revue', APPROVED: 'Validés', DEPOSIT_REPORTED: 'Déposés', OFFICIAL_PROOF_RECORDED: 'Immatriculés' };
const CATEGORIES = ['Formalisation', 'Entreprise', 'Contrats', 'Financement', 'Signés'];
const day = (v: string) => new Date(v).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
const kind = (m: string) => m === 'application/pdf' ? 'PDF' : m.includes('word') ? 'Word' : (m.split('/')[1] ?? '').toUpperCase();

export function PageNav({ page, total, onPage }: { page: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / DOC_PAGE_SIZE));
  if (total <= DOC_PAGE_SIZE) return null;
  return <nav className="one-pager" aria-label={L('Pages de la liste')}>
    <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1}><ChevronLeft size={16} />{L('Précédent')}</button>
    <span aria-live="polite">{(page - 1) * DOC_PAGE_SIZE + 1}–{Math.min(total, page * DOC_PAGE_SIZE)} / {total} · {L('Page')} {page}/{pages}</span>
    <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages}>{L('Suivant')}<ChevronRight size={16} /></button>
  </nav>;
}

function OpenButton({ doc, onError, label }: { doc: DocumentItem; onError: (m: string) => void; label?: string }) {
  const [busy, setBusy] = useState(false);
  return <button type="button" className="c5-btn secondary small" disabled={busy} aria-label={`${L('Télécharger')} ${doc.name}`} onClick={async () => { setBusy(true); try { await downloadAdminFile(doc); } catch (e) { onError((e as Error).message); } finally { setBusy(false); } }}>{busy ? <LoaderCircle size={14} className="one-r-spin" /> : <Download size={14} />}{label ?? L('Ouvrir')}</button>;
}

/** One act: its PDF and Word twins on one line, its links, its last internal review and a review form for drafts. */
export function ActRow({ label, items, reviews, reviewable, recordId, onError, onDone, canCorrect = false, producerKnown = [] }: { label: string; items: LinkedDocument[]; reviews: DocumentReview[]; reviewable: boolean; recordId: string; onError: (m: string) => void; onDone: () => void; canCorrect?: boolean; producerKnown?: string[] }) {
  const [open, setOpen] = useState(false);
  const [fix, setFix] = useState(false);
  const word = items.find(i => i.doc.mimeType.includes('word'))?.doc;
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const first = items[0]!;
  const extra = [...new Set(items.flatMap(d => [...d.fields.map(fieldLabel), ...d.sources.map(s => SOURCE_LABELS[s] ?? s)]))];
  const last = reviews.filter(r => items.some(i => i.doc.id === r.documentId && i.doc.version === r.version)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  // Lot C0 : producteur inconnu → deux personnes différentes doivent valider la même version.
  const progress = items.map(i => approvalStatus(reviews.filter(r => r.documentId === i.doc.id && r.reviewerId && r.checksum).map(r => ({ decision: r.decision, version: r.version, checksum: r.checksum!, reviewer: r.reviewerId!, createdAt: r.createdAt })), i.doc.version, i.doc.checksum, producerKnown.includes(i.doc.id)));
  const waitingSecond = progress.some(p => p.needed === 2 && p.approvers.length === 1);
  const allowSigning = async () => {
    if (!confirm(L('Autoriser la signature de ce projet avant sa relecture ? L’exception et son motif sont notés.'))) return;
    setBusy(true);
    try { for (const i of items) await request(`/v2/admin/formalization-documents/${recordId}/signature-exception`, { method: 'POST', body: JSON.stringify({ documentId: i.doc.id, reason: comment }) }); setOpen(false); setComment(''); onDone(); }
    catch (e) { onError((e as Error).message); } finally { setBusy(false); }
  };
  const decide = async (decision: 'APPROVED_INTERNAL' | 'CHANGES_REQUESTED') => {
    setBusy(true);
    try { for (const i of items) await request(`/v2/admin/formalization-documents/${recordId}/review`, { method: 'POST', body: JSON.stringify({ documentId: i.doc.id, decision, comment }) }); setOpen(false); setComment(''); onDone(); }
    catch (e) { onError((e as Error).message); } finally { setBusy(false); }
  };
  return <li className="c5-act">
    <span>{label}<small className="c5-td-sub">v{first.doc.version} · {day(first.doc.createdAt)}{extra.length ? ` · ${extra.join(' · ')}` : ''}</small>
      {last && <small className={last.decision === 'APPROVED_INTERNAL' ? 'c5-review-ok' : 'c5-prio-high'}>{last.decision === 'APPROVED_INTERNAL' ? L('Validé en interne') : L('Corrections demandées')} · {last.reviewerName} · {day(last.createdAt)}{last.comment ? ` · « ${last.comment} »` : ''}</small>}
      {waitingSecond && <small className="c5-prio-high">{L('1 validation sur 2 : une deuxième personne doit aussi valider.')}</small>}
    </span>
    <span className="c5-act-actions">{items.map(i => <OpenButton key={i.doc.id} doc={i.doc} onError={onError} label={kind(i.doc.mimeType)} />)}{reviewable && word && <button type="button" className="c5-btn secondary small" aria-expanded={fix} onClick={() => setFix(!fix)}>{L('Contrôle IA')}</button>}{reviewable && <button type="button" className="c5-btn secondary small" aria-expanded={open} onClick={() => setOpen(!open)}>{L('Relire')}</button>}</span>
    {fix && word && <DocCorrections recordId={recordId} doc={word} canApply={canCorrect} onDone={onDone} />}
    {open && <div className="c5-act-review">
      <label className="c5-field">{L('Motif ou réserves de la relecture')}<textarea value={comment} onChange={e => setComment(e.target.value)} maxLength={2000} rows={2} /></label>
      <div className="c5-actions"><button type="button" className="c5-btn small" disabled={busy || comment.trim().length < 3} onClick={() => void decide('APPROVED_INTERNAL')}>{L('Valider en interne')}</button><button type="button" className="c5-btn secondary small" disabled={busy || comment.trim().length < 3} onClick={() => void decide('CHANGES_REQUESTED')}>{L('Demander une correction')}</button><button type="button" className="c5-btn secondary small" disabled={busy || comment.trim().length < 10} onClick={() => void allowSigning()}>{L('Autoriser la signature sans relecture')}</button></div>
      <p className="c5-td-sub">{L('Validation interne nominative, sans valeur d’acte administratif.')}</p>
    </div>}
  </li>;
}

const seconds = (ms: number | null) => ms === null ? '—' : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toLocaleString(appLocale(), { maximumFractionDigits: 1 })} s`;
const HEALTH_CLASS: Record<JobHealth, string> = { OK: '', RUNNING: '', RESOLVED: '', SLOW: 'warm', STUCK: 'warm', FAILED: 'warm' };

/** Suivi technique des productions (lecture seule, périmètre pays appliqué par le serveur) ; relance via la production contrôlée. */
function JobsMonitor({ onOpenDossier }: { onOpenDossier: (recordId: string) => void }) {
  const [filter, setFilter] = useState<'attention' | 'all'>('attention');
  const [country, setCountry] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<MonitorResult | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => { setPage(1); }, [filter, country]);
  const load = useCallback(() => request<MonitorResult>('/v2/admin/formalization-documents/jobs', { body: JSON.stringify({ page, filter, country: country || null }) }).then(setData).catch(e => setError((e as Error).message)), [page, filter, country]);
  useEffect(() => { void load(); }, [load]);
  const retry = async (j: MonitorItem) => {
    if (!confirm(L('Relancer la production de ce dossier ? Une nouvelle version est créée seulement si elle n’existe pas déjà.'))) return;
    setBusy(j.id); setError(''); setNotice('');
    try { const r = await request<{ unchanged: boolean; created: number }>(`/v2/admin/formalization-documents/${j.recordId}/generation`, { method: 'POST', body: JSON.stringify({ confirm: true }) }); setNotice(r.unchanged ? L('Données inchangées depuis la dernière production : aucune nouvelle version créée.') : `${r.created} ${L('nouveaux fichiers produits et rattachés.')}`); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(''); }
  };
  const k = data?.kpis;
  return <>
    <div className="c5-chips-row">
      <span className="c5-badge">{k?.total ?? '—'} {L('productions sur')} {data?.windowDays ?? 30} {L('jours')}</span>
      <span className="c5-badge">{k?.completed ?? '—'} {L('terminées')}</span>
      <span className={`c5-badge ${k?.failed ? 'warm' : ''}`}>{k?.failed ?? '—'} {L('en échec')}</span>
      <span className={`c5-badge ${k?.stuck ? 'warm' : ''}`}>{k?.stuck ?? '—'} {L('bloquées')}</span>
      <span className={`c5-badge ${k?.slow ? 'warm' : ''}`}>{k?.slow ?? '—'} {L('lentes')} (&gt; {SLOW_JOB_MS / 1000} s)</span>
      <span className="c5-badge">{L('Durée médiane')} {seconds(k?.p50Ms ?? null)} · P95 {seconds(k?.p95Ms ?? null)}</span>
    </div>
    <div className="c5-docs-filters">
      <label className="c5-field c5-field-sm">{L('Afficher')}<select value={filter} onChange={e => setFilter(e.target.value as 'attention' | 'all')}><option value="attention">{L('À surveiller')}</option><option value="all">{L('Toutes les productions')}</option></select></label>
      <CountrySearchSelect kind="filter" label={L('Pays')} allLabel={L('Tous les pays')} value={country} onChange={setCountry} />
    </div>
    {error && <div className="one-r-error" role="alert">{error}</div>}
    {notice && <div className="one-r-success" role="status">{notice}</div>}
    {data && !data.items.length ? <div className="c5-panel"><h2 className="c5-panel-title">{filter === 'attention' ? L('Aucune production en échec, bloquée ou lente') : L('Aucune production sur la période')}</h2></div> : data && <div className="c5-table-wrap"><table className="c5-table c5-table-stack">
      <thead><tr><th>{L('Dossier')}</th><th>{L('Pays')}</th><th>{L('État')}</th><th>{L('Durée')}</th><th>{L('Action')}</th></tr></thead>
      <tbody>{data.items.map(j => <tr key={j.id}>
        <td><strong>{dossierReference(j.recordId)}</strong><small className="c5-td-sub">{j.title} · {j.businessName} · {j.trigger === 'SUBMISSION' ? L('à l’envoi') : j.trigger === 'PREPARATION' ? L('dès la CNI') : L('nouvelle version')} · {day(j.createdAt)}</small></td>
        <td>{j.country ? <span className="c5-td-country"><CountryFlag code={j.country} className="c5-flag-sm" />{countryName(j.country)}</span> : '—'}</td>
        <td><span className={`c5-badge ${HEALTH_CLASS[j.health]}`}>{L(JOB_HEALTH_LABELS[j.health])}</span><small className="c5-td-sub">{L(JOB_LABELS[j.state as keyof typeof JOB_LABELS] ?? j.state)} · {j.attempts} {L(j.attempts > 1 ? 'essais' : 'essai')} · {j.files} {L('fichiers')}{j.errorCode ? ` · ${L('code')} ${j.errorCode}` : ''}</small></td>
        <td>{seconds(j.durationMs)}</td>
        <td><div className="c5-actions"><button type="button" className="c5-btn small secondary" onClick={() => onOpenDossier(j.recordId)}>{L('Voir le dossier')}</button>
          {(j.health === 'FAILED' || j.health === 'STUCK') && ((REGENERABLE_STATUSES as readonly string[]).includes(j.recordStatus)
            ? <button type="button" className="c5-btn small" disabled={busy === j.id} onClick={() => void retry(j)}>{busy === j.id ? <LoaderCircle size={14} className="one-r-spin" /> : <RefreshCw size={14} />}{L('Relancer')}</button>
            : <small className="c5-td-sub">{L('Le client doit renvoyer le dossier.')}</small>)}</div></td>
      </tr>)}</tbody>
    </table></div>}
    {data && <PageNav page={data.page} total={data.total} onPage={setPage} />}
    {data?.truncated && <p className="c5-td-sub">{L('Seules les 2 000 productions les plus récentes sont analysées.')}</p>}
  </>;
}

function DossierDetail({ id, onChanged }: { id: string; onChanged: () => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [zip, setZip] = useState('');
  const [regen, setRegen] = useState(false);
  const load = useCallback(() => request<Detail>(`/v2/admin/formalization-documents/${id}`).then(setDetail).catch(e => setError((e as Error).message)), [id]);
  useEffect(() => { void load(); }, [load]);
  if (error && !detail) return <p role="alert" className="one-r-error">{error}</p>;
  if (!detail) return <p className="c5-td-sub"><LoaderCircle size={14} className="one-r-spin" /> {L('Chargement…')}</p>;
  const { item, links, documents, jobs, reviews } = detail;
  const g = groupDossierDocuments(links, documents, item.data);
  const country = item.business?.country ?? '';
  const ent = item.data['origin'] === ENTREPRENANT_ORIGIN;
  const routeId = country === 'CI' && !ent ? resolveRoute(String(item.data['legalForm'] ?? item.business?.legalForm ?? ''), (item.data['circuit'] as Circuit) || 'ssp', (item.data['contributionType'] as Contribution) || 'numeraire') : null;
  const checks = item.business && item.data['origin'] !== 'EXISTING_REGISTRATION' ? dossierChecks(item.business, item, documents) : [];
  const current = [...g.generated, ...g.clientPieces, ...g.proofs];
  const canRegen = (REGENERABLE_STATUSES as readonly string[]).includes(item.status);
  const refresh = () => { void load(); onChanged(); };
  const regenerate = async () => {
    if (!confirm(L('Produire une nouvelle version des documents de ce dossier ? Les versions actuelles restent conservées.'))) return;
    setRegen(true); setError(''); setNotice('');
    try { const r = await request<{ unchanged: boolean; created: number }>(`/v2/admin/formalization-documents/${id}/generation`, { method: 'POST', body: JSON.stringify({ confirm: true }) }); setNotice(r.unchanged ? L('Données inchangées depuis la dernière production : aucune nouvelle version créée.') : `${r.created} ${L('nouveaux fichiers produits et rattachés.')}`); refresh(); }
    catch (e) { setError((e as Error).message); refresh(); } finally { setRegen(false); }
  };
  const section = (title: string, list: LinkedDocument[], empty: string, reviewable = false) => <div className="one-library-pack"><h4>{L(title)} · {list.length}</h4>{list.length ? <ul className="c5-doclist">{pairFormats(list).map(p => <ActRow key={p.key} label={p.label} items={p.items} reviews={reviews} reviewable={reviewable} recordId={id} onError={setError} onDone={refresh} canCorrect={canRegen} producerKnown={detail.producerKnown ?? []} />)}</ul> : <p className="one-journey-note">{L(empty)}</p>}</div>;
  return <div className="c5-split">
    <div className="c5-panel">
      <p className="c5-eyebrow">{dossierReference(item.id)} · {L(STATUS_LABELS[item.status] ?? item.status)}</p>
      <h2 className="c5-panel-title">{item.title}</h2>
      <div className="c5-actions">
        {current.length > 0 && <button type="button" className="c5-btn secondary" disabled={Boolean(zip)} onClick={async () => { setError(''); try { await zipAdminFiles([['Documents produits', g.generated.map(x => x.doc)], ['Pièces du client', g.clientPieces.map(x => x.doc)], ['Preuves', g.proofs.map(x => x.doc)]], `${dossierReference(item.id)} - ${item.title}.zip`, (d, t) => setZip(`${d} / ${t}`), `${dossierReference(item.id)} ${item.title}`); } catch (e) { setError((e as Error).message); } finally { setZip(''); } }}><Download size={14} />{zip ? `${L('Préparation')} ${zip}…` : `${L('Tout le dossier en un fichier')} (${current.length})`}</button>}
        {canRegen && <button type="button" className="c5-btn secondary" disabled={regen} onClick={() => void regenerate()}>{regen ? <LoaderCircle size={14} className="one-r-spin" /> : <RefreshCw size={14} />}{L('Produire une nouvelle version')}</button>}
      </div>
      {notice && <p role="status" className="one-r-success">{notice}</p>}
      {error && <p role="alert" className="one-r-error">{error}</p>}
      {section('Documents produits par Sankofa', g.generated, item.status === 'DRAFT' ? 'Produits automatiquement à l’envoi du dossier.' : 'Aucun document produit rattaché.', true)}
      {section('Pièces fournies par le client', g.clientPieces, 'Aucune pièce rattachée.')}
      {section('Preuves de dépôt et d’immatriculation', g.proofs, 'Aucune preuve enregistrée.')}
      {g.previous.length > 0 && <details className="one-library-pack"><summary>{L('Versions précédentes conservées')} · {g.previous.length}</summary><ul className="c5-doclist">{pairFormats(g.previous).map(p => <ActRow key={p.key} label={p.label} items={p.items} reviews={reviews} reviewable={false} recordId={id} onError={setError} onDone={refresh} />)}</ul></details>}
    </div>
    <div className="c5-panel">
      <h2 className="c5-panel-title">{L('Pièces attendues')}</h2>
      {checks.length ? <ul className="one-journey-checks">{checks.map(c => <li key={c.key}><span>{c.ok ? '✓' : '○'}</span>{c.label}</li>)}</ul> : <p className="one-journey-note">{L('Contrôle du certificat déclaré auprès de l’autorité.')}</p>}
      <h2 className="c5-panel-title">{L('Historique de production')}</h2>
      {jobs.length ? <ul className="one-journey-checks">{jobs.map(j => <li key={j.id}><span>{j.state === 'COMPLETED' ? '✓' : j.state === 'FAILED' ? '!' : '○'}</span>{day(j.createdAt)} · {j.trigger === 'SUBMISSION' ? L('envoi du dossier') : j.trigger === 'PREPARATION' ? L('rempli dès la CNI') : L('nouvelle version')} · {L(JOB_LABELS[j.state])} · {j.documentIds.length} {L('fichiers')}{j.attempts > 1 ? ` · ${j.attempts} ${L('tentatives')}` : ''}{j.errorCode ? ` · ${j.errorCode}` : ''}</li>)}</ul> : <p className="c5-td-sub">{L('Aucune production suivie pour l’instant (fichiers antérieurs retrouvés par leurs liens).')}</p>}
      {jobNeedsRelaunch(jobs[0]) && canRegen && jobs[0]?.state === 'PROCESSING' && <p role="status" className="c5-td-sub">{L('Production restée en cours : elle s’est sans doute interrompue. Tu peux la relancer sans créer de doublon.')}</p>}
      {jobNeedsRelaunch(jobs[0]) && canRegen && <button type="button" className="c5-btn small" disabled={regen} onClick={() => void regenerate()}><RefreshCw size={14} />{L('Relancer la production')}</button>}
      {routeId && <div className="one-library-pack"><h4>{L('Modèles officiels CEPICI')} · {routeId}</h4><CepiciOfficialList routeId={routeId} /></div>}
    </div>
  </div>;
}

function LinkForm({ doc, onDone, onError }: { doc: Unlinked; onDone: () => void; onError: (m: string) => void }) {
  const [recordId, setRecordId] = useState('');
  const [note, setNote] = useState('');
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!doc.candidates.length) return <small className="c5-td-sub">{L('Aucun dossier de cette entreprise')}</small>;
  return <form className="c5-link-form" onSubmit={async e => { e.preventDefault(); setBusy(true); try { await request(`/v2/admin/formalization-documents/unlinked/${doc.id}/link`, { method: 'POST', body: JSON.stringify({ recordId, note, confirm: sure }) }); onDone(); } catch (x) { onError((x as Error).message); } finally { setBusy(false); } }}>
    <select required value={recordId} onChange={e => setRecordId(e.target.value)} aria-label={L('Dossier de rattachement')}><option value="">{L('Choisir le dossier')}</option>{doc.candidates.map(c => <option key={c.id} value={c.id}>{dossierReference(c.id)} · {c.title}</option>)}</select>
    <input required minLength={3} maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder={L('Motif (pièce vérifiée…)')} aria-label={L('Motif du rattachement')} />
    <label className="c5-td-sub"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} required /> {L('J’ai vérifié que ce document appartient à ce dossier')}</label>
    <button type="submit" className="c5-btn small" disabled={busy || !recordId || !sure}><Link2 size={14} />{L('Rattacher')}</button>
  </form>;
}

export function AdminFormalizationDocs() {
  const [status, setStatus] = useState<string>('');
  const [country, setCountry] = useState('');
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'dossiers' | 'all' | 'unlinked' | 'jobs'>('dossiers');
  const [category, setCategory] = useState('');
  const [linked, setLinked] = useState('');
  const [format, setFormat] = useState('');
  const [list, setList] = useState<ListResult | null>(null);
  const [all, setAll] = useState<AllResult | null>(null);
  const [unlinked, setUnlinked] = useState<UnlinkedResult | null>(null);
  const [unlinkedPage, setUnlinkedPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [linking, setLinking] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => { const t = setTimeout(() => setSearch(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);
  useEffect(() => { setPage(1); }, [status, country, search, view, category, linked, format]);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [l, u, a] = await Promise.all([
        request<ListResult>('/v2/admin/formalization-documents', { body: JSON.stringify({ page: view === 'dossiers' ? page : 1, status: status || null, country: country || null, search: view === 'dossiers' ? search : '' }) }),
        request<UnlinkedResult>('/v2/admin/formalization-documents/unlinked', { body: JSON.stringify({ page: unlinkedPage }) }),
        request<AllResult>('/v2/admin/documents', { body: JSON.stringify({ page: view === 'all' ? page : 1, country: country || null, search: view === 'all' ? search : '', category: category || null, linked: linked || null, format: format || null }) }),
      ]);
      setList(l); setUnlinked(u); setAll(a);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [page, status, country, search, unlinkedPage, view, category, linked, format]);
  useEffect(() => { void load(); }, [load]);
  const totalAll = useMemo(() => list ? Object.values(list.counters).reduce((a, b) => a + b, 0) : 0, [list]);

  return <section aria-label={L('Documents de formalisation')}>
    <div className="c5-cards c5-counters">
      <button type="button" className={`c5-card c5-counter ${view === 'dossiers' && !status ? 'active' : ''}`} onClick={() => { setView('dossiers'); setStatus(''); }}><span>{L('Tous les dossiers')}</span><strong>{totalAll}</strong></button>
      {DOSSIER_STATUSES.map(s => <button type="button" key={s} className={`c5-card c5-counter ${view === 'dossiers' && status === s ? 'active' : ''}`} onClick={() => { setView('dossiers'); setStatus(status === s ? '' : s); }}><span>{L(STATUS_SHORT[s]!)}</span><strong>{list?.counters[s] ?? '—'}</strong></button>)}
      <button type="button" className={`c5-card c5-counter ${view === 'all' ? 'active' : ''}`} onClick={() => setView('all')}><span>{L('Tous les fichiers')}</span><strong>{all?.kpis.total ?? '—'}</strong></button>
      <button type="button" className={`c5-card c5-counter ${view === 'unlinked' ? 'active' : ''}`} onClick={() => setView('unlinked')}><span>{L('À attribuer')}</span><strong>{unlinked?.total ?? '—'}</strong></button>
      <button type="button" className={`c5-card c5-counter ${view === 'jobs' ? 'active' : ''} ${(list?.failedJobs ?? 0) > 0 ? 'c5-counter-alert' : ''}`} onClick={() => setView('jobs')}><span>{L('Productions à surveiller')}</span><strong>{list ? list.failedJobs + list.slowJobs : '—'}</strong></button>
    </div>
    {error && <div className="one-r-error" role="alert">{error}</div>}
    {notice && <div className="one-r-success" role="status">{notice}</div>}
    {view !== 'unlinked' && view !== 'jobs' && <div className="c5-docs-filters">
      <label className="c5-field"><span><Search size={14} /> {L('Rechercher')}</span><input type="search" value={typed} onChange={e => setTyped(e.target.value)} placeholder={view === 'all' ? L('Nom du fichier') : L('Référence SNK, dossier ou entreprise')} maxLength={80} /></label>
      <CountrySearchSelect kind="filter" label={L('Pays')} allLabel={L('Tous les pays')} value={country} onChange={setCountry} />
      {view === 'all' && <>
        <label className="c5-field c5-field-sm">{L('Catégorie')}<select value={category} onChange={e => setCategory(e.target.value)}><option value="">{L('Toutes')}</option>{CATEGORIES.map(c => <option key={c} value={c}>{L(c)}</option>)}</select></label>
        <label className="c5-field c5-field-sm">{L('Dossier')}<select value={linked} onChange={e => setLinked(e.target.value)}><option value="">{L('Tous')}</option><option value="yes">{L('Rattachés')}</option><option value="no">{L('Sans dossier')}</option></select></label>
        <label className="c5-field c5-field-sm">{L('Format')}<select value={format} onChange={e => setFormat(e.target.value)}><option value="">{L('Tous')}</option><option value="pdf">PDF</option><option value="word">Word</option><option value="image">{L('Image')}</option></select></label>
      </>}
      {loading && <LoaderCircle size={16} className="one-r-spin" aria-label={L('Chargement…')} />}
    </div>}

    {view === 'dossiers' && <>
      {list && !list.items.length ? <div className="c5-panel"><h2 className="c5-panel-title">{L('Aucun dossier pour ces filtres')}</h2></div> : list && <div className="c5-table-wrap"><table className="c5-table c5-table-stack">
        <thead><tr><th>{L('Dossier')}</th><th>{L('Pays')}</th><th>{L('Statut')}</th><th>{L('Documents')}</th><th>{L('Action')}</th></tr></thead>
        <tbody>{list.items.map(r => <Fragment key={r.id}><tr>
          <td><strong>{dossierReference(r.id)}</strong><small className="c5-td-sub">{r.title} · {r.businessName} · {day(r.updatedAt)}</small></td>
          <td>{r.country ? <span className="c5-td-country"><CountryFlag code={r.country} className="c5-flag-sm" />{countryName(r.country)}</span> : '—'}</td>
          <td><span className={`c5-badge ${r.status === 'DRAFT' ? 'warm' : ''}`}>{L(STATUS_LABELS[r.status] ?? r.status)}</span></td>
          <td><span className="c5-td-sub"><FileText size={13} /> {r.counts.generated} {L(r.counts.generated > 1 ? 'produits' : 'produit')} · {r.counts.pieces} {L(r.counts.pieces > 1 ? 'pièces' : 'pièce')} · {r.counts.proofs} {L(r.counts.proofs > 1 ? 'preuves' : 'preuve')}</span>{r.status !== 'DRAFT' && r.counts.generated === 0 && <small className="c5-prio-high"> {L('Aucun document produit rattaché')}</small>}</td>
          <td><button type="button" className="c5-btn small secondary" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? L('Fermer') : L('Voir')}</button></td>
        </tr>{open === r.id && <tr className="c5-td-detail"><td colSpan={5}><DossierDetail id={r.id} onChanged={() => void load()} /></td></tr>}</Fragment>)}</tbody>
      </table></div>}
      {list && <PageNav page={list.page} total={list.total} onPage={setPage} />}
    </>}

    {view === 'all' && all && <>
      <div className="c5-chips-row"><span className="c5-badge">{all.kpis.formalisation} {L('de formalisation')}</span><span className="c5-badge">{all.kpis.linked} {L('rattachés à un dossier')}</span><span className="c5-badge warm">{all.kpis.unlinked} {L('sans dossier')}</span></div>
      {!all.items.length ? <div className="c5-panel"><h2 className="c5-panel-title">{L('Aucun fichier pour ces filtres')}</h2></div> : <div className="c5-table-wrap"><table className="c5-table c5-table-stack">
        <thead><tr><th>{L('Document')}</th><th>{L('Entreprise')}</th><th>{L('Dossier lié')}</th><th>{L('Action')}</th></tr></thead>
        <tbody>{all.items.map(d => <tr key={d.id}><td><strong>{d.name}</strong><small className="c5-td-sub">{L(d.category)} · {kind(d.mimeType)} · v{d.version} · {day(d.createdAt)}</small></td><td>{d.country && <span className="c5-td-country"><CountryFlag code={d.country} className="c5-flag-sm" />{d.businessName}</span>}</td><td>{d.dossiers.length ? d.dossiers.map(x => <small key={x.id} className="c5-td-sub">{dossierReference(x.id)} · {x.title}</small>) : <small className="c5-td-sub">—</small>}</td><td><OpenButton doc={d} onError={setError} /></td></tr>)}</tbody>
      </table></div>}
      <PageNav page={all.page} total={all.total} onPage={setPage} />
    </>}

    {view === 'jobs' && <JobsMonitor onOpenDossier={id => { setView('dossiers'); setStatus(''); setTyped(dossierReference(id)); setOpen(id); }} />}

    {view === 'unlinked' && <>
      <p className="one-journey-note">{L('Documents produits par Sankofa qu’aucun lien enregistré ne rattache à un dossier. Ils restent dans le coffre de l’entreprise, rien n’est supprimé. Un rattachement manuel est vérifié et journalisé.')}</p>
      {unlinked && !unlinked.items.length ? <div className="c5-panel"><h2 className="c5-panel-title">{L('Aucun document à attribuer')}</h2></div> : unlinked && <div className="c5-table-wrap"><table className="c5-table c5-table-stack">
        <thead><tr><th>{L('Document')}</th><th>{L('Entreprise')}</th><th>{L('Action')}</th></tr></thead>
        <tbody>{unlinked.items.map(d => <tr key={d.id}><td><strong>{d.name}</strong><small className="c5-td-sub">{kind(d.mimeType)} · v{d.version} · {day(d.createdAt)}</small></td><td>{d.country && <span className="c5-td-country"><CountryFlag code={d.country} className="c5-flag-sm" />{d.businessName}</span>}</td>
          <td><div className="c5-actions"><OpenButton doc={d} onError={setError} />{linking !== d.id && <button type="button" className="c5-btn small secondary" onClick={() => setLinking(d.id)}><Link2 size={14} />{L('Rattacher')}</button>}</div>{linking === d.id && <LinkForm doc={d} onError={setError} onDone={() => { setLinking(null); setNotice(L('Document rattaché et journalisé.')); void load(); }} />}</td></tr>)}</tbody>
      </table></div>}
      {unlinked && <PageNav page={unlinked.page} total={unlinked.total} onPage={setUnlinkedPage} />}
    </>}
  </section>;
}
