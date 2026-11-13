// Server-only: reads and writes of the dossier ↔ document links for the back-office (V6.0 lot P1).
// Callers (engine admin section) have already checked the admin role; every function here applies the country scope.
import type { SupabaseClient } from '@supabase/supabase-js';
import { DOC_PAGE_SIZE, DOSSIER_STATUSES, ilikeTerm, isGenerationAction, linkCounts, pageRange, referenceRange, type DocQuery, type DossierLink } from './dossierDocuments';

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

/** One dossier with its business, every link and every document of the business (for pieces still to attach). */
export async function dossierDocumentDetail(db: Db, scope: AdminScope, recordId: string) {
  const { data: record } = await rows<Row | null>(db.from('records').select('*').eq('id', recordId).eq('kind', 'formalizations').maybeSingle());
  if (!record) return null;
  const { data: business } = await rows<Row | null>(db.from('businesses').select('*').eq('id', record.business_id).maybeSingle());
  if (!business || (!scope.global && !scope.countries.includes(business.country))) throw new ScopeError('Ce dossier relève d’un autre pays.');
  const [{ data: links }, { data: docs }] = await Promise.all([
    rows(db.from('record_documents').select('document_id, role, link_source, field, created_at').eq('record_id', recordId)),
    rows(db.from('documents').select('*').eq('business_id', business.id)),
  ]);
  return { record, business, links: links.map(toLink), documents: docs.map(toDoc) };
}

/** Formalisation documents of the scope that no recorded link attaches to a dossier. */
export async function listUnlinkedDocuments(db: Db, scope: AdminScope, pageNumber: number) {
  let query = db.from('documents').select('id, business_id, name, category, mime_type, size, checksum, version, created_at, businesses!inner(name, country), record_documents(id)', { count: 'exact' })
    .eq('category', 'Formalisation').is('record_documents', null);
  query = scoped(query, scope, 'businesses.country');
  const [from, to] = pageRange(pageNumber);
  const page = await rows(query.order('created_at', { ascending: false }).range(from, to));
  return { page: pageNumber, pageSize: DOC_PAGE_SIZE, total: page.count, items: page.data.map(d => ({ ...toDoc(d), businessName: d.businesses?.name ?? '', country: d.businesses?.country ?? '' })) };
}
