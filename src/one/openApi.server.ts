// Sankofa One public API handler (/api/public/v1/*). Every call except /health and /openapi.json needs an API key;
// client data needs an active owner grant with the matching scope. Responses never include document contents,
// identity numbers or contact details.
import type { SupabaseClient } from '@supabase/supabase-js';
import { ApiError } from './engine.server';
import { API_VERSION, parseApiKey, type ApiScope } from './apiAccess';
import { openApiDocument } from './apiSpec';
import { clientWebhooks, hashKey } from './apiClients.server';
import { COUNTRIES } from './countries';
import { FORMALITIES } from './countryFormalities';
import { serviceLevel } from './serviceLevel';
import { PAYABLE, PLANS } from './payments';
import { simulate, QUESTIONS as SIM_QUESTIONS, type Answers as SimAnswers } from './simulator';
import { NATIONAL_CONFIGS, entreprenantEnabled, entreprenantOffered, entreprenantStatus, ENTREPRENANT_ORIGIN, qualifyEntreprenant, sanitizeAnswers } from './entrepreneurStatus';
import { documentStatus, officialDocumentIds } from './documentStatus';

type Row = any;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, X-Api-Key, Content-Type', 'Access-Control-Max-Age': '600' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Sankofa-Api-Version': API_VERSION, ...CORS } });
const fail = (status: number, code: string, message: string): never => { throw new ApiError(status, code, message); };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const countrySummary = (code: string) => {
  const c = COUNTRIES.find(x => x.code === code)!; const f = FORMALITIES[code]; const lvl = serviceLevel(code);
  return { code, name: c.name, currency: c.currency, ohada: c.ohada, serviceLevel: lvl.tier, desk: f?.desk ?? null, officialSource: f?.source ?? null, sourcesConfirmed: f?.confirmed ?? false, entreprenant: entreprenantOffered(code) ? (entreprenantEnabled(code) ? 'AVAILABLE' : 'NOT_CONFIGURED') : 'NOT_APPLICABLE' };
};

