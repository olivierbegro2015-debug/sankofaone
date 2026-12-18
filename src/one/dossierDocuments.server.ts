// Server-only: reads and writes of the dossier ↔ document links for the back-office (V6.0 lot P1).
// Callers (engine admin section) have already checked the admin role; every function here applies the country scope.
import type { SupabaseClient } from '@supabase/supabase-js';
import { DOC_PAGE_SIZE, DOSSIER_STATUSES, FORMAT_MIME, GENERATOR_VERSION, ilikeTerm, isGenerationAction, jobDecision, linkCounts, pageRange, referenceRange, reviewError, approvalStatus, type DocQuery, type Docs360Query, type DossierLink, type GenerationJob, type GenerationTrigger } from './dossierDocuments';

type Db = SupabaseClient<any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped PostgREST rows with embedded resources
type Row = any;
export interface AdminScope { global: boolean; countries: string[] }
export class ScopeError extends Error {}

async function rows<T = Row[]>(p: PromiseLike<{ data: unknown; error: { message: string } | null; count?: number | null }>): Promise<{ data: T; count: number }> {
  const r = await p;
  if (r.error) throw new Error(r.error.message);
  return { data: (r.data ?? []) as T, count: Number(r.count ?? 0) };
}
async function one(p: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<{ data: Row | null }> {
  const r = await p;
  if (r.error) throw new Error(r.error.message);
  return { data: (r.data ?? null) as Row | null };
}
const toDoc = (d: Row) => ({ id: d.id, businessId: d.business_id, name: d.name, category: d.category, mimeType: d.mime_type, size: d.size, checksum: d.checksum, version: d.version, createdAt: d.created_at });
const toLink = (l: Row): DossierLink => ({ documentId: l.document_id, role: l.role, source: l.link_source, field: l.field ?? '', createdAt: l.created_at });

/** Links the documents produced while submitting a dossier (same request). Duplicates are ignored, nothing is overwritten. */
export async function linkGeneratedDocuments(db: Db, businessId: string, recordId: string, generated: { id: string; action: string }[]) {
  const linkRows = generated.filter(g => isGenerationAction(g.action) && g.id !== recordId)
    .map(g => ({ business_id: businessId, record_id: recordId, document_id: g.id, role: 'GENERATED', link_source: 'GENERATION', field: '', generation_action: g.action }));
  if (!linkRows.length) return 0;
  const { error } = await db.from('record_documents').upsert(linkRows, { onConflict: 'record_id,document_id,field', ignoreDuplicates: true });
  // Never fail a submission already saved: an unlinked document stays visible under « non attribués ».
  if (error) { console.error('record_documents link', error.message); return 0; }
  return linkRows.length;
}

const scoped = (query: any, scope: AdminScope, column: string) => scope.global ? query : query.in(column, scope.countries.length ? scope.countries : ['--']);

/** Paginated inventory of formalization dossiers (every state), with counters and link counts. */
export async function listFormalizationDossiers(db: Db, scope: AdminScope, q: DocQuery) {
  if (q.country && !scope.global && !scope.countries.includes(q.country)) throw new ScopeError('Ce pays ne fait pas partie de ton périmètre.');
  const base = (select: string, opts?: { count: 'exact'; head?: boolean }) => {
    let query = db.from('records').select(select, opts).eq('kind', 'formalizations');
    query = scoped(query, scope, 'businesses.country');
    if (q.country) query = query.eq('businesses.country', q.country);
    return query;
  };
  let list = base('id, title, status, created_at, updated_at, business_id, businesses!inner(name, country, legal_form)', { count: 'exact' });
  if (q.status) list = list.eq('status', q.status);
  const term = ilikeTerm(q.search);
  if (term) {
    let bizQuery = db.from('businesses').select('id').ilike('name', `%${term}%`).limit(200);
    bizQuery = scoped(bizQuery, scope, 'country');
    const { data: biz } = await rows(bizQuery);
    const range = referenceRange(q.search);
    const or = [`title.ilike.%${term}%`];
    if (biz.length) or.push(`business_id.in.(${biz.map(b => b.id).join(',')})`);
    if (range) or.push(`and(id.gte.${range[0]},id.lte.${range[1]})`);
    list = list.or(or.join(','));
  }
  const [from, to] = pageRange(q.page);
  const [page, ...statusCounts] = await Promise.all([
    rows(list.order('updated_at', { ascending: false }).range(from, to)),
    ...DOSSIER_STATUSES.map(s => rows(base('id, businesses!inner(country)', { count: 'exact', head: true }).eq('status', s))),
  ]);
  const ids = page.data.map(r => r.id as string);
  const { data: links } = ids.length ? await rows(db.from('record_documents').select('record_id, document_id, role').in('record_id', ids)) : { data: [] as Row[] };
  return {
    page: q.page, pageSize: DOC_PAGE_SIZE, total: page.count,
    counters: Object.fromEntries(DOSSIER_STATUSES.map((s, i) => [s, statusCounts[i]!.count])) as Record<string, number>,
    items: page.data.map(r => ({
      id: r.id, title: r.title, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at, businessId: r.business_id,
      businessName: r.businesses?.name ?? '', country: r.businesses?.country ?? '', legalForm: r.businesses?.legal_form ?? '',
      counts: linkCounts(links.filter(l => l.record_id === r.id).map(l => ({ documentId: l.document_id, role: l.role }))),
    })),
  };
}

/** Lot C0: who requested the production of each document (generation job, or the person who applied corrections). */
export async function producersOf(db: Db, documentIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!documentIds.length) return out;
  const [{ data: jobs }, { data: fixes }] = await Promise.all([
    rows(db.from('document_generation_jobs').select('requested_by, document_ids').overlaps('document_ids', documentIds).limit(200)),
    rows(db.from('document_corrections').select('applied_by, new_document_ids').overlaps('new_document_ids', documentIds).limit(200)),
  ]);
  for (const j of jobs) if (j.requested_by) for (const id of j.document_ids ?? []) if (documentIds.includes(id) && !out.has(id)) out.set(id, String(j.requested_by));
  for (const c of fixes) if (c.applied_by) for (const id of c.new_document_ids ?? []) if (documentIds.includes(id) && !out.has(id)) out.set(id, String(c.applied_by));
  return out;
}

