import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine, sha } from '../one/engine.server';

/**
 * Banc d'essai isolé de la relance des productions : base de données simulée en mémoire, générateurs simulés.
 * Aucune donnée du site en ligne n'est lue ni écrite.
 */
vi.mock('../one/documents.server', () => ({ generateMandate: vi.fn(async () => 'mandate-pdf'), generateFormalizationDossier: vi.fn(async () => 'generated-pdf'), generateCepiciPack: vi.fn(async () => ['pack-pdf']), generateKoraContract: vi.fn(async () => 'kora-pdf') }));
vi.mock('../one/cepiciForms.server', () => ({ generateCepiciOfficialForms: vi.fn(async () => ['pack-pdf']) }));
vi.mock('../one/oscFormalization.server', () => ({ generateOscFormalization: vi.fn(async () => []) }));
vi.mock('../one/libraryPack.server', () => ({ generateLibraryPack: vi.fn(async () => ['library-docx']) }));

const bid = '11111111-1111-4111-8111-111111111111';
const docIds = ['22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333', '44444444-4444-4444-8444-444444444444'];
type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;
const content = new TextEncoder().encode('TEST ONLY - no official value');
let checksum = '';

function database(admin: boolean) {
  return {
    rpc: async () => ({ data: admin, error: null }),
    storage: { from: () => ({ download: async () => ({ data: { arrayBuffer: async () => content.buffer }, error: null }) }) },
    from(table: string) {
      const filters: ((row: Row) => boolean)[] = [];
      let update: Row | undefined; let inserted: Row[] | undefined;
      const orders: { key: string; asc: boolean }[] = [];
      const run = () => {
        const list = (tables[table] ??= []);
        if (inserted) {
          inserted.forEach(row => { row['id'] ??= crypto.randomUUID(); row['created_at'] ??= new Date().toISOString(); row['updated_at'] ??= new Date().toISOString(); if (table === 'records') row['revision'] = 0; });
          list.push(...inserted); const out = inserted; inserted = undefined; return out;
        }
        const rows = list.filter(r => filters.every(f => f(r))).sort((a, b) => { for (const o of orders) { const x = String(a[o.key] ?? ''), y = String(b[o.key] ?? ''); if (x !== y) return (x < y ? -1 : 1) * (o.asc ? 1 : -1); } return 0; });
        if (update) rows.forEach(r => Object.assign(r, update));
        return rows;
      };
      const query: Record<string, unknown> = {};
      const self = () => query;
      Object.assign(query, {
        select: self, limit: self, range: self, not: self, or: self,
        order: (key: string, o?: { ascending?: boolean }) => { orders.push({ key, asc: o?.ascending ?? true }); return query; },
        eq: (k: string, v: unknown) => { filters.push(r => r[k] === v); return query; },
        neq: (k: string, v: unknown) => { filters.push(r => r[k] !== v); return query; },
        in: (k: string, v: unknown[]) => { filters.push(r => v.includes(r[k])); return query; },
        gte: (k: string, v: string) => { filters.push(r => String(r[k] ?? '') >= v); return query; },
        lte: (k: string, v: string) => { filters.push(r => String(r[k] ?? '') <= v); return query; },
        lt: (k: string, v: string) => { filters.push(r => String(r[k] ?? '') < v); return query; },
        gt: (k: string, v: string) => { filters.push(r => String(r[k] ?? '') > v); return query; },
        overlaps: (k: string, v: unknown[]) => { filters.push(r => Array.isArray(r[k]) && (r[k] as unknown[]).some(x => v.includes(x))); return query; },
        contains: (k: string, v: unknown[]) => { filters.push(r => Array.isArray(r[k]) && v.every(x => (r[k] as unknown[]).includes(x))); return query; },
        is: (k: string, v: unknown) => { filters.push(r => (r[k] ?? null) === v); return query; },
        insert: (rows: Row | Row[]) => { inserted = Array.isArray(rows) ? rows : [rows]; return query; },
        upsert: (rows: Row | Row[]) => { inserted = Array.isArray(rows) ? rows : [rows]; return query; },
        update: (v: Row) => { update = v; return query; },
        single: async () => ({ data: run()[0], error: null }),
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        then: (resolve: (v: unknown) => void) => Promise.resolve({ data: run(), error: null, count: 0 }).then(resolve),
      });
      return query;
    },
  };
}

