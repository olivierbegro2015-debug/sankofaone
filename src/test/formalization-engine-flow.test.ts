import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine, sha, validateData } from '../one/engine.server';

vi.mock('../one/documents.server', () => ({ generateFormalizationDossier: vi.fn(async () => 'generated-pdf'), generateCepiciPack: vi.fn(async () => ['pack-pdf']), generateKoraContract: vi.fn(async () => 'kora-pdf') }));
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
      const query: any = {
        select: () => query, order: () => query, limit: () => query,
        eq: (key: string, value: unknown) => { filters.push(row => row[key] === value); return query; },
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
        if (inserted) { if (table === 'document_generation_jobs') inserted.forEach((row: any) => { row.id ??= crypto.randomUUID(); }); if (table === 'records') inserted.forEach((row: any) => { row.revision = 0; }); tables[table].push(...inserted); const result = inserted; inserted = undefined; return result; }
        const rows = tables[table].filter(row => filters.every(filter => filter(row)));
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
    documents: [...docIds.map(id => ({ id, business_id: bid, category: 'Entreprise', checksum, storage_path: id })), ...['generated-pdf', 'pack-pdf', 'library-docx'].map(id => ({ id, business_id: bid, category: 'Formalisation', checksum: 'c'.repeat(64), storage_path: id }))],
    records: [], audit: [], notifications: [],
  };
});
describe('Ivorian engine flow with explicitly fictional evidence', () => {
  it('runs draft, submission, motivated review, deposit and human evidence recording, then reads the result', async () => {
    const client = createEngine(database(false) as never, actor);
    const staff = createEngine(database(true) as never, { ...actor, name: 'Staff test' });
    const created = await client.handle('POST', path, { title: 'TEST parcours', data: { companyName: 'TEST', legalForm: 'SARL', activity: 'Conseil', address: 'Abidjan', manager: 'TEST', identityDocumentId: docIds[0], seatDocumentId: docIds[1], constitutionDocumentId: docIds[2] } }) as any;
    expect(created.status).toBe('DRAFT');
    await expect(client.handle('PATCH', `${path}/${created.id}`, { status: 'IN_REVIEW' })).rejects.toMatchObject({ code: 'CONFIRMATION_REQUIRED' });
    await expect(client.handle('PATCH', `${path}/${created.id}`, { data: { contact: 'demain' } })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    const submitted = await client.handle('PATCH', `${path}/${created.id}`, { status: 'IN_REVIEW', data: { mandate: true, contact: '+225 07 07 07 07 07' } }) as any;
    expect(submitted.status).toBe('IN_REVIEW');
    // Documents produits à l'envoi : rattachés à ce dossier par un lien enregistré, pas par leur nom.
    expect(tables['record_documents']?.filter(l => l.record_id === created.id).map(l => l.document_id).sort()).toEqual(['generated-pdf', 'library-docx', 'pack-pdf']);
    expect(tables['document_generation_jobs']?.[0]).toMatchObject({ trigger: 'SUBMISSION', document_ids: ['generated-pdf', 'pack-pdf', 'library-docx'] });
    const review = { businessId: bid, kind: 'formalizations', id: created.id, action: 'APPROVED', note: 'TEST revue - aucune validation réelle', source: 'https://www.cepici.gouv.ci/creation_entreprise' };
    await expect(staff.handle('POST', '/v2/admin/review', review)).rejects.toMatchObject({ code: 'HUMAN_VALIDATION_REQUIRED' });
    const approved = await staff.handle('POST', '/v2/admin/review', { ...review, nationalValidation: true }) as any;
    expect(approved.status).toBe('APPROVED');
    expect(approved.data.reviewedBy).toBe('Staff test');
    const evidence = { businessId: bid, id: created.id, action: 'DEPOSIT_REPORTED', documentId: docIds[0], reference: 'TEST-DEPOT-NON-OFFICIEL', date: '2026-11-03', authority: 'TEST autorité fictive', note: 'TEST uniquement', mandateConfirmed: true };
    await expect(client.handle('POST', '/v2/admin/dossier', evidence)).rejects.toMatchObject({ status: 403 });
    const deposited = await staff.handle('POST', '/v2/admin/dossier', evidence) as any;
    expect(deposited.status).toBe('DEPOSIT_REPORTED');
    const proof = await staff.handle('POST', '/v2/admin/dossier', { ...evidence, action: 'OFFICIAL_PROOF_RECORDED', reference: 'TEST-PREUVE-FICTIVE', authenticityConfirmed: true, source: 'https://www.cepici.gouv.ci/creation_entreprise' }) as any;
    expect(proof.status).toBe('OFFICIAL_PROOF_RECORDED');
    expect(proof.data.officialChecksum).toBe(checksum);
    const readBack = await client.handle('GET', `/v2/businesses/${bid}/workspace`, {}) as any;
    expect(readBack.records[0].data.officialReference).toBe('TEST-PREUVE-FICTIVE');
    expect(tables['audit']?.some(row => row.action === 'FORMALIZATION_OFFICIAL_PROOF_RECORDED')).toBe(true);
    expect(tables['notifications']?.length).toBeGreaterThan(0);
    await expect(client.handle('PATCH', `${path}/${created.id}`, { data: { manager: 'Changed' } })).rejects.toMatchObject({ code: 'IMMUTABLE' });
  });
  it('fills the documents as soon as the details and the ID card are in, then reuses them when the dossier is sent', async () => {
    const client = createEngine(database(false) as never, actor);
    const created = await client.handle('POST', path, { title: 'TEST préparation', data: { companyName: 'TEST', legalForm: 'SARL', activity: 'Conseil', address: 'Abidjan', identityDocumentId: docIds[0] } }) as any;
    const early = await client.handle('POST', `${path}/${created.id}/prepare-documents`, {}) as any;
    expect(early).toMatchObject({ ready: false, created: 0 });
    expect(tables['document_generation_jobs'] ?? []).toHaveLength(0);
    await client.handle('PATCH', `${path}/${created.id}`, { data: { manager: 'TEST dirigeant' } });
    const ready = await client.handle('POST', `${path}/${created.id}/prepare-documents`, {}) as any;
    expect(ready).toMatchObject({ ready: true, unchanged: false, created: 3 });
    expect(tables['document_generation_jobs']![0]).toMatchObject({ trigger: 'PREPARATION', state: 'COMPLETED' });
    expect(tables['record_documents']!.filter(l => l.record_id === created.id)).toHaveLength(3);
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