/** One dossier with its business, every link and every document of the business (for pieces still to attach). */
export async function dossierDocumentDetail(db: Db, scope: AdminScope, recordId: string) {
  const { data: record } = await one(db.from('records').select('*').eq('id', recordId).eq('kind', 'formalizations').maybeSingle());
  if (!record) return null;
  const { data: business } = await one(db.from('businesses').select('*').eq('id', record.business_id).maybeSingle());
  if (!business || (!scope.global && !scope.countries.includes(business.country))) throw new ScopeError('Ce dossier relève d’un autre pays.');
  const [{ data: links }, { data: docs }, { data: jobs }, { data: reviews }] = await Promise.all([
    rows(db.from('record_documents').select('document_id, role, link_source, field, created_at').eq('record_id', recordId)),
    rows(db.from('documents').select('*').eq('business_id', business.id)),
    rows(db.from('document_generation_jobs').select('*').eq('record_id', recordId).order('created_at', { ascending: false }).limit(20)),
    rows(db.from('document_reviews').select('document_id, document_version, document_checksum, reviewer_id, decision, reviewer_name, comment, created_at').eq('record_id', recordId).order('created_at', { ascending: false }).limit(200)),
  ]);
  const generated = links.filter((l: Row) => l.role === 'GENERATED').map((l: Row) => String(l.document_id));
  const producers = await producersOf(db, generated);
  return { record, business, producerKnown: generated.filter((id: string) => producers.has(id)), links: links.map(toLink), documents: docs.map(toDoc), jobs: jobs.map(toJob), reviews: reviews.map((r: Row) => ({ documentId: r.document_id, version: r.document_version, checksum: r.document_checksum, reviewerId: r.reviewer_id, decision: r.decision, reviewerName: r.reviewer_name, comment: r.comment, createdAt: r.created_at })) };
}

