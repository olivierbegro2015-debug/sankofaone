// Partner applications send prospects and dossiers: explicit consent, strict validation, journal, and the person
// alone decides; nothing is ever filed automatically. Real engine + public handler on an in-memory database.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine } from '../one/engine.server';
import { createPublicApi } from '../one/openApi.server';
import { expireSubmissions } from '../one/apiSubmissions.server';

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
        insert: (rows: any) => { inserted = (Array.isArray(rows) ? rows : [rows]).map(r => ({ id: r.id ?? crypto.randomUUID(), created_at: new Date().toISOString(), ...(table === 'api_clients' ? { status: 'ACTIVE' } : {}), ...(table === 'api_webhooks' ? { status: 'ACTIVE', failures: 0 } : {}), ...(table === 'api_webhook_deliveries' ? { status: 'PENDING', attempts: 0, next_attempt_at: new Date(0).toISOString() } : {}), ...(table === 'audit' ? { seq: ++seq } : {}), ...(table === 'api_submissions' ? { status: 'RECEIVED', progress_shared: false } : {}), ...r })); return query; },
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
const staff = { id: 'admin-1', name: 'Staff', email: 's@example.com' };
const person = { id: 'awa-1', name: 'Awa', email: 'awa.kone@example.com' };
beforeEach(() => { seq = 0; tables = { businesses: [], memberships: [], records: [], documents: [], audit: [], admin_scopes: [{ user_id: staff.id, scope: 'ALL' }], partner_applications: [] }; });
const api = () => createPublicApi(database(false) as never, 'https://sankofaone.lovable.app');
const call = (key: string, method: string, path: string, body?: unknown) => api()(new Request(`https://sankofaone.lovable.app/api/public/v1${path}`, { method, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }));
async function issueKey(scopes: string[], extra: Record<string, unknown> = {}) {
  const admin = createEngine(database(true) as never, staff);
  return await admin.handle('POST', '/v2/admin/api-clients', { name: 'Microfinance test', family: 'FINANCE', scopes, agreementReference: 'CONV-2026-07', ...extra }) as { client: { publicId: string; id: string }; apiKey: string };
}
const consent = () => ({ given: true, textVersion: 'mf-2026-11', collectedAt: new Date(Date.now() - 3600_000).toISOString(), method: 'WEB_FORM', evidenceRef: 'form/8841' });
const dossier = (ref = 'DOS-1') => ({ kind: 'DOSSIER', externalRef: ref, country: 'CI', person: { firstName: 'Awa', lastName: 'Koné', phone: '+2250707070707' }, activity: 'Vente de pagnes', city: 'Abidjan', intent: 'ALREADY_OPERATING', dossier: { companyName: 'Pagnes Awa', legalForm: 'SARLU', capital: '100000' }, consent: consent() });
const tokenOf = (url: string) => url.split('/reprise/')[1]!;

