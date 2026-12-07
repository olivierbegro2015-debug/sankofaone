// SANKOFA ONE API end to end on an in-memory database: key issued by an admin, owner consent, scopes, revocation,
// signed webhooks. Uses the real engine, admin module and public handler.
import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine } from '../one/engine.server';
import { createPublicApi } from '../one/openApi.server';
import { runWebhooks } from '../one/apiClients.server';

vi.mock('../one/fiscal.server', () => ({ syncBusinessFiscal: vi.fn(async () => undefined) }));
let tables: Record<string, any[]>;
let seq = 0;
function database(admin: boolean) {
  return {
    rpc: async () => ({ data: admin, error: null }),
    from(table: string) {
      const filters: ((row: any) => boolean)[] = [];
      let update: any, inserted: any, remove = false;
      const query: any = {
        select: () => query, order: () => query, limit: () => query,
        eq: (k: string, v: unknown) => { filters.push(r => k.includes('.') ? r[k.split('.')[0]!]?.[k.split('.')[1]!] === v : r[k] === v); return query; },
        neq: (k: string, v: unknown) => { filters.push(r => r[k] !== v); return query; },
        in: (k: string, v: unknown[]) => { filters.push(r => v.includes(r[k])); return query; },
        is: (k: string, v: unknown) => { filters.push(r => (r[k] ?? null) === v); return query; },
        gt: (k: string, v: any) => { filters.push(r => r[k] > v); return query; },
        lt: (k: string, v: any) => { filters.push(r => r[k] < v); return query; },
        lte: (k: string, v: any) => { filters.push(r => r[k] <= v); return query; },
        insert: (rows: any) => { inserted = (Array.isArray(rows) ? rows : [rows]).map(r => ({ id: r.id ?? crypto.randomUUID(), created_at: new Date().toISOString(), ...(table === 'api_clients' ? { status: 'ACTIVE' } : {}), ...(table === 'api_webhooks' ? { status: 'ACTIVE', failures: 0 } : {}), ...(table === 'api_webhook_deliveries' ? { status: 'PENDING', attempts: 0, next_attempt_at: new Date(0).toISOString() } : {}), ...(table === 'audit' ? { seq: ++seq } : {}), ...r })); return query; },
        update: (value: any) => { update = value; return query; },
        delete: () => { remove = true; return query; },
        single: async () => ({ data: run()[0], error: null }),
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        then: (resolve: (value: unknown) => void, reject?: (e: unknown) => void) => Promise.resolve({ data: run(), error: null }).then(resolve, reject),
      };
      const join = (row: any) => table === 'memberships' ? { ...row, businesses: tables['businesses']!.find(b => b.id === row.business_id) } : row;
      function run() {
        tables[table] ??= [];
        if (inserted) { if (table === 'api_webhook_deliveries' && inserted.some((r: any) => tables[table]!.some(x => x.webhook_id === r.webhook_id && x.audit_seq === r.audit_seq))) { inserted = undefined; return []; } tables[table]!.push(...inserted); const out = inserted; inserted = undefined; return out; }
        const rows = tables[table]!.filter(r => filters.every(f => f(join(r))));
        if (remove) { tables[table] = tables[table]!.filter(r => !rows.includes(r)); return rows; }
        if (update) rows.forEach(r => Object.assign(r, update));
        return rows.map(join);
      }
      return query;
    },
  };
}
const BIZ = '11111111-1111-4111-8111-111111111111';
const owner = { id: 'owner-1', name: 'Awa', email: 'awa@example.com' };
const staff = { id: 'admin-1', name: 'Staff', email: 's@example.com' };
beforeEach(() => {
  seq = 0;
  tables = {
    businesses: [{ id: BIZ, name: 'Pagnes Awa', country: 'CI', legal_form: 'SARLU', city: 'Abidjan', activity: 'Vente', status: 'ACTIVE', public_phone: '+225 0700000000', created_at: '2026-11-01T00:00:00Z' }],
    memberships: [{ user_id: owner.id, business_id: BIZ, role: 'OWNER' }],
    records: [{ id: '22222222-2222-4222-8222-222222222222', business_id: BIZ, kind: 'formalizations', status: 'IN_REVIEW', title: 'Création', data: { legalForm: 'SARLU', contact: '+225 0102030405', idNumber: 'C0123456' }, updated_at: '2026-11-02T00:00:00Z', revision: 1 }],
    documents: [{ id: '33333333-3333-4333-8333-333333333333', business_id: BIZ, name: 'CNI.pdf', category: 'Identité', mime_type: 'application/pdf', size: 10, created_at: '2026-11-02T00:00:00Z' }],
    audit: [], admin_scopes: [{ user_id: staff.id, scope: 'ALL' }], partner_applications: [],
  };
});
const api = () => createPublicApi(database(false) as never, 'https://sankofaone.lovable.app');
const call = (key: string | null, method: string, path: string, body?: unknown) => api()(new Request(`https://sankofaone.lovable.app/api/public/v1${path}`, { method, headers: { ...(key ? { Authorization: `Bearer ${key}` } : {}), 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }));

async function issueKey(scopes: string[], extra: Record<string, unknown> = {}) {
  const admin = createEngine(database(true) as never, staff);
  return await admin.handle('POST', '/v2/admin/api-clients', { name: 'Banque test', family: 'FINANCE', scopes, agreementReference: 'CONV-2026-01', ...extra }) as { client: { publicId: string; id: string }; apiKey: string };
}

describe('API SANKOFA ONE pour les applications partenaires', () => {
  it('exige une clé, applique les autorisations et l’accord du dirigeant, puis le retrait', async () => {
    expect((await call(null, 'GET', '/health')).status).toBe(200);
    expect((await call(null, 'GET', '/countries')).status).toBe(401);
    // Lire des données clients sans convention signée est refusé.
    const admin = createEngine(database(true) as never, staff);
    await expect(admin.handle('POST', '/v2/admin/api-clients', { name: 'X', family: 'FINANCE', scopes: ['dossiers:read'] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    const { client, apiKey } = await issueKey(['catalog:read', 'dossiers:read', 'documents:read', 'webhooks:manage']);
    expect(tables['api_clients']![0].key_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(tables['api_clients'])).not.toContain(apiKey); // la clé n'est jamais stockée
    expect((await call(apiKey.slice(0, -1) + (apiKey.endsWith('a') ? 'b' : 'a'), 'GET', '/countries')).status).toBe(401);

    const countries = await (await call(apiKey, 'GET', '/countries')).json() as any;
    expect(countries.data).toHaveLength(54);
    const ci = await (await call(apiKey, 'GET', '/countries/CI')).json() as any;
    expect(ci.data.entreprenantRules.officialUrl).toBe('https://cipme.ci/');
    const qualify = await (await call(apiKey, 'POST', '/entreprenant/qualify', { country: 'CI', activity: 'Vente de pagnes', solo: 'ALONE', revenue: 2_000_000, regulated: 'NO' })).json() as any;
    expect(qualify.data.outcome).toBe('POTENTIAL');

    // Sans accord du dirigeant : rien n'est lisible.
    expect((await call(apiKey, 'GET', `/businesses/${BIZ}`)).status).toBe(404);
    const ownerEngine = createEngine(database(false) as never, owner);
    await expect(ownerEngine.handle('POST', `/v2/businesses/${BIZ}/api-grants`, { app: client.publicId, scopes: ['dossiers:read'] })).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' });
    const preview = await ownerEngine.handle('GET', `/v2/businesses/${BIZ}/api-grants/preview/${client.publicId}`, undefined) as any;
    expect(preview).toMatchObject({ name: 'Banque test', scopes: ['dossiers:read', 'documents:read'], countryAllowed: true });
    const grant = await ownerEngine.handle('POST', `/v2/businesses/${BIZ}/api-grants`, { app: client.publicId, scopes: ['dossiers:read'], consent: true }) as any;
    expect(tables['audit']!.map(a => a.action)).toContain('API_GRANT_GIVEN');

    const biz = await call(apiKey, 'GET', `/businesses/${BIZ}`);
    expect(biz.status).toBe(200);
    const view = await biz.json() as any;
    expect(view.data.formalizations[0]).toMatchObject({ status: 'IN_REVIEW', officialProof: { verified: false } });
    expect(JSON.stringify(view)).not.toMatch(/0102030405|C0123456|0700000000/); // ni contact, ni numéro d'identité
    // Le dirigeant n'a pas partagé les documents.
    expect((await call(apiKey, 'GET', `/businesses/${BIZ}/documents`)).status).toBe(403);

    // Un autre dirigeant ne peut pas retirer ni donner l'accès ; le dirigeant retire : plus rien n'est lisible.
    const stranger = createEngine(database(false) as never, { id: 'other', name: 'X', email: 'x@example.com' });
    await expect(stranger.handle('DELETE', `/v2/businesses/${BIZ}/api-grants/${grant.id}`, undefined)).rejects.toMatchObject({ status: 403 });
    await ownerEngine.handle('DELETE', `/v2/businesses/${BIZ}/api-grants/${grant.id}`, undefined);
    expect((await call(apiKey, 'GET', `/businesses/${BIZ}`)).status).toBe(404);

    // Révocation de la clé par l'équipe.
    await admin.handle('POST', `/v2/admin/api-clients/${client.id}`, { action: 'revoke' });
    expect((await call(apiKey, 'GET', '/countries')).status).toBe(401);
  });

  it('refuse une clé sans l’autorisation demandée et un pays non ouvert', async () => {
    const { client, apiKey } = await issueKey(['catalog:read'], { countries: ['SN'] });
    expect((await call(apiKey, 'GET', '/businesses')).status).toBe(403);
    expect((await call(apiKey, 'GET', '/countries/CI')).status).toBe(404);
    const owner2 = createEngine(database(false) as never, owner);
    const p = await owner2.handle('GET', `/v2/businesses/${BIZ}/api-grants/preview/${client.publicId}`, undefined) as any;
    expect(p.countryAllowed).toBe(false);
  });

  it('envoie des alertes signées, seulement pour les entreprises autorisées', async () => {
    const { client, apiKey } = await issueKey(['dossiers:read', 'webhooks:manage']);
    expect((await call(apiKey, 'POST', '/webhooks', { url: 'http://hooks.example.com/x', events: ['dossier.updated'] })).status).toBe(400);
    const hook = await (await call(apiKey, 'POST', '/webhooks', { url: 'https://hooks.example.com/sankofa', events: ['dossier.updated', 'grant.revoked', 'document.created'] })).json() as any;
    expect(hook.data.events).toEqual(['dossier.updated', 'grant.revoked']); // document.created exige documents:read
    const secret = hook.data.secret as string;
    tables['audit']!.push({ seq: ++seq, business_id: BIZ, action: 'records_UPDATE_COMMITTED', target_id: 'r1', created_at: new Date(Date.now() - 60_000).toISOString() });
    const sent: { url: string; headers: Record<string, string>; body: string }[] = [];
    const fetcher = (async (url: string, init: any) => { if (url.startsWith('https://cloudflare-dns.com/')) return Response.json({ Answer: url.endsWith('type=A') ? [{ type: 1, data: '93.184.215.14' }] : [] }); sent.push({ url, headers: init.headers, body: init.body }); return new Response('ok'); }) as never;
    expect(await runWebhooks(database(false) as never, fetcher)).toMatchObject({ delivered: 0 }); // aucun accord : rien n'est envoyé
    const ownerEngine = createEngine(database(false) as never, owner);
    const grant = await ownerEngine.handle('POST', `/v2/businesses/${BIZ}/api-grants`, { app: client.publicId, scopes: ['dossiers:read'], consent: true }) as any;
    tables['audit']!.push({ seq: ++seq, business_id: BIZ, action: 'records_UPDATE_COMMITTED', target_id: 'r2', created_at: new Date(Date.now() + 1000).toISOString() });
    await runWebhooks(database(false) as never, fetcher);
    expect(sent).toHaveLength(1);
    const body = JSON.parse(sent[0]!.body);
    expect(body).toMatchObject({ event: 'dossier.updated', businessId: BIZ, targetId: 'r2' });
    const h = sent[0]!.headers;
    expect(h['X-Sankofa-Signature']).toBe('v1=' + createHmac('sha256', secret).update(`${h['X-Sankofa-Timestamp']}.${sent[0]!.body}`).digest('hex'));
    await runWebhooks(database(false) as never, fetcher);
    expect(sent).toHaveLength(1); // pas de doublon
    await ownerEngine.handle('DELETE', `/v2/businesses/${BIZ}/api-grants/${grant.id}`, undefined);
    tables['audit']!.push({ seq: ++seq, business_id: BIZ, action: 'records_UPDATE_COMMITTED', target_id: 'r3', created_at: new Date(Date.now() + 2000).toISOString() });
    await runWebhooks(database(false) as never, fetcher);
    expect(sent.map(s => JSON.parse(s.body).event)).toEqual(['dossier.updated', 'grant.revoked']); // après retrait : seulement l'avis de retrait
  });

  it('refuse de livrer une alerte vers une adresse qui pointe sur un réseau interne', async () => {
    const { hostIsPublic } = await import('../one/apiClients.server');
    const dns = (ip: string) => (async (url: string) => Response.json({ Answer: url.endsWith('type=A') ? [{ type: 1, data: ip }] : [] })) as never;
    expect(await hostIsPublic('hooks.example.com', dns('93.184.215.14'))).toBe(true);
    expect(await hostIsPublic('hooks.example.com', dns('10.0.0.5'))).toBe(false);
    expect(await hostIsPublic('hooks.example.com', dns('169.254.169.254'))).toBe(false);
    expect(await hostIsPublic('hooks.example.com', dns('127.0.0.1'))).toBe(false);
    expect(await hostIsPublic('nowhere.example.com', (async () => Response.json({})) as never)).toBe(false);
  });
});

describe('Liaison guidée Legalis Africa (e-DFE)', () => {
  const setup = (body: Record<string, unknown>) => createEngine(database(true) as never, staff).handle('POST', '/v2/admin/api-clients/legalis-setup', body) as Promise<any>;
  it('enregistre le même propriétaire au lieu d’une convention', async () => {
    const r = await setup({});
    expect(tables['api_clients']!.find(c => c.id === r.client.id).agreement_reference).toMatch(/Même propriétaire/);
  });
  it('crée une seule clé active, ne garde que son empreinte, et active les alertes équipe', async () => {
    tables['api_clients'] = [];
    const r = await setup({ teamAlerts: true });
    expect(r.apiKey).toMatch(/^sk1_/);
    expect(r.client.scopes).toEqual(['catalog:read', 'dossiers:read', 'documents:read', 'webhooks:manage', 'leads:write', 'dossiers:write']);
    const row = tables['api_clients']!.find(c => c.id === r.client.id);
    expect(row.team_alerts).toBe(true);
    expect(JSON.stringify(row)).not.toContain(r.apiKey);
    await expect(setup({ agreementReference: 'CONV-LEGALIS-02' })).rejects.toMatchObject({ code: 'ALREADY_EXISTS' });
  });
  it('refuse une adresse de réception non sécurisée', async () => {
    await expect(setup({ agreementReference: 'CONV-LEGALIS-01', webhookUrl: 'http://edfe.example.com/hook' })).rejects.toMatchObject({ code: 'INVALID_URL' });
  });
});
