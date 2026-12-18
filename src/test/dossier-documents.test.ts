import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine } from '../one/engine.server';
import { JOB_RETRY_MS, JOB_STALE_MS, jobDecision, pairFormats, parseDocs360Query, reviewError, zipManifest } from '../one/dossierDocuments';
import { reconcilePendingPayments } from '../one/joonapay.server';

const gen = vi.hoisted(() => ({ calls: 0, fail: false }));
vi.mock('../one/documents.server', () => ({
  generateMandate: vi.fn(async () => `man-${gen.calls}`),
  generateFormalizationDossier: vi.fn(async () => { gen.calls++; if (gen.fail) throw new Error('storage upload failed'); return `pdf-${gen.calls}`; }),
  generateCepiciPack: vi.fn(async () => [`pack-${gen.calls}`]), generateKoraContract: vi.fn(async () => 'kora'),
}));
vi.mock('../one/cepiciForms.server', () => ({ generateCepiciOfficialForms: vi.fn(async () => [`pack-${gen.calls}`]) }));
vi.mock('../one/oscFormalization.server', () => ({ generateOscFormalization: vi.fn(async () => []) }));
vi.mock('../one/libraryPack.server', () => ({ generateLibraryPack: vi.fn(async () => [`lib-${gen.calls}`]) }));
import { DOC_PAGE_SIZE, groupDossierDocuments, ilikeTerm, linkCounts, parseDocQuery, referenceRange, type DossierLink } from '../one/dossierDocuments';
import { linkGeneratedDocuments } from '../one/dossierDocuments.server';
import type { DocumentItem } from '../one/types';

const doc = (id: string, name: string, createdAt: string, category = 'Formalisation'): DocumentItem => ({ id, businessId: 'b', name, category, mimeType: 'application/pdf', size: 1, checksum: 'x', version: 1, createdAt });
const link = (documentId: string, role: DossierLink['role'], field = '', source: DossierLink['source'] = field ? 'RECORD_FIELD' : 'GENERATION'): DossierLink => ({ documentId, role, source, field, createdAt: '2026-11-01' });