describe('Envoi de prospects et de dossiers par une application partenaire', () => {
  it('exige la convention signée et l’autorisation d’envoi', async () => {
    const admin = createEngine(database(true) as never, staff);
    await expect(admin.handle('POST', '/v2/admin/api-clients', { name: 'X', family: 'PARTNER', scopes: ['leads:write'] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    const { apiKey } = await issueKey(['catalog:read']);
    expect((await call(apiKey, 'POST', '/submissions', dossier())).status).toBe(403);
    const lead = await issueKey(['leads:write']);
    expect((await call(lead.apiKey, 'POST', '/submissions', dossier())).status).toBe(403); // un dossier exige dossiers:write
  });

  it('refuse un envoi sans consentement explicite, avec une pièce d’identité ou des données invalides', async () => {
    const { apiKey } = await issueKey(['dossiers:write']);
    const noConsent = { ...dossier(), consent: { ...consent(), given: false } };
    expect((await call(apiKey, 'POST', '/submissions', noConsent)).status).toBe(422);
    const withId = { ...dossier(), person: { ...dossier().person, idNumber: 'C0123456' } };
    const r = await call(apiKey, 'POST', '/submissions', withId);
    expect(r.status).toBe(422);
    expect((await r.json() as any).error.message).toContain('person.idNumber');
    expect((await call(apiKey, 'POST', '/submissions', { ...dossier(), mandate: true })).status).toBe(422); // aucune décision de dépôt
    expect((await call(apiKey, 'POST', '/submissions', { ...dossier(), person: { firstName: 'Awa', lastName: 'Koné', phone: '0707' } })).status).toBe(422);
    const old = { ...dossier(), consent: { ...consent(), collectedAt: new Date(Date.now() - 31 * 864e5).toISOString() } };
    expect((await call(apiKey, 'POST', '/submissions', old)).status).toBe(422);
    expect(tables['api_submissions'] ?? []).toHaveLength(0);
    expect(tables['api_request_log']!.map(l => l.status)).toEqual([422, 422, 422, 422, 422]); // chaque appel est journalisé
  });

  it('ne crée rien avant l’accord de la personne, puis un brouillon jamais déposé automatiquement', async () => {
    const { client, apiKey } = await issueKey(['dossiers:write', 'dossiers:read']);
    const res = await call(apiKey, 'POST', '/submissions', dossier());
    expect(res.status).toBe(200);
    const sent = (await res.json() as any).data;
    expect(sent).toMatchObject({ status: 'RECEIVED', kind: 'DOSSIER' });
    expect(sent.claimUrl).toMatch(/^https:\/\/sankofaone\.lovable\.app\/reprise\/[A-Za-z0-9_-]{43}$/);
    expect(tables['businesses']).toHaveLength(0); // rien dans SANKOFA ONE avant l'accord
    expect(JSON.stringify(tables['api_submissions'])).not.toContain(tokenOf(sent.claimUrl)); // le lien n'est stocké que haché
    expect((await call(apiKey, 'POST', '/submissions', dossier())).status).toBe(409); // même référence refusée

    const engine = createEngine(database(false) as never, person);
    const token = tokenOf(sent.claimUrl);
    await expect(engine.handle('POST', '/v2/api-submissions/accept', { token, contact: '+2250707070707' })).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' });
    await expect(engine.handle('POST', '/v2/api-submissions/accept', { token, consent: true, contact: '+2250101010101' })).rejects.toMatchObject({ code: 'CONTACT_MISMATCH' });
    const ok = await engine.handle('POST', '/v2/api-submissions/accept', { token, consent: true, contact: '+225 07 07 07 07 07', shareProgress: true }) as any;
    expect(ok).toMatchObject({ kind: 'DOSSIER', progressShared: true });
    expect(tables['businesses']![0]).toMatchObject({ name: 'Pagnes Awa', country: 'CI', status: 'DRAFT', onboarding_channel: 'partner' });
    expect(tables['memberships']![0]).toMatchObject({ user_id: person.id, role: 'OWNER' });
    expect(tables['records']![0]).toMatchObject({ kind: 'formalizations', status: 'DRAFT' });
    expect(tables['records']![0].data.mandate).toBeUndefined(); // la personne confirme elle-même avant tout envoi
    const sub = tables['api_submissions']![0];
    expect(sub).toMatchObject({ status: 'ACCEPTED', payload: null, user_id: person.id });
    expect(tables['audit']!.map(a => a.action)).toEqual(expect.arrayContaining(['BUSINESS_CREATED_DRAFT', 'API_SUBMISSION_ACCEPTED', 'API_GRANT_GIVEN']));
    expect(tables['api_submission_events']!.map(e => e.event)).toEqual(['RECEIVED', 'REJECTED_INPUT', 'ACCEPTED', 'PROGRESS_SHARED']);
    await expect(engine.handle('POST', '/v2/api-submissions/accept', { token, consent: true, contact: '+2250707070707' })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    const status = (await (await call(apiKey, 'GET', `/submissions/${sub.id}`)).json() as any).data;
    expect(status).toMatchObject({ status: 'ACCEPTED', businessId: ok.businessId });
    expect(JSON.stringify(status)).not.toMatch(/Awa|0707070707/); // statut seulement
    expect(client.publicId).toMatch(/^app_/);
  });

  it('bloque après 5 contacts erronés, efface au refus, au retrait et à l’expiration', async () => {
    const { apiKey } = await issueKey(['leads:write']);
    const lead = (ref: string) => ({ kind: 'LEAD', externalRef: ref, country: 'SN', person: { firstName: 'Moussa', lastName: 'Diop', email: 'moussa@example.com' }, activity: 'Couture', city: 'Dakar', consent: consent() });
    const a = (await (await call(apiKey, 'POST', '/submissions', lead('L-1'))).json() as any).data;
    const engine = createEngine(database(false) as never, person);
    for (let i = 0; i < 5; i++) await expect(engine.handle('POST', '/v2/api-submissions/accept', { token: tokenOf(a.claimUrl), consent: true, contact: 'other@example.com' })).rejects.toMatchObject({ code: 'CONTACT_MISMATCH' });
    await expect(engine.handle('POST', '/v2/api-submissions/accept', { token: tokenOf(a.claimUrl), consent: true, contact: 'moussa@example.com' })).rejects.toMatchObject({ code: 'LOCKED' });

    const b = (await (await call(apiKey, 'POST', '/submissions', lead('L-2'))).json() as any).data;
    const accepted = await createEngine(database(false) as never, { id: 'm-1', name: 'Moussa', email: 'moussa@example.com' }).handle('POST', '/v2/api-submissions/accept', { token: tokenOf(b.claimUrl), consent: true }) as any;
    expect(accepted).toMatchObject({ kind: 'LEAD', country: 'SN', activity: 'Couture' }); // e-mail du compte = e-mail transmis
    expect(tables['businesses']).toHaveLength(0); // un prospect ne crée pas d'entreprise : la personne suit le parcours normal

    const c = (await (await call(apiKey, 'POST', '/submissions', lead('L-3'))).json() as any).data;
    expect((await call(apiKey, 'DELETE', `/submissions/${c.id}`)).status).toBe(200);
    expect(tables['api_submissions']!.find(s => s.id === c.id)).toMatchObject({ status: 'WITHDRAWN', payload: null });

    const d = (await (await call(apiKey, 'POST', '/submissions', lead('L-4'))).json() as any).data;
    tables['api_submissions']!.find(s => s.id === d.id).expires_at = new Date(Date.now() - 1000).toISOString();
    expect(await expireSubmissions(database(false) as never)).toEqual({ expired: 1 });
    expect(tables['api_submissions']!.find(s => s.id === d.id)).toMatchObject({ status: 'EXPIRED', payload: null });
  });
});