/** Formalisation documents of the scope that no recorded link attaches to a dossier. */
export async function listUnlinkedDocuments(db: Db, scope: AdminScope, pageNumber: number) {
  let query = db.from('documents').select('id, business_id, name, category, mime_type, size, checksum, version, created_at, businesses!inner(name, country), record_documents(id)', { count: 'exact' })
    .eq('category', 'Formalisation').is('record_documents', null);
  query = scoped(query, scope, 'businesses.country');
  const [from, to] = pageRange(pageNumber);
  const page = await rows(query.order('created_at', { ascending: false }).range(from, to));
  const bids = [...new Set(page.data.map(d => d.business_id as string))];
  const { data: dossiers } = bids.length ? await rows(db.from('records').select('id, business_id, title, status').eq('kind', 'formalizations').in('business_id', bids).order('updated_at', { ascending: false }).limit(500)) : { data: [] as Row[] };
  return { page: pageNumber, pageSize: DOC_PAGE_SIZE, total: page.count, items: page.data.map(d => ({ ...toDoc(d), businessName: d.businesses?.name ?? '', country: d.businesses?.country ?? '', candidates: dossiers.filter(r => r.business_id === d.business_id).map(r => ({ id: r.id, title: r.title, status: r.status })) })) };
}

const toJob = (j: Row): GenerationJob => ({ id: j.id, trigger: j.trigger, state: j.state, attempts: j.attempts, documentIds: j.document_ids ?? [], errorCode: j.error_code ?? null, createdAt: j.created_at, finishedAt: j.finished_at ?? null, requestedBy: j.requested_by ?? null, updatedAt: j.updated_at ?? j.created_at });
const nowIso = () => new Date().toISOString();

/**
 * Starts (or resumes) an idempotent production job. Same key = same dossier, revision, inputs and generator version:
 * a finished job is reused (no duplicate files), a running one blocks, a failed one is retried with attempts + 1.
 */