describe('dossier document rules', () => {
  it('bounds untrusted list filters', () => {
    expect(parseDocQuery({ page: -4, status: 'HACKED', country: 'ci', search: 'x'.repeat(200) })).toEqual({ page: 1, status: null, country: null, search: 'x'.repeat(80) });
    expect(parseDocQuery({ page: '3', status: 'DRAFT', country: 'SN' })).toEqual({ page: 3, status: 'DRAFT', country: 'SN', search: '' });
    expect(parseDocQuery(null).page).toBe(1);
  });
  it('removes wildcards and filter separators from the search text', () => {
    expect(ilikeTerm('a%b_c,d(e)f*"g\'')).toBe('a b c d e f g');
  });
  it('turns a SNK reference into the id range of that dossier', () => {
    expect(referenceRange('SNK-AB12CD')).toEqual(['ab12cd00-0000-0000-0000-000000000000', 'ab12cdff-ffff-ffff-ffff-ffffffffffff']);
    expect(referenceRange('ab12cd')?.[0]).toBe('ab12cd00-0000-0000-0000-000000000000');
    expect(referenceRange('chanan')).toBeNull();
  });
  it('keeps an older generation of the same document as a previous version, never drops it', () => {
    const docs = [doc('old', 'Dossier — X.pdf', '2026-11-01'), doc('new', 'Dossier — X.pdf', '2026-11-05'), doc('st', 'Statuts — X.pdf', '2026-11-05')];
    const g = groupDossierDocuments([link('old', 'GENERATED'), link('new', 'GENERATED'), link('st', 'GENERATED')], docs, {});
    expect(g.generated.map(x => x.doc.id)).toEqual(['new', 'st']);
    expect(g.previous.map(x => x.doc.id)).toEqual(['old']);
  });
  it('a replaced client piece moves to previous versions; a piece used as deposit proof shows in both groups', () => {
    const docs = [doc('id1', 'CNI ancienne.jpg', '2026-11-01', 'Entreprise'), doc('id2', 'CNI.jpg', '2026-11-02', 'Entreprise')];
    const g = groupDossierDocuments([link('id1', 'CLIENT_PIECE', 'identityDocumentId'), link('id2', 'CLIENT_PIECE', 'identityDocumentId'), link('id2', 'DEPOSIT_PROOF', 'depositDocumentId')], docs, { identityDocumentId: 'id2', depositDocumentId: 'id2' });
    expect(g.clientPieces.map(x => x.doc.id)).toEqual(['id2']);
    expect(g.proofs.map(x => x.doc.id)).toEqual(['id2']);
    expect(g.previous.map(x => x.doc.id)).toEqual(['id1']);
  });
  it('ignores a link whose document is not in the business documents', () => {
    expect(groupDossierDocuments([link('ghost', 'GENERATED')], [], {}).generated).toEqual([]);
  });
  it('counts distinct documents per role', () => {
    expect(linkCounts([{ documentId: 'a', role: 'GENERATED' }, { documentId: 'a', role: 'GENERATED' }, { documentId: 'b', role: 'CLIENT_PIECE' }, { documentId: 'c', role: 'OFFICIAL_PROOF' }])).toEqual({ generated: 1, pieces: 1, proofs: 1 });
  });
  it('keeps the latest post-creation source current without rewriting the registration record', () => {
    const links: DossierLink[] = [
      { documentId: 'old', role: 'CLIENT_PIECE', source: 'MANUAL', field: 'postCreation:DGI:event-1', createdAt: '2026-11-20' },
      { documentId: 'new', role: 'CLIENT_PIECE', source: 'MANUAL', field: 'postCreation:DGI:event-2', createdAt: '2026-11-24' },
    ];
    const grouped = groupDossierDocuments(links, [doc('old', 'Fiscal source 1', '2026-11-20', 'Entreprise'), doc('new', 'Fiscal source 2', '2026-11-24', 'Entreprise')], {});
    expect(grouped.clientPieces.map(item => item.doc.id)).toEqual(['new']);
    expect(grouped.previous.map(item => item.doc.id)).toEqual(['old']);
  });
});

