// In-memory database only: no client data or production writes.
import { beforeEach, describe, expect, it } from 'vitest';
import { createEngine } from '../one/engine.server';
import { forgetSwitches } from '../one/switches.server';
import { WA_DRAFT_KEY, startNative, type WaDraft } from '../one/whatsappNative';
type Row = Record<string, unknown>;
const businessId = '22222222-2222-4222-8222-222222222222';
const draftId = '11111111-1111-4111-8111-111111111111';
const actor = { id: 'test-client', name: 'Client fictif', email: 'fixture@example.invalid' };
let tables: Record<string, Row[]>;
let failClear = false;
function database(admin = false) {
  return {
    rpc: async (name: string) => ({ data: name === 'next_invoice_number' ? 1 : admin, error: null }),
    from(table: string) {
      let inserted: Row[] | undefined; let patch: Row | undefined; let embed = false;
      const filters: ((row: Row) => boolean)[] = [];
      const run = () => {
        const rows = (tables[table] ??= []);
        if (inserted) { const saved = inserted; inserted = undefined; if (saved.some(row => row['id'] && rows.some(r => r['id'] === row['id']))) return { data: [], error: { code: '23505', message: 'duplicate' } }; rows.push(...saved); return { data: saved, error: null }; }
        const selected = rows.filter(r => filters.every(f => f(r)));
        if (patch) { if (failClear && table === 'whatsapp_contacts') { failClear = false; return { data: [], error: { message: 'simulated clear failure' } }; } selected.forEach(r => Object.assign(r, patch)); }
        return { data: embed ? selected.map(r => ({ ...r, businesses: (tables['businesses'] ?? []).find(b => b['id'] === r['business_id']) })) : selected, error: null };
      };
      const query: any = {
        select: (columns = '') => { embed = columns.includes('businesses('); return query; }, order: () => query, limit: () => query, range: () => query,
        eq: (key: string, value: unknown) => { filters.push(r => key === 'answers' && typeof value === 'string' ? JSON.stringify(r[key]) === value : r[key] === value); return query; },
        neq: (key: string, value: unknown) => { filters.push(r => r[key] !== value); return query; },
        in: (key: string, values: unknown[]) => { filters.push(r => values.includes(r[key])); return query; },
        is: (key: string, value: unknown) => { filters.push(r => (r[key] ?? null) === value); return query; },
        insert: (rows: Row | Row[]) => { inserted = Array.isArray(rows) ? rows : [rows]; return query; },
        update: (value: Row) => { patch = value; return query; },
        single: async () => { const result = run(); return { data: result.data[0] ?? null, error: result.error }; },
        maybeSingle: async () => { const result = run(); return { data: result.data[0] ?? null, error: result.error }; },
        then: (resolve: (v: unknown) => void) => Promise.resolve(run()).then(resolve),
      };
      return query;
    },
  };
}
function stagedDraft(feature = 'invoices'): WaDraft {
  const d = startNative(feature, 'SN', { userId: actor.id, draftId, businesses: [{ id: businessId, name: 'Entreprise fictive', country: 'SN', legalForm: 'SARL', activity: 'Commerce', city: 'Dakar' }] }, Date.now());
  if (!d) throw new Error('Draft missing');
  return { ...d, phase: 'ready', businessId, businessName: 'Entreprise fictive', values: { title: 'Facture fictive', client: 'Client fictif', description: 'Articles', quantity: 3, unitPrice: 1500 } };
}
function setDraft(d: WaDraft) { tables['whatsapp_contacts'] = [{ wa_id: '0000000000', user_id: actor.id, opted_out_at: null, answers: { [WA_DRAFT_KEY]: JSON.stringify(d) } }]; }
beforeEach(() => {
  forgetSwitches(); failClear = false;
  tables = {
    businesses: [{ id: businessId, name: 'Entreprise fictive', country: 'SN', legal_form: 'SARL', activity: 'Commerce', city: 'Dakar' }],
    memberships: [{ user_id: actor.id, business_id: businessId, role: 'OWNER' }],
    records: [{ id: '33333333-3333-4333-8333-333333333333', business_id: businessId, kind: 'formalizations', status: 'OFFICIAL_PROOF_RECORDED' }],
    payments: [{ business_id: businessId, product: 'TPE', status: 'PAID', amount: 5000, created_at: new Date(Date.now() - 86400000).toISOString(), paid_at: new Date(Date.now() - 86400000).toISOString() }],
  };
  setDraft(stagedDraft());
});
describe('Confirmation WhatsApp par le moteur métier existant', () => {
  it('lit puis enregistre 4500 FCFA en brouillon et retrouve la facture dans le module', async () => {
    const engine = createEngine(database() as never, actor);
    const ready = await engine.handle('GET', '/v2/wa-drafts', {}) as WaDraft[];
    expect(ready[0]?.id).toBe(draftId);
    const result = await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true }) as { id: string; status: string; data: Row };
    expect(result.id).toBe(draftId); expect(result.status).toBe('DRAFT'); expect(result.data['amount']).toBe(4500); expect(result.data['taxStatus']).toBe('NOT_CONFIGURED');
    expect((tables['records'] ?? []).filter(r => r['id'] === draftId)).toHaveLength(1);
    expect(await engine.handle('GET', '/v2/wa-drafts', {})).toEqual([]);
    const back = await engine.handle('GET', `/v2/businesses/${businessId}/workspace`, {}) as { records: { id: string }[] };
    expect(back.records.some(r => r.id === draftId)).toBe(true);
  });
  it('refuse sans confirmation explicite, sans créer de facture', async () => {
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: false })).rejects.toMatchObject({ code: 'CONFIRMATION_REQUIRED' });
    expect((tables['records'] ?? []).filter(r => r['kind'] === 'invoices')).toHaveLength(0);
  });
  it('un autre compte ne lit ni ne confirme les réponses', async () => {
    const engine = createEngine(database() as never, { ...actor, id: 'other-client' });
    expect(await engine.handle('GET', '/v2/wa-drafts', {})).toEqual([]);
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'WA_DRAFT_UNAVAILABLE' });
  });
  it('refuse après retrait de l’accès à l’entreprise', async () => {
    tables['memberships'] = [];
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ status: 403 });
  });
  it('refuse la facture sans abonnement payé pour cette entreprise', async () => {
    tables['payments'] = [];
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'SUBSCRIPTION_REQUIRED' });
  });
  it('refuse si le pays de l’entreprise a changé', async () => {
    const b = tables['businesses']?.[0]; if (!b) throw new Error('Missing fixture'); b['country'] = 'CI';
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'COUNTRY_MISMATCH' });
  });
  it('après un échec de nettoyage, réessayer ne crée pas une deuxième facture', async () => {
    const engine = createEngine(database() as never, actor); failClear = true;
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ status: 500 });
    await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true });
    expect((tables['records'] ?? []).filter(r => r['kind'] === 'invoices')).toHaveLength(1);
  });
  it('STOP et expiration empêchent toute confirmation', async () => {
    const d = stagedDraft(); d.expiresAt = Date.now() - 1; setDraft(d);
    const engine = createEngine(database() as never, actor);
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'WA_DRAFT_UNAVAILABLE' });
    setDraft(stagedDraft()); const c = tables['whatsapp_contacts']?.[0]; if (!c) throw new Error('Missing fixture'); c['opted_out_at'] = new Date().toISOString();
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'WA_DRAFT_UNAVAILABLE' });
  });
  it('ajouter une entreprise déjà créée garde un profil DRAFT, sans preuve officielle inventée', async () => {
    const d = { ...stagedDraft('registered'), businessId: null, values: { name: 'Ajout fictif', legalForm: 'SARL', activity: 'Commerce', city: 'Dakar' } };
    setDraft(d);
    const engine = createEngine(database() as never, actor);
    const result = await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true }) as { id: string; status: string; initialIntent: string };
    expect(result.status).toBe('DRAFT'); expect(result.initialIntent).toBe('ALREADY_REGISTERED');
    expect((tables['records'] ?? []).filter(r => r['business_id'] === result.id && r['status'] === 'OFFICIAL_PROOF_RECORDED')).toHaveLength(0);
  });
});