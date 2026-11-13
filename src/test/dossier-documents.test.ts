import { beforeEach, describe, expect, it } from 'vitest';
import { createEngine } from '../one/engine.server';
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
      let embedBusiness = false, countMode = false, head = false, range: [number, number] | null = null, inserted: any[] | undefined;
      const val = (row: any, key: string) => key.startsWith('businesses.') ? tables['businesses']!.find(b => b.id === row.business_id)?.[key.slice(11)] : row[key];
      const query: any = {
        select: (cols = '*', opts?: { count?: string; head?: boolean }) => { embedBusiness = cols.includes('businesses'); countMode = Boolean(opts?.count); head = Boolean(opts?.head); return query; },
        order: () => query, limit: () => query,
        range: (a: number, b: number) => { range = [a, b]; return query; },
        eq: (k: string, v: unknown) => { filters.push(r => val(r, k) === v); return query; },
        in: (k: string, vs: unknown[]) => { filters.push(r => vs.includes(val(r, k))); return query; },
        is: (k: string, v: null) => { if (k === 'record_documents' && v === null) filters.push(r => !tables['record_documents']!.some(l => l.document_id === r.id)); return query; },
        insert: (rows: any) => { inserted = Array.isArray(rows) ? rows : [rows]; return query; },
        upsert: (rows: any) => { inserted = (Array.isArray(rows) ? rows : [rows]).filter((x: any) => !tables[table]!.some(y => y.record_id === x.record_id && y.document_id === x.document_id && y.field === x.field)); return query; },
        update: () => query,
        maybeSingle: async () => ({ data: (run().data ?? [])[0] ?? null, error: null }),
        single: async () => ({ data: (run().data ?? [])[0], error: null }),
        then: (resolve: (v: unknown) => void) => Promise.resolve(run()).then(resolve),
      };
      function run() {
        tables[table] ??= [];
        if (inserted) { tables[table]!.push(...inserted); const data = inserted; inserted = undefined; return { data, error: null, count: data.length }; }
        let data = tables[table]!.filter(r => filters.every(f => f(r))).map(r => embedBusiness ? { ...r, businesses: tables['businesses']!.find(b => b.id === r.business_id) } : r);
        const count = data.length;
        if (range) data = data.slice(range[0], range[1] + 1);
        return { data: head ? null : data, error: null, count: countMode ? count : null };
      }
      return query;
    },
  };
}
const staff = (scope: string) => { tables['admin_scopes'] = [{ user_id: 'staff', scope }]; return createEngine(database(true) as never, { id: 'staff', name: 'Staff', email: 's@example.com' }); };
beforeEach(() => {
  tables = {
    businesses: [{ id: 'ci', name: 'TEST CI', country: 'CI', legal_form: 'SARL' }, { id: 'sn', name: 'TEST SN', country: 'SN', legal_form: 'SARL' }],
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
    audit: [], memberships: [],
  };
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