// ---- engine endpoints over an in-memory database -------------------------------------------------------
let tables: Record<string, any[]>;
const uuid = (n: number) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
function database(admin: boolean) {
  return {
    rpc: async () => ({ data: admin, error: null }),
    storage: { from: () => ({ download: async () => ({ data: null, error: { message: 'none' } }) }) },
    from(table: string) {
      const filters: ((row: any) => boolean)[] = [];
      let embedBusiness = false, countMode = false, head = false, range: [number, number] | null = null, inserted: any[] | undefined, patch: any;
      const val = (row: any, key: string) => key.startsWith('businesses.') ? tables['businesses']!.find(b => b.id === row.business_id)?.[key.slice(11)] : row[key];
      const query: any = {
        select: (cols = '*', opts?: { count?: string; head?: boolean }) => { embedBusiness = cols.includes('businesses'); countMode = Boolean(opts?.count); head = Boolean(opts?.head); return query; },
        order: () => query, limit: () => query,
        range: (a: number, b: number) => { range = [a, b]; return query; },
        eq: (k: string, v: unknown) => { filters.push(r => val(r, k) === v); return query; },
        in: (k: string, vs: unknown[]) => { filters.push(r => vs.includes(val(r, k))); return query; },
        overlaps: (k: string, vs: unknown[]) => { filters.push(r => ((r[k] as unknown[] | undefined) ?? []).some(x => vs.includes(x))); return query; },
        contains: (k: string, vs: unknown[]) => { filters.push(r => vs.every(x => ((r[k] as unknown[] | undefined) ?? []).includes(x))); return query; },
        is: (k: string, v: null) => { if (k === 'record_documents' && v === null) filters.push(r => !tables['record_documents']!.some(l => l.document_id === r.id)); return query; },
        insert: (rows: any) => { inserted = Array.isArray(rows) ? rows : [rows]; return query; },
        upsert: (rows: any) => { inserted = (Array.isArray(rows) ? rows : [rows]).filter((x: any) => !tables[table]!.some(y => y.record_id === x.record_id && y.document_id === x.document_id && y.field === x.field)); return query; },
        update: (v: any) => { patch = v; return query; },
        gte: (k: string, v: any) => { filters.push(r => r[k] >= v); return query; },
        lte: (k: string, v: any) => { filters.push(r => r[k] <= v); return query; },
        maybeSingle: async () => ({ data: (run().data ?? [])[0] ?? null, error: null }),
        single: async () => ({ data: (run().data ?? [])[0], error: null }),
        then: (resolve: (v: unknown) => void) => Promise.resolve(run()).then(resolve),
      };
      function run() {
        tables[table] ??= [];
        if (inserted) { inserted = inserted.map((r: any) => ({ id: r.id ?? `${table}-${tables[table]!.length + 1}`, created_at: '2026-11-13T10:00:00Z', updated_at: '2026-11-13T10:00:00Z', ...r })); tables[table]!.push(...inserted); const data = inserted; inserted = undefined; return { data, error: null, count: data.length }; }
        if (patch) { const hit = tables[table]!.filter(r => filters.every(f => f(r))); hit.forEach(r => Object.assign(r, patch)); patch = undefined; return { data: hit, error: null, count: hit.length }; }
        let data = tables[table]!.filter(r => filters.every(f => f(r))).map(r => embedBusiness ? { ...r, businesses: tables['businesses']!.find(b => b.id === r.business_id) } : r);
        const count = data.length;
        if (range) data = data.slice(range[0], range[1] + 1);
        return { data: head ? null : data, error: null, count: countMode ? count : null };
      }
      return query;
    },
  };
}
const staff = (scope: string, id = 'staff') => { tables['admin_scopes'] = [...(tables['admin_scopes'] ?? []).filter(r => r.user_id !== id), { user_id: id, scope }]; return createEngine(database(true) as never, { id, name: `Staff ${id}`, email: 's@example.com' }); };
beforeEach(() => {
  tables = {
    businesses: [{ id: 'ci', name: 'TEST CI', country: 'CI', legal_form: 'SARL', city: 'Abidjan', activity: 'Conseil' }, { id: 'sn', name: 'TEST SN', country: 'SN', legal_form: 'SARL' }],
    records: [
      ...Array.from({ length: 25 }, (_, i) => ({ id: uuid(i + 1), business_id: 'ci', kind: 'formalizations', title: `CI ${i}`, status: i < 3 ? 'DRAFT' : i < 20 ? 'IN_REVIEW' : 'APPROVED', data: {}, created_at: '2026-11-01', updated_at: '2026-11-01' })),
      { id: uuid(99), business_id: 'sn', kind: 'formalizations', title: 'SN', status: 'IN_REVIEW', data: {}, created_at: '2026-11-01', updated_at: '2026-11-01' },
    ],
    documents: [
      { id: 'd-linked', business_id: 'ci', name: 'Dossier — CI 0.pdf', category: 'Formalisation', mime_type: 'application/pdf', created_at: '2026-11-01' },
      { id: 'd-free', business_id: 'ci', name: 'Statuts — ancien.docx', category: 'Formalisation', mime_type: 'application/pdf', created_at: '2026-11-01' },
      { id: 'd-sn', business_id: 'sn', name: 'Dossier — SN.pdf', category: 'Formalisation', mime_type: 'application/pdf', created_at: '2026-11-01' },
    ],
    record_documents: [{ business_id: 'ci', record_id: uuid(1), document_id: 'd-linked', role: 'GENERATED', link_source: 'GENERATION', field: '', created_at: '2026-11-01' }],
    audit: [], memberships: [], document_generation_jobs: [], document_reviews: [],
  };
  gen.calls = 0; gen.fail = false;
});