export async function startGenerationJob(db: Db, o: { businessId: string; recordId: string; revision: number; trigger: GenerationTrigger; inputHash: string; requestedBy: string }) {
  const key = `${o.trigger}:${o.recordId}:${o.revision}:${o.inputHash}:${GENERATOR_VERSION}`;
  const { data: existing } = await one(db.from('document_generation_jobs').select('*').eq('idempotency_key', key).maybeSingle());
  const decision = jobDecision(existing ? { state: existing.state, updatedAt: existing.updated_at } : null);
  if (decision === 'REUSE') return { kind: 'REUSE' as const, job: toJob(existing) };
  if (decision === 'BUSY') return { kind: 'BUSY' as const, job: toJob(existing) };
  if (decision === 'WAIT') return { kind: 'WAIT' as const, job: toJob(existing) };
  if (existing) {
    const { data: job } = await one(db.from('document_generation_jobs').update({ state: 'PROCESSING', attempts: Number(existing.attempts) + 1, error_code: null, error_message: null, started_at: nowIso(), updated_at: nowIso() }).eq('id', existing.id).eq('state', existing.state).eq('updated_at', existing.updated_at).select('*').maybeSingle());
    if (!job) return { kind: 'BUSY' as const, job: toJob(existing) };
    return { kind: 'RUN' as const, job: toJob(job) };
  }
  // Same dossier, same inputs, same generator under another trigger or revision (preparation still running when the dossier is sent):
  // one set of files only — reuse the finished one, or wait for the running one.
  const { data: twins } = await db.from('document_generation_jobs').select('*').eq('record_id', o.recordId).eq('input_hash', o.inputHash).eq('generator_version', GENERATOR_VERSION).order('created_at', { ascending: false }).limit(20);
  for (const want of ['REUSE', 'BUSY'] as const) {
    const twin = ((twins ?? []) as Row[]).find(t => jobDecision({ state: t.state, updatedAt: t.updated_at }) === want);
    if (twin) return { kind: want, job: toJob(twin) };
  }
  const { data: job } = await one(db.from('document_generation_jobs').insert({ business_id: o.businessId, record_id: o.recordId, trigger: o.trigger, idempotency_key: key, input_hash: o.inputHash, generator_version: GENERATOR_VERSION, record_revision: o.revision, state: 'PROCESSING', attempts: 1, requested_by: o.requestedBy, started_at: nowIso() }).select('*').single());
  return { kind: 'RUN' as const, job: toJob(job) };
}
export async function jobGenerated(db: Db, jobId: string, documentIds: string[]) {
  await rows(db.from('document_generation_jobs').update({ state: 'GENERATED', document_ids: documentIds, updated_at: nowIso() }).eq('id', jobId));
}
/** Internal error code only: no personal data or provider detail in the job row. */
export async function jobFailed(db: Db, jobId: string, error: unknown) {
  const raw = error instanceof Error ? error.message : String(error);
  const code = (error as { code?: string })?.code ?? (/timeout/i.test(raw) ? 'TIMEOUT' : /storage|upload/i.test(raw) ? 'STORAGE' : 'GENERATION_ERROR');
  const { error: markErr } = await db.from('document_generation_jobs').update({ state: 'FAILED', error_code: String(code).slice(0, 60), error_message: raw.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[e-mail]').slice(0, 300), finished_at: nowIso(), updated_at: nowIso() }).eq('id', jobId);
  // The job then stays « en cours » until it is considered stale and retried; the miss is never silent.
  if (markErr) console.error('generation job failed-mark', markErr.code);
}
/** VERIFIED: every produced file is registered in this business vault with its SHA-256. COMPLETED: links and audit written. */
export async function jobVerifyAndComplete(db: Db, jobId: string, businessId: string, documentIds: string[]) {
  const { data: docs } = documentIds.length ? await rows(db.from('documents').select('id, checksum').eq('business_id', businessId).in('id', documentIds)) : { data: [] as Row[] };
  const ok = new Set(docs.map(d => String(d.id))).size === new Set(documentIds).size && docs.every(d => /^[0-9a-f]{64}$/.test(String(d.checksum)));
  if (!ok) { await jobFailed(db, jobId, Object.assign(new Error('Fichier produit introuvable ou sans empreinte.'), { code: 'VERIFICATION_FAILED' })); return false; }
  await rows(db.from('document_generation_jobs').update({ state: 'VERIFIED', updated_at: nowIso() }).eq('id', jobId));
  await rows(db.from('document_generation_jobs').update({ state: 'COMPLETED', finished_at: nowIso(), updated_at: nowIso() }).eq('id', jobId));
  return true;
}

/** Explicit staff attachment of an unassigned document (same business, journaled by the caller). */
export async function linkDocumentManually(db: Db, scope: AdminScope, o: { documentId: string; recordId: string; note: string; actorId: string }) {
  const { data: doc } = await one(db.from('documents').select('id, business_id, category').eq('id', o.documentId).maybeSingle());
  const { data: record } = await one(db.from('records').select('id, business_id, kind').eq('id', o.recordId).maybeSingle());
  if (!doc || !record || record.kind !== 'formalizations') return { error: 'NOT_FOUND' as const };
  const { data: business } = await one(db.from('businesses').select('country').eq('id', doc.business_id).maybeSingle());
  if (!business || (!scope.global && !scope.countries.includes(business.country))) throw new ScopeError('Ce document relève d’un autre pays.');
  if (record.business_id !== doc.business_id) return { error: 'OTHER_BUSINESS' as const };
  const { data: already } = await rows(db.from('record_documents').select('id').eq('document_id', o.documentId).limit(1));
  if (already.length) return { error: 'ALREADY_LINKED' as const };
  await rows(db.from('record_documents').insert({ business_id: doc.business_id, record_id: record.id, document_id: doc.id, role: doc.category === 'Formalisation' ? 'GENERATED' : 'CLIENT_PIECE', link_source: 'MANUAL', field: '', linked_by: o.actorId, note: o.note }));
  return { error: null, businessId: doc.business_id as string };
}

/** Named internal review of a linked Sankofa draft; four-eyes rule against the person who requested its production. */
export async function reviewDocument(db: Db, scope: AdminScope, o: { recordId: string; documentId: string; decision: unknown; comment: unknown; reviewerId: string; reviewerName: string }) {
  const detail = await dossierDocumentDetail(db, scope, o.recordId);
  if (!detail) return { error: 'Dossier introuvable.' };
  const link = detail.links.find(l => l.documentId === o.documentId && l.role === 'GENERATED');
  const doc = detail.documents.find(d => d.id === o.documentId);
  if (!link || !doc) return { error: 'Seuls les projets produits par Sankofa et rattachés à ce dossier se relisent ici.' };
  let producedBy = detail.jobs.find(j => j.documentIds.includes(o.documentId))?.requestedBy ?? null;
  // IA-2 : une version corrigée est « produite » par la personne qui a appliqué les corrections.
  if (!producedBy) { const { data: c } = await rows(db.from('document_corrections').select('applied_by').contains('new_document_ids', [o.documentId]).limit(1)); producedBy = c[0]?.applied_by ?? null; }
  const { data: past } = await rows(db.from('document_reviews').select('decision, document_version, document_checksum, reviewer_id, created_at').eq('document_id', doc.id).limit(200));
  const marks = past.map((r: Row) => ({ decision: r.decision, version: r.document_version, checksum: r.document_checksum, reviewer: String(r.reviewer_id), createdAt: r.created_at }));
  const err = reviewError(o.decision, o.comment, o.reviewerId, producedBy, approvalStatus(marks, doc.version, doc.checksum, Boolean(producedBy)).approvers);
  if (err) return { error: err };
  await rows(db.from('document_reviews').insert({ business_id: detail.business.id, record_id: o.recordId, document_id: doc.id, document_version: doc.version, document_checksum: doc.checksum, reviewer_id: o.reviewerId, reviewer_name: o.reviewerName, decision: o.decision, comment: String(o.comment).trim().slice(0, 2000) }));
  return { error: null, businessId: detail.business.id as string };
}

/** Lot C0: staff note that a linked Sankofa draft may be signed before its internal review (reason required). */
export async function grantSignatureException(db: Db, scope: AdminScope, o: { recordId: string; documentId: string; reason: unknown; actorId: string; actorName: string }) {
  const { exceptionReasonError } = await import('./signatureGate');
  const reasonErr = exceptionReasonError(o.reason);
  if (reasonErr) return { error: reasonErr };
  const detail = await dossierDocumentDetail(db, scope, o.recordId);
  if (!detail) return { error: 'Dossier introuvable.' };
  const link = detail.links.find(l => l.documentId === o.documentId && l.role === 'GENERATED');
  const doc = detail.documents.find(d => d.id === o.documentId);
  if (!link || !doc) return { error: 'Seuls les projets produits par Sankofa et rattachés à ce dossier sont concernés.' };
  const producer = (await producersOf(db, [doc.id])).get(doc.id);
  if (producer && producer === o.actorId) return { error: 'Tu as demandé cette production : une autre personne habilitée doit décider de cette exception.' };
  await rows(db.from('signature_review_exceptions').insert({ business_id: detail.business.id, document_id: doc.id, document_version: doc.version, document_checksum: doc.checksum, reason: String(o.reason).trim(), granted_by: o.actorId, granted_by_name: o.actorName.slice(0, 160) }));
  return { error: null, businessId: detail.business.id as string };
}

/** Documents 360: every stored file of the scope, paginated, with its dossier links. */
export async function listAllDocuments(db: Db, scope: AdminScope, q: Docs360Query) {
  if (q.country && !scope.global && !scope.countries.includes(q.country)) throw new ScopeError('Ce pays ne fait pas partie de ton périmètre.');
  const embed = q.linked === 'yes' ? 'record_documents!inner(record_id, role)' : 'record_documents(record_id, role)';
  const filtered = (select: string, opts?: { count: 'exact'; head?: boolean }) => {
    let query = scoped(db.from('documents').select(select, opts), scope, 'businesses.country');
    if (q.country) query = query.eq('businesses.country', q.country);
    return query;
  };
  let list = filtered(`id, business_id, name, category, mime_type, size, checksum, version, created_at, businesses!inner(name, country), ${embed}`, { count: 'exact' });
  if (q.linked === 'no') list = list.is('record_documents', null);
  if (q.category) list = list.eq('category', q.category);
  if (q.format) list = list.in('mime_type', FORMAT_MIME[q.format]);
  const term = ilikeTerm(q.search);
  if (term) list = list.ilike('name', `%${term}%`);
  const [from, to] = pageRange(q.page);
  const [page, total, formalisation, unlinked] = await Promise.all([
    rows(list.order('created_at', { ascending: false }).range(from, to)),
    rows(filtered('id, businesses!inner(country)', { count: 'exact', head: true })),
    rows(filtered('id, businesses!inner(country)', { count: 'exact', head: true }).eq('category', 'Formalisation')),
    rows(filtered('id, businesses!inner(country), record_documents(id)', { count: 'exact', head: true }).is('record_documents', null)),
  ]);
  const recordIds = [...new Set(page.data.flatMap(d => (d.record_documents ?? []).map((l: Row) => l.record_id as string)))];
  const { data: recs } = recordIds.length ? await rows(db.from('records').select('id, title, status').in('id', recordIds)) : { data: [] as Row[] };
  return {
    page: q.page, pageSize: DOC_PAGE_SIZE, total: page.count,
    kpis: { total: total.count, formalisation: formalisation.count, linked: total.count - unlinked.count, unlinked: unlinked.count },
    items: page.data.map(d => ({ ...toDoc(d), businessName: d.businesses?.name ?? '', country: d.businesses?.country ?? '', dossiers: [...new Set((d.record_documents ?? []).map((l: Row) => l.record_id as string))].map(id => { const r = recs.find(x => x.id === id); return { id, title: r?.title ?? '', status: r?.status ?? '' }; }) })),
  };
}

/** Failed or stalled production jobs of the scope (cockpit counter). */
export async function failedJobCount(db: Db, scope: AdminScope) {
  let query = db.from('document_generation_jobs').select('id, businesses!inner(country)', { count: 'exact', head: true }).eq('state', 'FAILED');
  query = scoped(query, scope, 'businesses.country');
  return (await rows(query)).count;
}

/** Suivi technique (V6.0 P2) : productions de la fenêtre, état technique, durées, page filtrée. Lecture seule. */
export async function productionMonitor(db: Db, scope: AdminScope, q: { page: number; filter: 'attention' | 'all'; country: string | null }, now = Date.now()) {
  const { JOB_MONITOR_DAYS, jobDurationMs, jobHealth, needsAttention, productionStats } = await import('./dossierDocuments');
  if (q.country && !scope.global && !scope.countries.includes(q.country)) throw new ScopeError('Ce pays ne fait pas partie de ton périmètre.');
  const build = () => {
  let query = db.from('document_generation_jobs').select('id, record_id, trigger, state, attempts, error_code, document_ids, requested_by, created_at, started_at, finished_at, updated_at, businesses!inner(name, country), records(title, status)')
    .gte('created_at', new Date(now - JOB_MONITOR_DAYS * 86_400_000).toISOString());
  query = scoped(query, scope, 'businesses.country');
  if (q.country) query = query.eq('businesses.country', q.country);
  return query;
  };
  // Paged by 1000 (data API ceiling) so jobs beyond the first 1000 are still monitored.
  const data: Row[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const page = (await rows(build().order('created_at', { ascending: false }).order('id').range(from, from + 999))).data;
    data.push(...page);
    if (page.length < 1000) break;
  }
  const jobs = data.map(j => ({ id: j.id as string, recordId: j.record_id as string, state: j.state, startedAt: j.started_at ?? null, finishedAt: j.finished_at ?? null, updatedAt: j.updated_at, createdAt: j.created_at, raw: j }));
  const items = jobs.map(j => ({ j, health: jobHealth(j, jobs, now) })).filter(x => q.filter === 'all' || needsAttention(x.health));
  const [from, to] = pageRange(q.page);
  return {
    page: q.page, pageSize: DOC_PAGE_SIZE, total: items.length, windowDays: JOB_MONITOR_DAYS, truncated: data.length >= 50000,
    kpis: productionStats(jobs, now),
    items: items.slice(from, to + 1).map(({ j, health }) => ({
      id: j.id, recordId: j.recordId, health, state: j.state, trigger: j.raw.trigger, attempts: j.raw.attempts, errorCode: j.raw.error_code ?? null,
      files: (j.raw.document_ids ?? []).length, durationMs: jobDurationMs(j), createdAt: j.createdAt, updatedAt: j.updatedAt,
      title: j.raw.records?.title ?? '', recordStatus: j.raw.records?.status ?? '', businessName: j.raw.businesses?.name ?? '', country: j.raw.businesses?.country ?? '',
    })),
  };
}