const owner = { id: 'owner', name: 'Test owner', email: 'test@example.com' };
const staffActor = { id: 'staff', name: 'Staff test', email: 'staff@example.com' };
const path = `/v2/businesses/${bid}/formalizations`;

beforeEach(async () => {
  checksum = await sha(content);
  const business = { id: bid, name: 'TEST', country: 'CI', legal_form: 'SARL', activity: 'Conseil', city: 'Abidjan' };
  tables = {
    businesses: [business], admin_scopes: [{ user_id: staffActor.id, scope: 'ALL' }],
    memberships: [{ user_id: owner.id, business_id: bid, role: 'OWNER', businesses: business }],
    documents: [...docIds.map(id => ({ id, business_id: bid, category: 'Entreprise', checksum, storage_path: id })), ...['generated-pdf', 'mandate-pdf', 'pack-pdf', 'library-docx'].map(id => ({ id, business_id: bid, category: 'Formalisation', checksum: 'c'.repeat(64), storage_path: id }))],
    records: [], audit: [], notifications: [],
  };
});

async function submittedDossier() {
  const client = createEngine(database(false) as never, owner);
  const created = await client.handle('POST', path, { title: 'TEST relance', data: { companyName: 'TEST', legalForm: 'SARL', activity: 'Conseil', address: 'Abidjan', manager: 'TEST', identityDocumentId: docIds[0], seatDocumentId: docIds[1], constitutionDocumentId: docIds[2] } }) as { id: string };
  await client.handle('PATCH', `${path}/${created.id}`, { status: 'IN_REVIEW', data: { mandate: true, contact: '+225 07 07 07 07 07' } });
  return created.id;
}
const jobs = () => tables['document_generation_jobs'] ?? [];
const links = (id: string) => (tables['record_documents'] ?? []).filter(l => l['record_id'] === id);

describe('relance des productions (banc isolé)', () => {
  it('relance une production restée « en cours » sans créer de doublon', async () => {
    const id = await submittedDossier();
    expect(jobs()).toHaveLength(1);
    const linkedBefore = links(id).length;
    // Production restée « en cours » depuis 10 minutes (son échec n'a pas pu être enregistré).
    const old = new Date(Date.now() - 10 * 60_000).toISOString();
    Object.assign(jobs()[0]!, { state: 'PROCESSING', updated_at: old, created_at: old, finished_at: null });
    const staff = createEngine(database(true) as never, staffActor);
    const monitor = await staff.handle('GET', '/v2/admin/formalization-documents/jobs', { page: 1, filter: 'attention', country: null }) as { kpis: { stuck: number } };
    expect(monitor.kpis.stuck).toBe(1);
    await staff.handle('POST', `/v2/admin/formalization-documents/${id}/generation`, { confirm: true });
    // La relance crée une seule nouvelle production terminée ; la production bloquée n'est ni effacée ni réécrite.
    expect(jobs()).toHaveLength(2);
    expect(jobs()[0]).toMatchObject({ state: 'PROCESSING', updated_at: old });
    expect(jobs()[1]).toMatchObject({ trigger: 'REGENERATION', state: 'COMPLETED' });
    const after = await staff.handle('GET', '/v2/admin/formalization-documents/jobs', { page: 1, filter: 'attention', country: null }) as { kpis: { stuck: number } };
    expect(after.kpis.stuck).toBe(0);
    // Seconde relance : rien de nouveau.
    const again = await staff.handle('POST', `/v2/admin/formalization-documents/${id}/generation`, { confirm: true }) as { unchanged: boolean; created: number };
    expect(again).toMatchObject({ unchanged: true, created: 0 });
    expect(jobs()).toHaveLength(2);
  });

  it('refuse la relance à un client', async () => {
    const id = await submittedDossier();
    const client = createEngine(database(false) as never, owner);
    await expect(client.handle('POST', `/v2/admin/formalization-documents/${id}/generation`, { confirm: true })).rejects.toMatchObject({ status: 403 });
  });
});
