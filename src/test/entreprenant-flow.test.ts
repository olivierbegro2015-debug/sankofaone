// CDC e-Entreprenant — entreprenant flow through the real engine, on an in-memory database (T01, T02, T03, T09, T10, T11, T14, T17).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine, sha } from '../one/engine.server';

vi.mock('../one/fiscal.server', () => ({ syncBusinessFiscal: vi.fn(async () => undefined) }));
let tables: Record<string, any[]>;
const content = new TextEncoder().encode('TEST ONLY - fictional certificate');
function database(admin: boolean) {
  return {
    rpc: async () => ({ data: admin, error: null }),
    storage: { from: () => ({ download: async () => ({ data: { arrayBuffer: async () => content.buffer }, error: null }) }) },
    from(table: string) {
      const filters: ((row: any) => boolean)[] = [];
      let update: any, inserted: any, upserted = false;
      const query: any = {
        select: () => query, order: () => query, limit: () => query, gte: (k: string, v: any) => { filters.push(r => r[k] >= v); return query; },
        eq: (k: string, v: unknown) => { filters.push(r => k.includes('.') ? r[k.split('.')[0]!]?.[k.split('.')[1]!] === v : r[k] === v); return query; },
        neq: (k: string, v: unknown) => { filters.push(r => r[k] !== v); return query; },
        in: (k: string, v: unknown[]) => { filters.push(r => v.includes(r[k])); return query; },
        is: (k: string, v: unknown) => { filters.push(r => (r[k] ?? null) === v); return query; },
        insert: (rows: any) => { inserted = (Array.isArray(rows) ? rows : [rows]).map(r => ({ id: r.id ?? crypto.randomUUID(), created_at: new Date().toISOString(), ...(table === 'partner_batch_items' ? { status: 'INVITED' } : {}), ...r })); return query; },
        upsert: (rows: any) => { inserted = Array.isArray(rows) ? rows : [rows]; upserted = true; return query; },
        update: (value: any) => { update = value; return query; },
        single: async () => ({ data: run()[0], error: null }),
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        then: (resolve: (value: unknown) => void) => Promise.resolve({ data: run(), error: null }).then(resolve),
      };
      const join = (row: any) => table === 'partner_batch_items' ? { ...row, partner_batches: tables['partner_batches']!.find(b => b.id === row.batch_id) } : table === 'memberships' ? { ...row, businesses: tables['businesses']!.find(b => b.id === row.business_id) } : row;
      function run() {
        tables[table] ??= [];
        if (inserted) { if (table === 'records') inserted.forEach((r: any) => { r.revision = 0; r.updated_at ??= new Date().toISOString(); }); if (!upserted || table !== 'funnel_events') tables[table]!.push(...inserted); const out = inserted; inserted = undefined; return out; }
        const rows = tables[table]!.filter(r => filters.every(f => f(join(r))));
        if (update) rows.forEach(r => Object.assign(r, update));
        return rows.map(join);
      }
      return query;
    },
  };
}
const partner = { id: 'p1', name: 'Coopérative test', email: 'p@example.com' };
const entrepreneur = { id: 'u1', name: 'Awa', email: 'awa@example.com' };
const staffActor = { id: 'admin', name: 'Staff test', email: 's@example.com' };
vi.mock('../one/documents.server', async orig => ({ ...(await orig() as object), generateEntreprenantSummary: vi.fn(async () => 'summary-doc') }));
const user = { id: 'u1', name: 'Awa', email: 'awa@example.com' };
const answers = { country: 'CI', activity: 'Vente de pagnes', solo: 'ALONE', revenue: 2_000_000, regulated: 'NO' };
beforeEach(() => { tables = { businesses: [], memberships: [], records: [], documents: [], partner_applications: [] }; });