export function createPublicApi(db: SupabaseClient<any>, serverUrl: string) {
  const q = async (p: PromiseLike<{ data: any; error: any }>): Promise<any> => { const { data, error } = await p; if (error) { console.error('public api db', error.message); fail(500, 'INTERNAL_ERROR', 'Erreur interne.'); } return data; };
  const all = async (p: PromiseLike<{ data: any; error: any }>): Promise<any[]> => (await q(p)) ?? [];

  async function authenticate(request: Request): Promise<Row> {
    const header = request.headers.get('authorization') ?? '';
    const raw = header.toLowerCase().startsWith('bearer ') ? header.slice(7) : request.headers.get('x-api-key');
    const parsed = parseApiKey(raw);
    if (!parsed) fail(401, 'UNAUTHENTICATED', 'Clé d’API absente ou mal formée.');
    const client = await q(db.from('api_clients').select('*').eq('key_prefix', parsed!.prefix).maybeSingle());
    // Constant-shape comparison of SHA-256 hashes; the key itself is never stored.
    const given = await hashKey(String(raw).trim());
    if (!client || client.key_hash.length !== given.length || [...given].reduce((d, ch, i) => d | (ch.charCodeAt(0) ^ client.key_hash.charCodeAt(i)), 0) !== 0) fail(401, 'UNAUTHENTICATED', 'Clé d’API invalide.');
    if (client!.status !== 'ACTIVE') fail(401, 'REVOKED', 'Clé d’API révoquée.');
    return client!;
  }
  const need = (client: Row, scope: ApiScope) => { if (!(client.scopes as string[]).includes(scope)) fail(403, 'SCOPE_REQUIRED', `Autorisation « ${scope} » requise pour cette clé.`); };
  const countryAllowed = (client: Row, code: string) => !(client.countries as string[]).length || (client.countries as string[]).includes(code);
  const grantFor = async (client: Row, businessId: string, scope: ApiScope) => {
    if (!UUID.test(businessId)) fail(404, 'NOT_FOUND', 'Entreprise introuvable.');
    const g = await q(db.from('api_grants').select('*').eq('client_id', client.id).eq('business_id', businessId).is('revoked_at', null).maybeSingle());
    if (!g) fail(404, 'NOT_FOUND', 'Entreprise introuvable ou accès non autorisé par son dirigeant.');
    if (!(g!.scopes as string[]).includes(scope)) fail(403, 'GRANT_SCOPE_REQUIRED', 'Le dirigeant n’a pas autorisé cette information.');
    return g!;
  };
  const businessView = async (b: Row) => {
    const recs = await all(db.from('records').select('id, kind, status, data, updated_at').eq('business_id', b.id).eq('kind', 'formalizations'));
    return {
      id: b.id, name: b.name, country: b.country, legalForm: b.legal_form, city: b.city ?? null, createdAt: b.created_at,
      formalizations: recs.map(r => {
        const d = (r.data ?? {}) as Row; const proof = r.status === 'OFFICIAL_PROOF_RECORDED';
        return { id: r.id, status: r.status, legalForm: d.legalForm ?? null, updatedAt: r.updated_at, officialProof: proof ? { verified: true, reference: d.officialReference ?? null, date: d.officialDate ?? null, authority: d.depositAuthority ?? null } : { verified: false },
          ...(d.origin === ENTREPRENANT_ORIGIN ? { entreprenant: (({ sankofa, official, next }) => ({ sankofa, official, next }))(entreprenantStatus(r.status, d)) } : {}) };
      }),
      notice: 'Le statut SANKOFA ONE n’est pas un acte officiel ; seule une preuve vérifiée par l’équipe (officialProof.verified) atteste un enregistrement.',
    };
  };

  async function route(method: string, parts: string[], request: Request, client: Row | null): Promise<unknown> {
    let body: Row = {};
    if (method === 'POST') {
      // Bounded body: 64 KB is far above any legitimate request (no files ever pass through the API).
      const raw = await request.text();
      if (raw.length > 65_536) fail(413, 'PAYLOAD_TOO_LARGE', 'Corps de requête trop volumineux (64 Ko maximum).');
      try { body = JSON.parse(raw); } catch { fail(400, 'INVALID_JSON', 'Corps JSON invalide.'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'INVALID_JSON', 'Le corps doit être un objet JSON.');
    }
    if (!client) fail(401, 'UNAUTHENTICATED', 'Clé d’API requise.');
    const c = client!;
    const [a, b, d] = parts;
    if (a === 'countries' && method === 'GET') {
      need(c, 'catalog:read');
      if (!b) return { data: COUNTRIES.filter(x => countryAllowed(c, x.code)).map(x => countrySummary(x.code)) };
      const code = b.toUpperCase();
      if (!COUNTRIES.some(x => x.code === code) || !countryAllowed(c, code)) fail(404, 'NOT_FOUND', 'Pays introuvable.');
      const f = FORMALITIES[code]; const ent = NATIONAL_CONFIGS[code];
      return { data: { ...countrySummary(code), steps: f?.steps ?? [], documentsReceived: (f?.docs ?? []).map(x => ({ label: x.label, optional: Boolean(x.option) })), entreprenantRules: ent ? { authority: ent.authority, officialUrl: ent.officialUrl, receiptName: ent.receiptName, legalBasis: ent.legalBasis, uncertainties: ent.uncertainties, verifiedAt: ent.verifiedAt } : null } };
    }
    if (a === 'prices' && method === 'GET') {
      need(c, 'catalog:read');
      return { data: { currency: 'XOF', items: Object.entries(PAYABLE).map(([id, p]) => ({ id, amount: p.amount, label: p.label })), plans: PLANS.map(p => ({ id: p.id, amount: p.amount, spaces: p.spaces })), note: 'Frais officiels (guichet, greffe, impôts) non inclus.' } };
    }
    if (a === 'simulate' && method === 'POST') {
      need(c, 'catalog:read');
      const answers: SimAnswers = {};
      for (const qn of SIM_QUESTIONS) { const v = body[qn.id]; if (typeof v === 'string' && qn.a.some(([k]) => k === v)) (answers as Row)[qn.id] = v; }
      return { data: simulate(answers) };
    }
    if (a === 'entreprenant' && b === 'qualify' && method === 'POST') {
      need(c, 'catalog:read');
      const answers = sanitizeAnswers(body);
      if (!answers) fail(400, 'INVALID_INPUT', 'Les cinq réponses sont requises (country, activity, solo, revenue, regulated).');
      return { data: qualifyEntreprenant(answers!) };
    }
    if (a === 'businesses' && method === 'GET') {
      need(c, 'dossiers:read');
      if (!b) {
        const grants = await all(db.from('api_grants').select('business_id, scopes, created_at').eq('client_id', c.id).is('revoked_at', null));
        const rows = grants.length ? await all(db.from('businesses').select('id, name, country, legal_form, created_at').in('id', grants.map(g => g.business_id))) : [];
        return { data: rows.map(r => ({ id: r.id, name: r.name, country: r.country, legalForm: r.legal_form, grantedScopes: grants.find(g => g.business_id === r.id)?.scopes ?? [] })) };
      }
      if (!d) {
        await grantFor(c, b, 'dossiers:read');
        const biz = await q(db.from('businesses').select('*').eq('id', b).maybeSingle());
        if (!biz) fail(404, 'NOT_FOUND', 'Entreprise introuvable.');
        return { data: await businessView(biz!) };
      }
      if (d === 'documents') {
        need(c, 'documents:read');
        await grantFor(c, b, 'documents:read');
        const [docs, recs] = await Promise.all([all(db.from('documents').select('id, name, category, mime_type, size, created_at').eq('business_id', b).order('created_at', { ascending: false }).limit(500)), all(db.from('records').select('kind, status, data').eq('business_id', b))]);
        const official = officialDocumentIds(recs.map(r => ({ kind: r.kind, status: r.status, data: r.data ?? {} })));
        return { data: docs.map(x => ({ id: x.id, name: x.name, category: x.category, mimeType: x.mime_type, size: x.size, createdAt: x.created_at, legalStatus: documentStatus({ id: x.id, category: x.category, name: x.name }, official) })) };
      }
    }
    if (a === 'submissions') {
      const { partnerSubmissions } = await import('./apiSubmissions.server');
      return { data: await partnerSubmissions(db, c, method, b, body, serverUrl) };
    }
    if (a === 'webhooks') { need(c, 'webhooks:manage'); return { data: await clientWebhooks(db, c, method, b, body) }; }
    return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }

  return async function handle(request: Request): Promise<Response> {
    const method = request.method.toUpperCase();
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const path = new URL(request.url).pathname.replace(/^\/api\/public\/v1\/?/, '');
    const parts = path.split('/').filter(Boolean);
    if (parts[0] === 'health' && method === 'GET') return json(200, { ok: true, apiVersion: API_VERSION });
    if (parts[0] === 'openapi.json' && method === 'GET') return json(200, openApiDocument(serverUrl));
    let client: Row | null = null; let status = 200;
    try {
      if (!['GET', 'POST', 'DELETE'].includes(method)) fail(405, 'METHOD_NOT_ALLOWED', 'Méthode non prise en charge.');
      client = await authenticate(request);
      const result = await route(method, parts, request, client);
      return json(200, result);
    } catch (e) {
      const err = e instanceof ApiError ? e : null;
      if (!err) console.error('public api', (e as Error).message);
      status = err?.status ?? 500;
      return json(status, { error: { code: err?.code ?? 'INTERNAL_ERROR', message: err?.message ?? 'Erreur interne.' } });
    } finally {
      if (client) {
        const routeName = parts.map(p => UUID.test(p) ? '{id}' : p).join('/').slice(0, 120);
        await db.from('api_request_log').insert({ client_id: client.id, method, route: routeName, status }).then(() => undefined, () => undefined);
        await db.from('api_clients').update({ last_used_at: new Date().toISOString() }).eq('id', client.id).then(() => undefined, () => undefined);
      }
    }
  };
}