describe('back-office formalization documents endpoints', () => {
  it('refuses non-admin accounts', async () => {
    const client = createEngine(database(false) as never, { id: 'u', name: 'U', email: 'u@example.com' });
    await expect(client.handle('GET', '/v2/admin/formalization-documents', {})).rejects.toMatchObject({ status: 403 });
  });
  it('lists every state of the admin’s own country only, 20 per page, with counters', async () => {
    const ci = staff('CI');
    const p1 = await ci.handle('GET', '/v2/admin/formalization-documents', { page: 1 }) as any;
    expect(p1.total).toBe(25);
    expect(p1.items).toHaveLength(DOC_PAGE_SIZE);
    expect(p1.items.every((r: any) => r.country === 'CI')).toBe(true);
    expect(p1.counters).toMatchObject({ DRAFT: 3, IN_REVIEW: 17, APPROVED: 5 });
    expect(p1.items.find((r: any) => r.id === uuid(1)).counts.generated).toBe(1);
    const p2 = await ci.handle('GET', '/v2/admin/formalization-documents', { page: 2 }) as any;
    expect(p2.items).toHaveLength(5);
    const drafts = await ci.handle('GET', '/v2/admin/formalization-documents', { status: 'DRAFT' }) as any;
    expect(drafts.total).toBe(3);
  });
  it('refuses another country’s dossier and country filter to a single-country admin', async () => {
    const ci = staff('CI');
    await expect(ci.handle('GET', `/v2/admin/formalization-documents/${uuid(99)}`, {})).rejects.toMatchObject({ status: 403 });
    await expect(ci.handle('GET', '/v2/admin/formalization-documents', { country: 'SN' })).rejects.toMatchObject({ status: 403 });
  });
  it('a global admin sees both countries', async () => {
    const all = await staff('ALL').handle('GET', '/v2/admin/formalization-documents', {}) as any;
    expect(all.total).toBe(26);
  });
  it('returns the dossier with its recorded links', async () => {
    const d = await staff('CI').handle('GET', `/v2/admin/formalization-documents/${uuid(1)}`, {}) as any;
    expect(d.item.id).toBe(uuid(1));
    expect(d.links).toEqual([expect.objectContaining({ documentId: 'd-linked', role: 'GENERATED', source: 'GENERATION' })]);
  });
  it('lists unassigned Formalisation documents of the scope only', async () => {
    const u = await staff('CI').handle('GET', '/v2/admin/formalization-documents/unlinked', {}) as any;
    expect(u.items.map((x: any) => x.id)).toEqual(['d-free']);
    const all = await staff('ALL').handle('GET', '/v2/admin/formalization-documents/unlinked', {}) as any;
    expect(all.items.map((x: any) => x.id).sort()).toEqual(['d-free', 'd-sn']);
  });
  it('links generated documents once, ignoring consent markers and duplicates', async () => {
    const db = database(true) as never;
    const items = [{ id: 'd-free', action: 'CEPICI_DRAFT_GENERATED' }, { id: uuid(2), action: 'ENTREPRENANT_TRANSMISSION_CONSENT_GIVEN' }];
    expect(await linkGeneratedDocuments(db, 'ci', uuid(2), items)).toBe(1);
    await linkGeneratedDocuments(db, 'ci', uuid(2), items);
    expect(tables['record_documents']!.filter(l => l.record_id === uuid(2))).toEqual([expect.objectContaining({ document_id: 'd-free', role: 'GENERATED', link_source: 'GENERATION', generation_action: 'CEPICI_DRAFT_GENERATED' })]);
  });
});

