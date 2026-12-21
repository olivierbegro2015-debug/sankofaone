import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine, sha, validateData } from '../one/engine.server';

vi.mock('../one/documents.server', () => ({ generateMandate: vi.fn(async () => 'mandate-pdf'), generateFormalizationDossier: vi.fn(async () => 'generated-pdf'), generateCepiciPack: vi.fn(async () => ['pack-pdf']), generateKoraContract: vi.fn(async () => 'kora-pdf') }));
vi.mock('../one/cepiciForms.server', () => ({ generateCepiciOfficialForms: vi.fn(async () => ['pack-pdf']) }));
vi.mock('../one/oscFormalization.server', () => ({ generateOscFormalization: vi.fn(async () => []) }));
vi.mock('../one/libraryPack.server', () => ({ generateLibraryPack: vi.fn(async () => ['library-docx']) }));
const bid = '11111111-1111-4111-8111-111111111111';
const docIds = ['22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333', '44444444-4444-4444-8444-444444444444'];
const content = new TextEncoder().encode('TEST ONLY - no official value');
let tables: Record<string, any[]>;
let checksum: string;
function database(admin: boolean) {
  return {
    rpc: async () => ({ data: admin, error: null }),
    storage: { from: () => ({ download: async () => ({ data: { arrayBuffer: async () => content.buffer }, error: null }) }) },
    from(table: string) {
      const filters: ((row: any) => boolean)[] = [];
      let update: any;
      let inserted: any;
      const orders: { key: string; ascending: boolean }[] = [];
      const query: any = {
        select: () => query, order: (key: string, options?: { ascending?: boolean }) => { orders.push({ key, ascending: options?.ascending ?? true }); return query; }, limit: () => query, range: () => query,
        eq: (key: string, value: unknown) => { filters.push(row => row[key] === value); return query; },
        neq: (key: string, value: unknown) => { filters.push(row => row[key] !== value); return query; },
        in: (key: string, values: unknown[]) => { filters.push(row => values.includes(row[key])); return query; },
        insert: (rows: any) => { inserted = Array.isArray(rows) ? rows : [rows]; return query; },
        upsert: (rows: any) => { inserted = Array.isArray(rows) ? rows : [rows]; return query; },
        update: (value: any) => { update = value; return query; },
        single: async () => ({ data: run()[0], error: null }),
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        then: (resolve: (value: unknown) => void) => Promise.resolve({ data: run(), error: null }).then(resolve),
      };
      function run() {
        tables[table] ??= [];
        if (inserted) { if (table === 'document_generation_jobs' || table === 'formalization_procedure_events') inserted.forEach((row: any) => { row.id ??= crypto.randomUUID(); row.seq ??= (tables[table]?.length ?? 0) + 1; row.created_at ??= '2026-11-24T10:00:00Z'; }); if (table === 'records') inserted.forEach((row: any) => { row.revision = 0; }); tables[table].push(...inserted); const result = inserted; inserted = undefined; return result; }
        const rows = tables[table].filter(row => filters.every(filter => filter(row))).sort((a, b) => {
          for (const order of orders) { if (a[order.key] !== b[order.key]) return (a[order.key] < b[order.key] ? -1 : 1) * (order.ascending ? 1 : -1); }
          return 0;
        });
        if (update) rows.forEach(row => Object.assign(row, update));
        return rows;
      }
      return query;
    },
  };
}
const actor = { id: 'owner', name: 'Test owner', email: 'test@example.com' };
const path = `/v2/businesses/${bid}/formalizations`;
beforeEach(async () => {
  checksum = await sha(content);
  const business = { id: bid, name: 'TEST', country: 'CI', legal_form: 'SARL', activity: 'Conseil', city: 'Abidjan' };
  tables = {
    businesses: [business], admin_scopes: [{ user_id: actor.id, scope: 'CI' }], memberships: [{ user_id: actor.id, business_id: bid, role: 'OWNER', businesses: business }],
    // Les générateurs sont simulés : leurs fichiers existent déjà, avec une empreinte (vérifiée avant tout envoi).
    documents: [...docIds.map(id => ({ id, business_id: bid, category: 'Entreprise', checksum, storage_path: id })), ...['generated-pdf', 'mandate-pdf', 'pack-pdf', 'library-docx'].map(id => ({ id, business_id: bid, category: 'Formalisation', checksum: 'c'.repeat(64), storage_path: id }))],
    records: [], audit: [], notifications: [],
  };
});
describe('Ivorian engine flow with explicitly fictional evidence', () => {
  it('runs draft, submission, motivated review, deposit and human evidence recording, then reads the result', async () => {
    const client = createEngine(database(false) as never, actor);
    // The reviewer is another person: an administrator who is a member of the company is refused (rule tested below).
    tables['admin_scopes']!.push({ user_id: 'staff', scope: 'CI' });
    const staff = createEngine(database(true) as never, { id: 'staff', name: 'Staff test', email: 'staff@example.com' });
    const memberAdmin = createEngine(database(true) as never, { ...actor, name: 'Admin membre' });
    const created = await client.handle('POST', path, { title: 'TEST parcours', data: { companyName: 'TEST', legalForm: 'SARL', activity: 'Conseil', address: 'Abidjan', manager: 'TEST', identityDocumentId: docIds[0], seatDocumentId: docIds[1], constitutionDocumentId: docIds[2] } }) as any;
    expect(created.status).toBe('DRAFT');
    await expect(client.handle('PATCH', `${path}/${created.id}`, { status: 'IN_REVIEW' })).rejects.toMatchObject({ code: 'CONFIRMATION_REQUIRED' });
    await expect(client.handle('PATCH', `${path}/${created.id}`, { data: { contact: 'demain' } })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    const submitted = await client.handle('PATCH', `${path}/${created.id}`, { status: 'IN_REVIEW', data: { mandate: true, contact: '+225 07 07 07 07 07' } }) as any;
    expect(submitted.status).toBe('IN_REVIEW');
    // Documents produits à l'envoi : rattachés à ce dossier par un lien enregistré, pas par leur nom.
    expect(tables['record_documents']?.filter(l => l.record_id === created.id).map(l => l.document_id).sort()).toEqual(['generated-pdf', 'library-docx', 'mandate-pdf', 'pack-pdf']);
    expect(tables['document_generation_jobs']?.[0]).toMatchObject({ trigger: 'SUBMISSION', document_ids: ['generated-pdf', 'mandate-pdf', 'pack-pdf', 'library-docx'] });
    const review = { businessId: bid, kind: 'formalizations', id: created.id, action: 'APPROVED', note: 'TEST revue - aucune validation réelle', source: 'https://cepici.ci/infos-creation-entreprise' };
    await expect(staff.handle('POST', '/v2/admin/review', review)).rejects.toMatchObject({ code: 'HUMAN_VALIDATION_REQUIRED' });
    // Olivier's rule (18 Dec.): an administrator cannot validate the dossier of a company they are a member of.
    await expect(memberAdmin.handle('POST', '/v2/admin/review', { ...review, nationalValidation: true })).rejects.toMatchObject({ status: 403, code: 'SELF_REVIEW' });
    expect(tables['records']![0].status).toBe('IN_REVIEW');
    const approved = await staff.handle('POST', '/v2/admin/review', { ...review, nationalValidation: true }) as any;
    expect(approved.status).toBe('APPROVED');
    expect(approved.data.reviewedBy).toBe('Staff test');
    const evidence = { businessId: bid, id: created.id, action: 'DEPOSIT_REPORTED', documentId: docIds[0], reference: 'TEST-DEPOT-NON-OFFICIEL', date: '2026-11-03', authority: 'TEST autorité fictive', note: 'TEST uniquement', mandateConfirmed: true };
    await expect(client.handle('POST', '/v2/admin/dossier', evidence)).rejects.toMatchObject({ status: 403 });
    await expect(memberAdmin.handle('POST', '/v2/admin/dossier', evidence)).rejects.toMatchObject({ status: 403, code: 'SELF_REVIEW' });
    expect(tables['records']![0].status).toBe('APPROVED');
    const deposited = await staff.handle('POST', '/v2/admin/dossier', evidence) as any;
    expect(deposited.status).toBe('DEPOSIT_REPORTED');
    const proof = await staff.handle('POST', '/v2/admin/dossier', { ...evidence, action: 'OFFICIAL_PROOF_RECORDED', reference: 'TEST-PREUVE-FICTIVE', authenticityConfirmed: true, source: 'https://cepici.ci/infos-creation-entreprise' }) as any;
    expect(proof.status).toBe('OFFICIAL_PROOF_RECORDED');
    expect(proof.data.officialChecksum).toBe(checksum);
    const readBack = await client.handle('GET', `/v2/businesses/${bid}/workspace`, {}) as any;
    expect(readBack.records[0].data.officialReference).toBe('TEST-PREUVE-FICTIVE');
    expect(tables['audit']?.some(row => row.action === 'FORMALIZATION_OFFICIAL_PROOF_RECORDED')).toBe(true);
    expect(tables['notifications']?.length).toBeGreaterThan(0);
    await expect(client.handle('PATCH', `${path}/${created.id}`, { data: { manager: 'Changed' } })).rejects.toMatchObject({ code: 'IMMUTABLE' });
  });
  it('returns a dossier with one reason per paper, which only the reviewer can write (DOS-02)', async () => {
    const client = createEngine(database(false) as never, actor);
    tables['admin_scopes']!.push({ user_id: 'staff', scope: 'CI' });
    const staff = createEngine(database(true) as never, { id: 'staff', name: 'Staff test', email: 'staff@example.com' });
    const created = await client.handle('POST', path, { title: 'TEST motifs', data: { companyName: 'TEST', legalForm: 'SARL', activity: 'Conseil', address: 'Abidjan', manager: 'TEST', identityDocumentId: docIds[0], seatDocumentId: docIds[1], constitutionDocumentId: docIds[2] } }) as any;
    await client.handle('PATCH', `${path}/${created.id}`, { status: 'IN_REVIEW', data: { mandate: true, contact: '+225 07 07 07 07 07' } });
    const back = { businessId: bid, kind: 'formalizations', id: created.id, action: 'DRAFT', note: 'TEST renvoi - pièce à refaire' };
    await expect(staff.handle('POST', '/v2/admin/review', { ...back, pieces: [{ key: 'officialDocumentId', reason: 'TEST' }] })).rejects.toMatchObject({ status: 400, code: 'INVALID_INPUT' });
    const returned = await staff.handle('POST', '/v2/admin/review', { ...back, pieces: [{ key: 'identityDocumentId', reason: 'Photo floue' }] }) as any;
    expect(returned.status).toBe('DRAFT');
    expect(JSON.parse(returned.data.reviewPieces)).toEqual([{ key: 'identityDocumentId', reason: 'Photo floue', documentId: docIds[0] }]);
    await expect(client.handle('PATCH', `${path}/${created.id}`, { data: { reviewPieces: [] } })).rejects.toMatchObject({ status: 400 });
    // Second renvoi sans motif : le motif du papier non remplacé reste ; un papier remplacé perd le sien.
    await client.handle('PATCH', `${path}/${created.id}`, { status: 'IN_REVIEW', data: { mandate: true } });
    const again = await staff.handle('POST', '/v2/admin/review', { ...back, pieces: [{ key: 'seatDocumentId', reason: 'Bail non signé' }] }) as any;
    expect(JSON.parse(again.data.reviewPieces)).toEqual([{ key: 'identityDocumentId', reason: 'Photo floue', documentId: docIds[0] }, { key: 'seatDocumentId', reason: 'Bail non signé', documentId: docIds[1] }]);
    // PF05.03 : un papier remplacé demande une nouvelle confirmation avant l’envoi.
    await expect(client.handle('PATCH', `${path}/${created.id}`, { status: 'IN_REVIEW', data: { seatDocumentId: docIds[2] } })).rejects.toMatchObject({ status: 409, code: 'CONFIRMATION_REQUIRED' });
    await client.handle('PATCH', `${path}/${created.id}`, { status: 'IN_REVIEW', data: { seatDocumentId: docIds[2], mandate: true } });
    const third = await staff.handle('POST', '/v2/admin/review', back) as any;
    expect(JSON.parse(third.data.reviewPieces)).toEqual([{ key: 'identityDocumentId', reason: 'Photo floue', documentId: docIds[0] }]);
  });
  it('fills the documents as soon as the details and the ID card are in, then reuses them when the dossier is sent', async () => {
    const client = createEngine(database(false) as never, actor);
    const created = await client.handle('POST', path, { title: 'TEST préparation', data: { companyName: 'TEST', legalForm: 'SARL', activity: 'Conseil', address: 'Abidjan', identityDocumentId: docIds[0] } }) as any;
    const early = await client.handle('POST', `${path}/${created.id}/prepare-documents`, {}) as any;
    expect(early).toMatchObject({ ready: false, created: 0 });
    expect(tables['document_generation_jobs'] ?? []).toHaveLength(0);
    await client.handle('PATCH', `${path}/${created.id}`, { data: { manager: 'TEST dirigeant' } });
    const ready = await client.handle('POST', `${path}/${created.id}/prepare-documents`, {}) as any;
    expect(ready).toMatchObject({ ready: true, unchanged: false, created: 4 });
    expect(tables['document_generation_jobs']![0]).toMatchObject({ trigger: 'PREPARATION', state: 'COMPLETED' });
    expect(tables['record_documents']!.filter(l => l.record_id === created.id)).toHaveLength(4);
    expect(tables['notifications']!.some(n => /prêts à signer/.test(n.title))).toBe(true);
    expect(await client.handle('POST', `${path}/${created.id}/prepare-documents`, {})).toMatchObject({ unchanged: true, created: 0 });
    const submitted = await client.handle('PATCH', `${path}/${created.id}`, { status: 'IN_REVIEW', data: { mandate: true } }) as any;
    expect(submitted.status).toBe('IN_REVIEW');
    expect(tables['document_generation_jobs']).toHaveLength(1);
  });
  it.each(['officialReference','depositDocumentId','reviewedBy','nationalValidation'])('rejects client injection of %s', field => {
    expect(() => validateData('formalizations', { [field]: 'forged' })).toThrow();
  });
});

describe('CI entreprenant: external registration only, historical data preserved', () => {
  const rid = '66666666-6666-4666-8666-666666666666';
  const legacy = () => {
    const business = tables['businesses']?.[0];
    if (!business) throw new Error('Missing fictional business');
    business.legal_form = 'ENTREPRENANT';
    tables['records'] = [{ id: rid, business_id: bid, kind: 'formalizations', title: 'TEST historique', status: 'DRAFT', revision: 0, data: { legalForm: 'ENTREPRENANT', origin: 'ENTREPRENANT_DECLARATION' }, created_at: '2026-11-01', updated_at: '2026-11-01' }];
  };
  it('rejects a new CI entreprenant business before creating a business, dossier or payment', async () => {
    const before = structuredClone(tables);
    await expect(createEngine(database(false) as never, actor).handle('POST', '/v2/businesses', { name: 'TEST', legalForm: 'ENTREPRENANT', activity: 'Couture', city: 'Abidjan', country: 'CI', entreprenant: { country: 'CI', activity: 'Couture', solo: 'ALONE', revenue: 1000, regulated: 'NO' } })).rejects.toMatchObject({ code: 'ENTREPRENANT_REDIRECT_ONLY' });
    expect(tables['businesses']).toEqual(before['businesses']);
    expect(tables['records']).toEqual(before['records']);
    expect(tables['payments'] ?? []).toHaveLength(0);
    expect(tables['audit']).toEqual(before['audit']);
  });
  it('rejects an entreprenant dossier injected into a classic CI business', async () => {
    await expect(createEngine(database(false) as never, actor).handle('POST', path, { title: 'TEST', data: { legalForm: 'ENTREPRENANT' } })).rejects.toMatchObject({ code: 'ENTREPRENANT_REDIRECT_ONLY' });
    expect(tables['records']).toHaveLength(0);
  });
  it.each(['prepare-documents', 'submission'])('blocks new preparation via %s without rewriting a historical dossier', async action => {
    legacy();
    const before = structuredClone(tables['records']);
    const client = createEngine(database(false) as never, actor);
    const request = action === 'submission'
      ? client.handle('PATCH', `${path}/${rid}`, { status: 'IN_REVIEW', data: { mandate: true } })
      : client.handle('POST', `${path}/${rid}/prepare-documents`, {});
    await expect(request).rejects.toMatchObject({ code: 'ENTREPRENANT_REDIRECT_ONLY' });
    expect(tables['records']).toEqual(before);
    expect(tables['document_generation_jobs'] ?? []).toHaveLength(0);
    expect(tables['payments'] ?? []).toHaveLength(0);
  });
  it('still reads historical dossiers and documents through the member workspace', async () => {
    legacy();
    const before = structuredClone(tables['records']);
    const workspace = await createEngine(database(false) as never, actor).handle('GET', `/v2/businesses/${bid}/workspace`, {}) as { records: { id: string }[]; documents: { id: string }[] };
    expect(workspace.records.map(record => record.id)).toContain(rid);
    expect(workspace.documents.map(document => document.id)).toContain(docIds[0]);
    expect(tables['records']).toEqual(before);
  });
  it('does not redirect another country to the Ivorian platform', async () => {
    await expect(createEngine(database(false) as never, actor).handle('POST', '/v2/businesses', { name: 'TEST', legalForm: 'ENTREPRENANT', activity: 'Couture', city: 'Dakar', country: 'SN' })).rejects.toMatchObject({ code: 'QUALIFICATION_REQUIRED' });
    expect(tables['records']).toHaveLength(0);
  });
});

describe('Post-registration engine flow with fictional evidence only', () => {
  const rid = '55555555-5555-4555-8555-555555555555';
  const route = `/v2/admin/procedures/${rid}`;
  const verified = { step: 'DGI', status: 'VERIFIED', note: 'TEST contrôle : aucune preuve réelle', source: 'https://www.dgi.gouv.ci/', documentId: docIds[0], reference: 'TEST-FICTIF', issueDate: '2026-11-20', authenticityConfirmed: true, previousEventId: null };
  beforeEach(() => {
    tables['records'] = [{ id: rid, business_id: bid, kind: 'formalizations', title: 'TEST enregistré', status: 'OFFICIAL_PROOF_RECORDED', revision: 4, data: { officialReference: 'TEST-RCCM', officialDocumentId: docIds[1], officialChecksum: checksum, dfeRequested: 'oui' }, created_at: '2026-11-20', updated_at: '2026-11-20' }];
  });
  it('staff records one fiscal proof and the client reads it without any change to the RCCM', async () => {
    const original = structuredClone(tables['records']);
    const staff = createEngine(database(true) as never, actor);
    const event = await staff.handle('POST', route, verified) as { id: string; status: string };
    expect(event.status).toBe('VERIFIED');
    const client = createEngine(database(false) as never, actor);
    const result = await client.handle('GET', `${path}/${rid}/procedures`, {}) as { enabled: boolean; events: { id: string }[] };
    expect(result.enabled).toBe(true);
    expect(result.events.map(e => e.id)).toContain(event.id);
    expect(tables['records']).toEqual(original);
    expect(tables['payments'] ?? []).toHaveLength(0);
  });
  it('rejects client validation through both entry points', async () => {
    const client = createEngine(database(false) as never, actor);
    await expect(client.handle('POST', route, verified)).rejects.toMatchObject({ status: 403 });
    await expect(client.handle('POST', `${path}/${rid}/procedures`, verified)).rejects.toMatchObject({ status: 403 });
    expect(tables['formalization_procedure_events'] ?? []).toHaveLength(0);
  });
  it('rejects a country administrator outside their country', async () => {
    tables['admin_scopes'] = [{ user_id: actor.id, scope: 'SN' }];
    await expect(createEngine(database(true) as never, actor).handle('POST', route, verified)).rejects.toMatchObject({ status: 403 });
  });
  it('refuses proofs without authenticity confirmation or with another business’s document', async () => {
    const staff = createEngine(database(true) as never, actor);
    await expect(staff.handle('POST', route, { ...verified, authenticityConfirmed: false })).rejects.toMatchObject({ code: 'INVALID_EVIDENCE' });
    const doc = tables['documents']?.find(d => d.id === docIds[0]);
    if (!doc) throw new Error('Missing test evidence');
    doc.business_id = 'other-business';
    await expect(staff.handle('POST', route, verified)).rejects.toMatchObject({ code: 'INVALID_EVIDENCE' });
  });
  it('refuses an altered file', async () => {
    const doc = tables['documents']?.find(d => d.id === docIds[0]);
    if (!doc) throw new Error('Missing test evidence');
    doc.checksum = 'f'.repeat(64);
    await expect(createEngine(database(true) as never, actor).handle('POST', route, verified)).rejects.toMatchObject({ code: 'INVALID_EVIDENCE' });
  });
  it('keeps received evidence unverified and refuses a stale next step', async () => {
    const staff = createEngine(database(true) as never, actor);
    const received = await staff.handle('POST', route, { ...verified, status: 'PROOF_RECEIVED', authenticityConfirmed: false }) as { id: string; status: string };
    expect(received.status).toBe('PROOF_RECEIVED');
    await expect(staff.handle('POST', route, verified)).rejects.toMatchObject({ code: 'CONCURRENT_UPDATE' });
    const checked = await staff.handle('POST', route, { ...verified, previousEventId: received.id }) as { status: string };
    expect(checked.status).toBe('VERIFIED');
    await expect(staff.handle('POST', route, { ...verified, previousEventId: received.id })).rejects.toMatchObject({ code: 'PROCEDURE_CLOSED' });
  });
});