describe('déclaration d’entreprenant (mode A)', () => {
  it('qualifie côté serveur, prépare, demande des consentements distincts et ne déclare jamais à la place de l’autorité', async () => {
    const u = createEngine(database(false) as never, user);
    const body = { name: 'Pagnes Awa', legalForm: 'ENTREPRENANT', country: 'CI', activity: 'Vente de pagnes', city: 'Abidjan' };
    await expect(u.handle('POST', '/v2/businesses', body)).rejects.toMatchObject({ code: 'QUALIFICATION_REQUIRED' });
    await expect(u.handle('POST', '/v2/businesses', { ...body, entreprenant: { ...answers, solo: 'PARTNERS' } })).rejects.toMatchObject({ code: 'ENTREPRENANT_NOT_APPLICABLE' }); // T02
    await expect(u.handle('POST', '/v2/businesses', { ...body, entreprenant: { ...answers, country: 'SN' } })).rejects.toMatchObject({ code: 'COUNTRY_MISMATCH' });
    const biz = await u.handle('POST', '/v2/businesses', { ...body, entreprenant: answers }) as any; // T01
    const rec = tables['records']!.find(r => r.business_id === biz.id)!;
    expect(rec).toMatchObject({ kind: 'formalizations', status: 'DRAFT', data: { origin: 'ENTREPRENANT_DECLARATION', legalForm: 'ENTREPRENANT', qualification: { outcome: 'POTENTIAL', ruleset: 'ENT-OHADA-2026-11-11.2' } } });
    await expect(u.handle('POST', `/v2/businesses/${biz.id}/formalizations`, { title: 'Autre', data: {} })).rejects.toMatchObject({ code: 'ENTREPRENANT_DOSSIER_EXISTS' }); // no duplicate
    // The server-written qualification cannot be overwritten from the browser.
    await expect(u.handle('PATCH', `/v2/businesses/${biz.id}/formalizations/${rec.id}`, { data: { qualification: { outcome: 'POTENTIAL' } } })).rejects.toMatchObject({ status: 400 });
    const doc = '33333333-3333-4333-8333-333333333333';
    tables['documents']!.push({ id: doc, business_id: biz.id, category: 'Identité', name: 'CNI.pdf', created_at: new Date().toISOString() });
    await u.handle('PATCH', `/v2/businesses/${biz.id}/formalizations/${rec.id}`, { data: { address: 'Adjamé, marché', manager: 'Awa Koné', identityDocumentId: doc } });
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await expect(u.handle('PATCH', `/v2/businesses/${biz.id}/formalizations/${rec.id}`, { status: 'IN_REVIEW', data: { mandate: true } })).rejects.toMatchObject({ code: 'CONFIRMATION_REQUIRED' });
    await expect(u.handle('POST', `/v2/businesses/${biz.id}/entreprenant/${rec.id}/redirect`, {})).rejects.toMatchObject({ code: 'NOT_READY' });
    // Décret ivoirien n° 2017-409, art. 2 : un téléphone personnel est exigé avant l'envoi.
    await expect(u.handle('PATCH', `/v2/businesses/${biz.id}/formalizations/${rec.id}`, { status: 'IN_REVIEW', data: { mandate: true, honourDeclaration: true, transmissionConsent: false } })).rejects.toMatchObject({ status: 409 });
    expect(rec.status).toBe('DRAFT');
    await u.handle('PATCH', `/v2/businesses/${biz.id}/formalizations/${rec.id}`, { data: { contact: '+225 07 01 02 03 04' } });
    tables['documents']!.push({ id: 'summary-doc', business_id: biz.id, category: 'Formalisation', checksum: 'c'.repeat(64) }); // récapitulatif simulé, déjà enregistré
    await u.handle('PATCH', `/v2/businesses/${biz.id}/formalizations/${rec.id}`, { status: 'IN_REVIEW', data: { mandate: true, honourDeclaration: true, transmissionConsent: false } });
    expect(rec.status).toBe('IN_REVIEW');
    expect(rec.data).toMatchObject({ summaryVersion: 'ENT-RECAP-1', transmissionConsent: false, transmissionConsentAt: null });
    expect(rec.data.summaryHash).toMatch(/^[0-9a-f]{64}$/);
    expect(fetchSpy).not.toHaveBeenCalled(); // T09: refused transmission → no external request
    expect(JSON.stringify(tables)).toContain('ENTREPRENANT_TRANSMISSION_CONSENT_REFUSED');
    expect(tables['payments'] ?? []).toEqual([]); // T17: the free declaration is never billed
    // Validation interne par l'équipe, puis redirection (mode A).
    rec.status = 'APPROVED';
    const first = await u.handle('POST', `/v2/businesses/${biz.id}/entreprenant/${rec.id}/redirect`, {}) as any;
    expect(first.url).toBe('https://cipme.ci/');
    const at = rec.data.redirectedAt;
    await u.handle('POST', `/v2/businesses/${biz.id}/entreprenant/${rec.id}/redirect`, {}); // T11: double click
    expect(rec).toMatchObject({ status: 'APPROVED', data: { redirectedAt: at } }); // T10: redirigé, pas déposé
    tables['documents']!.push({ id: 'gen', business_id: biz.id, category: 'Formalisation', name: 'Récapitulatif.pdf' });
    await expect(u.handle('POST', `/v2/businesses/${biz.id}/entreprenant/${rec.id}/receipt`, { documentId: 'gen' })).rejects.toMatchObject({ code: 'INVALID_EVIDENCE' });
    const receipt = '44444444-4444-4444-8444-444444444444';
    tables['documents']!.push({ id: receipt, business_id: biz.id, category: 'Juridique', name: 'Accusé.jpg' });
    await u.handle('POST', `/v2/businesses/${biz.id}/entreprenant/${rec.id}/receipt`, { documentId: receipt });
    expect(rec).toMatchObject({ status: 'APPROVED', data: { receiptDocumentId: receipt } }); // T14: reçu, non vérifié
    expect(rec.data.officialReference).toBeUndefined();
    fetchSpy.mockRestore();
  });

  it('T03 · activité réglementée : pas d’envoi sans l’autorisation', async () => {
    const u = createEngine(database(false) as never, user);
    const biz = await u.handle('POST', '/v2/businesses', { name: 'Taxi Awa', legalForm: 'ENTREPRENANT', country: 'CI', activity: 'Taxi', city: 'Abidjan', entreprenant: { ...answers, activity: 'Taxi', regulated: 'YES' } }) as any;
    const rec = tables['records']!.find(r => r.business_id === biz.id)!;
    expect(rec.data.qualification.outcome).toBe('REVIEW');
    const doc = '55555555-5555-4555-8555-555555555555';
    tables['documents']!.push({ id: doc, business_id: biz.id, category: 'Identité', name: 'CNI.pdf' });
    await u.handle('PATCH', `/v2/businesses/${biz.id}/formalizations/${rec.id}`, { data: { address: 'Yopougon', manager: 'Awa Koné', contact: '+225 05 06 07 08 09', identityDocumentId: doc } });
    await expect(u.handle('PATCH', `/v2/businesses/${biz.id}/formalizations/${rec.id}`, { status: 'IN_REVIEW', data: { mandate: true, honourDeclaration: true, transmissionConsent: true } })).rejects.toMatchObject({ code: 'INCOMPLETE_RECORD' });
  });
});