describe('production, review and export rules', () => {
  const t0 = Date.parse('2026-11-13T10:00:00Z');
  it('decides from an existing job: reuse finished, wait after a recent failure, block a live run, retry a stale one', () => {
    expect(jobDecision(null)).toBe('RUN');
    expect(jobDecision({ state: 'COMPLETED', updatedAt: '2026-11-13T10:00:00Z' }, t0)).toBe('REUSE');
    expect(jobDecision({ state: 'FAILED', updatedAt: '2026-11-13T10:00:00Z' }, t0 + 1000)).toBe('WAIT');
    expect(jobDecision({ state: 'FAILED', updatedAt: '2026-11-13T10:00:00Z' }, t0 + JOB_RETRY_MS + 1)).toBe('RUN');
    expect(jobDecision({ state: 'PROCESSING', updatedAt: '2026-11-13T10:00:00Z' }, t0 + 1000)).toBe('BUSY');
    expect(jobDecision({ state: 'PROCESSING', updatedAt: '2026-11-13T10:00:00Z' }, t0 + JOB_STALE_MS + 1)).toBe('RUN');
  });
  it('four-eyes: the person who requested a production cannot approve it, but can ask for corrections', () => {
    expect(reviewError('APPROVED_INTERNAL', 'ok relu', 'u1', 'u1')).toMatch(/autre personne/);
    expect(reviewError('CHANGES_REQUESTED', 'capital à corriger', 'u1', 'u1')).toBeNull();
    expect(reviewError('APPROVED_INTERNAL', 'relu et conforme au modèle', 'u2', 'u1')).toBeNull();
    expect(reviewError('APPROVED_INTERNAL', '', 'u2', 'u1')).toMatch(/motif/);
    expect(reviewError('CERTIFIED', 'x x x', 'u2', null)).toMatch(/inconnue/);
  });
  it('groups the PDF and Word twins of one act and version, PDF first', () => {
    const items = [doc('w', 'Statuts — X.docx', '2026-11-01'), doc('p', 'Statuts — X.pdf', '2026-11-01'), doc('o', 'Dossier — X.pdf', '2026-11-01')].map(d => ({ doc: d.id === 'w' ? { ...d, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' } : d }));
    const g = pairFormats(items);
    expect(g.map(x => x.label)).toEqual(['Statuts — X', 'Dossier — X']);
    expect(g[0]!.items.map(i => i.doc.id)).toEqual(['p', 'w']);
  });
  it('writes a CSV manifest with fingerprints and neutralised formulas', () => {
    const csv = zipManifest([{ folder: 'A', path: 'A/=cmd.pdf', doc: { ...doc('x', '=cmd.pdf', '2026-11-01'), checksum: 'ab'.repeat(32) } }], 'SNK-1');
    expect(csv.split('\n')[0]).toContain('sha256');
    expect(csv).toContain("'=cmd.pdf");
    expect(csv).toContain('ab'.repeat(32));
  });
  it('bounds the Documents 360 filters', () => {
    expect(parseDocs360Query({ category: 'Formalisation', linked: 'no', format: 'word', page: 2 })).toMatchObject({ category: 'Formalisation', linked: 'no', format: 'word', page: 2 });
    expect(parseDocs360Query({ category: "x'; drop", linked: 'maybe', format: 'exe' })).toMatchObject({ category: null, linked: null, format: null });
  });
});

describe('regeneration, failures, reviews and manual links through the engine', () => {
  const rec = () => tables['records']!.find(r => r.id === uuid(5))!;
  beforeEach(() => {
    Object.assign(rec(), { status: 'IN_REVIEW', revision: 2, data: { companyName: 'TEST', legalForm: 'SARL' } });
    // Fichiers que les générateurs simulés « produisent » (ids déterministes), enregistrés avec leur empreinte.
    for (const n of [1, 2, 3]) for (const [p, name] of [['pdf', 'Dossier — CI 4.pdf'], ['man', 'Mandat — CI 4.pdf'], ['pack', 'Statuts — CI 4.pdf'], ['lib', 'Liste — CI 4.docx']]) tables['documents']!.push({ id: `${p}-${n}`, business_id: 'ci', name, category: 'Formalisation', mime_type: 'application/pdf', version: n + 1, checksum: 'c'.repeat(64), created_at: `2026-11-1${n}` });
  });
  it('produces a new version once, then refuses to duplicate for unchanged data', async () => {
    const ci = staff('CI');
    await expect(ci.handle('POST', `/v2/admin/formalization-documents/${uuid(5)}/generation`, {})).rejects.toMatchObject({ code: 'CONFIRMATION_REQUIRED' });
    const first = await ci.handle('POST', `/v2/admin/formalization-documents/${uuid(5)}/generation`, { confirm: true }) as any;
    expect(first).toMatchObject({ unchanged: false, created: 4 });
    expect(tables['document_generation_jobs']![0]).toMatchObject({ state: 'COMPLETED', trigger: 'REGENERATION', document_ids: ['pdf-1', 'man-1', 'pack-1', 'lib-1'] });
    expect(tables['record_documents']!.filter(l => l.record_id === uuid(5) && l.link_source === 'GENERATION')).toHaveLength(4);
    const again = await ci.handle('POST', `/v2/admin/formalization-documents/${uuid(5)}/generation`, { confirm: true }) as any;
    expect(again).toMatchObject({ unchanged: true, created: 0 });
    expect(gen.calls).toBe(1);
  });
  it('records a failure (code only), then retries the same job after the backoff', async () => {
    gen.fail = true;
    const ci = staff('CI');
    await expect(ci.handle('POST', `/v2/admin/formalization-documents/${uuid(5)}/generation`, { confirm: true })).rejects.toThrow();
    expect(tables['document_generation_jobs']![0]).toMatchObject({ state: 'FAILED', error_code: 'STORAGE', attempts: 1 });
    await expect(ci.handle('POST', `/v2/admin/formalization-documents/${uuid(5)}/generation`, { confirm: true })).rejects.toMatchObject({ code: 'GENERATION_RETRY_LATER' });
    gen.fail = false;
    tables['document_generation_jobs']![0].updated_at = new Date(Date.now() - JOB_RETRY_MS - 1000).toISOString();
    const ok = await ci.handle('POST', `/v2/admin/formalization-documents/${uuid(5)}/generation`, { confirm: true }) as any;
    expect(ok.unchanged).toBe(false);
    expect(tables['document_generation_jobs']).toHaveLength(1);
    expect(tables['document_generation_jobs']![0]).toMatchObject({ state: 'COMPLETED', attempts: 2 });
  });
  it('refuses regeneration of a draft and of another country', async () => {
    rec().status = 'DRAFT';
    await expect(staff('CI').handle('POST', `/v2/admin/formalization-documents/${uuid(5)}/generation`, { confirm: true })).rejects.toMatchObject({ code: 'INVALID_STATUS' });
    await expect(staff('SN', 'sn-admin').handle('POST', `/v2/admin/formalization-documents/${uuid(5)}/generation`, { confirm: true })).rejects.toMatchObject({ status: 403 });
  });
  it('the regenerating admin cannot approve the draft; a second admin can, with name and version kept', async () => {
    await staff('CI', 'agent').handle('POST', `/v2/admin/formalization-documents/${uuid(5)}/generation`, { confirm: true });
    const body = { documentId: 'pdf-1', decision: 'APPROVED_INTERNAL', comment: 'Relu, conforme au modèle' };
    await expect(staff('CI', 'agent').handle('POST', `/v2/admin/formalization-documents/${uuid(5)}/review`, body)).rejects.toMatchObject({ code: 'INVALID_REVIEW' });
    await staff('CI', 'juriste').handle('POST', `/v2/admin/formalization-documents/${uuid(5)}/review`, body);
    expect(tables['document_reviews']![0]).toMatchObject({ reviewer_id: 'juriste', reviewer_name: 'Staff juriste', document_version: 2, decision: 'APPROVED_INTERNAL' });
    expect(tables['audit']!.some(a => a.action === 'DOCUMENT_APPROVED_INTERNAL')).toBe(true);
  });
  it('manual link: confirmation required, same business only, once, journaled', async () => {
    const ci = staff('CI');
    const path = '/v2/admin/formalization-documents/unlinked/d-free/link';
    await expect(ci.handle('POST', path, { recordId: uuid(1), note: 'vérifié' })).rejects.toMatchObject({ code: 'CONFIRMATION_REQUIRED' });
    await expect(ci.handle('POST', path, { recordId: uuid(99), note: 'vérifié', confirm: true })).rejects.toMatchObject({ code: 'OTHER_BUSINESS' });
    await expect(staff('SN', 'sn-admin').handle('POST', path, { recordId: uuid(1), note: 'vérifié', confirm: true })).rejects.toMatchObject({ status: 403 });
    await ci.handle('POST', path, { recordId: uuid(1), note: 'Statuts vérifiés avec le client', confirm: true });
    expect(tables['record_documents']!.find(l => l.document_id === 'd-free')).toMatchObject({ link_source: 'MANUAL', linked_by: 'staff', record_id: uuid(1) });
    expect(tables['audit']!.some(a => a.action === 'DOCUMENT_LINKED_BY_STAFF' && a.target_id === 'd-free')).toBe(true);
    await expect(ci.handle('POST', path, { recordId: uuid(2), note: 'encore', confirm: true })).rejects.toMatchObject({ code: 'ALREADY_LINKED' });
  });
});

describe('pending payment reconciliation', () => {
  const env = { JOONAPAY_BASE_URL: 'https://joonapay.test', JOONAPAY_CLIENT_KEY: 'k', JOONAPAY_SECRET_KEY: 's' };
  beforeEach(() => { Object.assign(process.env, env); });
  it('re-checks only pending payments with a JoonaPay reference and applies only JoonaPay’s answer', async () => {
    const old = new Date(Date.now() - 3600_000).toISOString();
    tables['payments'] = [
      { transaction_id: 'SNK1', status: 'PENDING', amount: 20000, created_at: old, provider_payload: { joonapay_uuid: '11111111-1111-4111-8111-111111111111' } },
      { transaction_id: 'SNK2', status: 'PENDING', amount: 5000, created_at: old, provider_payload: {} },
      { transaction_id: 'SNK3', status: 'PENDING', amount: 5000, created_at: new Date().toISOString(), provider_payload: { joonapay_uuid: '33333333-3333-4333-8333-333333333333' } },
    ];
    const finalized: any[] = [];
    const db = { ...database(true), rpc: async (_: string, args: any) => { finalized.push(args); return { data: true, error: null }; } };
    const fetcher = (async () => new Response(JSON.stringify({ data: { merchant_transaction_id: 'SNK1', payment_status: 'PAID', paid_amount: 20000, currency: 'XOF' } }), { status: 200 })) as unknown as typeof fetch;
    const r = await reconcilePendingPayments(db as never, fetcher);
    expect(r).toEqual({ checked: 1, paid: 1, failed: 0, stillPending: 0, withoutReference: 1, errors: 0 });
    expect(finalized).toEqual([expect.objectContaining({ p_transaction: 'SNK1', p_status: 'PAID', p_amount: 20000 })]);
  });
  it('does nothing without JoonaPay keys', async () => {
    delete process.env['JOONAPAY_BASE_URL'];
    expect(await reconcilePendingPayments(database(true) as never)).toBeNull();
  });
});

import { jobNeedsRelaunch as needsRelaunch, JOB_STALE_MS as STALE } from '@/one/dossierDocuments';
describe('jobNeedsRelaunch', () => {
  const now = Date.parse('2026-11-25T12:00:00Z');
  const at = (ms: number) => new Date(now - ms).toISOString();
  it('offers relaunch for a production left « en cours » past the stale delay', () => {
    expect(needsRelaunch({ state: 'PROCESSING', createdAt: at(STALE + 1000), updatedAt: at(STALE + 1000) }, now)).toBe(true);
  });
  it('does not offer it while the production may still be running', () => {
    expect(needsRelaunch({ state: 'PROCESSING', createdAt: at(1000), updatedAt: at(1000) }, now)).toBe(false);
  });
  it('offers it after a recorded failure, never after a completed production', () => {
    expect(needsRelaunch({ state: 'FAILED', createdAt: at(0), updatedAt: at(0) }, now)).toBe(true);
    expect(needsRelaunch({ state: 'COMPLETED', createdAt: at(STALE * 10), updatedAt: at(STALE * 10) }, now)).toBe(false);
  });
});

import { jobHealth as health } from '@/one/dossierDocuments';
describe('stuck production follow-up', () => {
  const now = Date.parse('2026-11-25T12:00:00Z');
  const old = new Date(now - 10 * 60_000).toISOString();
  const stuck = { id: 'a', recordId: 'r', state: 'PROCESSING' as const, startedAt: old, finishedAt: null, updatedAt: old, createdAt: old };
  it('stays « bloquée » until a newer production of the dossier completes', () => {
    expect(health(stuck, [stuck], now)).toBe('STUCK');
    const later = new Date(now - 60_000).toISOString();
    const done = { ...stuck, id: 'b', state: 'COMPLETED' as const, createdAt: later, updatedAt: later, startedAt: later, finishedAt: later };
    expect(health(stuck, [stuck, done], now)).toBe('RESOLVED');
  });
});

describe('une seule série de documents par dossier et par contenu', () => {
  it('une préparation encore en cours bloque un second lancement, une série terminée est reprise', async () => {
    const { startGenerationJob } = await import('@/one/dossierDocuments.server');
    const jobs: any[] = [];
    const db = { from: () => { const f: [string, unknown][] = []; let ins: any; const q: any = {
      select: () => q, order: () => q, limit: () => q, eq: (k: string, v: unknown) => { f.push([k, v]); return q; },
      insert: (r: any) => { ins = { id: `job-${jobs.length + 1}`, attempts: 1, document_ids: [], created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...r }; jobs.push(ins); return q; },
      single: async () => ({ data: ins, error: null }), maybeSingle: async () => ({ data: jobs.find(j => f.every(([k, v]) => j[k] === v)) ?? null, error: null }),
      then: (ok: (v: unknown) => void) => Promise.resolve({ data: jobs.filter(j => f.every(([k, v]) => j[k] === v)), error: null }).then(ok),
    }; return q; } };
    const base = { businessId: 'b', recordId: 'r', inputHash: 'h', requestedBy: 'u' };
    expect((await startGenerationJob(db as never, { ...base, revision: 3, trigger: 'PREPARATION' })).kind).toBe('RUN');
    // The client sends the dossier while the preparation is still running: no second set of files.
    expect((await startGenerationJob(db as never, { ...base, revision: 4, trigger: 'SUBMISSION' })).kind).toBe('BUSY');
    expect(jobs).toHaveLength(1);
    jobs[0].state = 'COMPLETED'; jobs[0].document_ids = ['d1'];
    const again = await startGenerationJob(db as never, { ...base, revision: 5, trigger: 'SUBMISSION' });
    expect(again.kind).toBe('REUSE');
    expect(again.job.documentIds).toEqual(['d1']);
    // Different content: a new set is allowed.
    expect((await startGenerationJob(db as never, { ...base, inputHash: 'other', revision: 5, trigger: 'SUBMISSION' })).kind).toBe('RUN');
  });
});
