// Sankofa One API administration (global admins), owner grants and signed webhook delivery.
// Called by the engine after it has checked the caller (admin role or business owner); service-role tables only.
import type { SupabaseClient } from '@supabase/supabase-js';
import { ApiError, sha } from './engine.server';
import { AGREEMENT_SCOPES, API_FAMILIES, GRANTABLE_SCOPES, PUBLIC_ID_RE, WEBHOOK_EVENTS, WEBHOOK_MAX_ATTEMPTS, eventForAction, retryDelayMs, sanitizeScopes, signWebhook, webhookUrlError, isNonPublicIp, type WebhookEvent } from './apiAccess';
import { COUNTRIES } from './countries';

type Row = any;
type Db = SupabaseClient<any>;
const fail = (status: number, code: string, message: string): never => { throw new ApiError(status, code, message); };
const q = async (p: PromiseLike<{ data: any; error: any }>): Promise<any> => { const { data, error } = await p; if (error) { console.error('api db', error.message); fail(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.'); } return data; };
const all = async (p: PromiseLike<{ data: any; error: any }>): Promise<any[]> => (await q(p)) ?? [];
const now = () => new Date().toISOString();
const ALNUM = 'abcdefghijklmnopqrstuvwxyz0123456789';
const randomChars = (n: number, alphabet = ALNUM) => { const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => alphabet[x % alphabet.length]).join(''); };
const randomSecret = (n = 48) => randomChars(n, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789');
export const hashKey = (key: string) => sha(key);
export const LEGALIS_SAME_OWNER = 'Même propriétaire : Sankofa One et Legalis Africa (Olivier BEGRO)';
export const LEGALIS_APP_NAME = 'Legalis Africa (e-DFE)';
export const LEGALIS_SCOPES = ['catalog:read', 'dossiers:read', 'documents:read', 'webhooks:manage', 'leads:write', 'dossiers:write'] as const;

export const toClient = (r: Row) => ({ id: r.id, publicId: r.public_id, name: r.name, family: r.family, contactEmail: r.contact_email ?? '', countries: r.countries ?? [], scopes: r.scopes ?? [], keyPrefix: r.key_prefix, agreementReference: r.agreement_reference ?? '', status: r.status, createdAt: r.created_at, lastUsedAt: r.last_used_at ?? null, revokedAt: r.revoked_at ?? null });

/** Resolves the webhook host (DNS over HTTPS) right before delivery and refuses any non-public address (DNS rebinding). */
export async function hostIsPublic(hostname: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  const answers: string[] = [];
  for (const type of ['A', 'AAAA']) {
    try {
      const res = await fetcher(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=${type}`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(4000) });
      if (!res.ok) return false;
      const j = await res.json() as { Answer?: { type: number; data: string }[] };
      for (const a of j.Answer ?? []) if (a.type === 1 || a.type === 28) answers.push(a.data);
    } catch { return false; }
  }
  return answers.length > 0 && answers.every(ip => !isNonPublicIp(ip));
}

/** Admin: list, create (key shown once) and revoke API clients. */
export async function adminApiClients(db: Db, actorId: string, method: string, id: string | undefined, body: Row) {
  if (method === 'GET' && !id) {
    const rows = await all(db.from('api_clients').select('*').order('created_at', { ascending: false }).limit(200));
    const ids = rows.map(r => r.id);
    const grants = ids.length ? await all(db.from('api_grants').select('client_id').in('client_id', ids).is('revoked_at', null)) : [];
    const hooks = ids.length ? await all(db.from('api_webhooks').select('client_id').in('client_id', ids).eq('status', 'ACTIVE')) : [];
    const { submissionCounts } = await import('./apiSubmissions.server');
    const subs = await submissionCounts(db, ids);
    return rows.map(r => ({ ...toClient(r), grants: grants.filter(g => g.client_id === r.id).length, webhooks: hooks.filter(h => h.client_id === r.id).length, submissions: subs[r.id] ?? {} }));
  }
  if (method === 'POST' && id === 'legalis-setup') {
    // Guided Legalis Africa (e-DFE) link: fixed name, family and scopes; key and signing secret returned once, never stored in clear.
    // Sankofa One and Legalis Africa share one owner: no convention between them, recorded as such.
    const agreement = LEGALIS_SAME_OWNER;
    const contact = String(body.contactEmail ?? '').trim();
    if (contact && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact)) fail(400, 'INVALID_INPUT', 'E-mail de contact invalide.');
    const url = String(body.webhookUrl ?? '').trim();
    if (url) { const err = webhookUrlError(url); if (err) fail(400, 'INVALID_URL', err); }
    const existing = await all(db.from('api_clients').select('id').eq('name', LEGALIS_APP_NAME).eq('status', 'ACTIVE'));
    if (existing.length) fail(409, 'ALREADY_EXISTS', 'Une clé Legalis Africa est déjà active : révoque-la d’abord pour en créer une nouvelle.');
    const prefix = randomChars(8);
    const key = `sk1_${prefix}_${randomSecret(48)}`;
    const row = await q(db.from('api_clients').insert({ public_id: `app_${randomChars(10)}`, name: LEGALIS_APP_NAME, family: 'PARTNER', contact_email: contact || null, countries: [], scopes: [...LEGALIS_SCOPES], key_prefix: prefix, key_hash: await hashKey(key), agreement_reference: agreement, team_alerts: body.teamAlerts === true, created_by: actorId }).select('*').single());
    const webhook = url ? await clientWebhooks(db, row, 'POST', undefined, { url, events: WEBHOOK_EVENTS.map(e => e.id) }) as Row : null;
    return { client: toClient(row), apiKey: key, webhook: webhook ? { url: webhook.url, secret: webhook.secret } : null, teamAlerts: row.team_alerts === true };
  }
  if (method === 'POST' && !id) {
    const name = String(body.name ?? '').trim();
    if (name.length < 2 || name.length > 120) fail(400, 'INVALID_INPUT', 'Nom de l’application : 2 à 120 caractères.');
    const family = String(body.family ?? '');
    if (!API_FAMILIES.some(([f]) => f === family)) fail(400, 'INVALID_INPUT', 'Famille d’application invalide.');
    const scopes = sanitizeScopes(body.scopes);
    if (!scopes.length) fail(400, 'INVALID_INPUT', 'Choisis au moins une autorisation.');
    const countries = (Array.isArray(body.countries) ? body.countries as unknown[] : []).map(c => String(c).toUpperCase()).filter((c: string, i: number, a: string[]) => COUNTRIES.some(x => x.code === c) && a.indexOf(c) === i);
    const contact = String(body.contactEmail ?? '').trim();
    if (contact && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact)) fail(400, 'INVALID_INPUT', 'E-mail de contact invalide.');
    const agreement = String(body.agreementReference ?? '').trim().slice(0, 160);
    if (scopes.some(s => AGREEMENT_SCOPES.includes(s)) && !agreement) fail(400, 'INVALID_INPUT', 'Indique la référence de la convention signée : l’application pourra lire ou envoyer des données de personnes (avec leur accord).');
    const prefix = randomChars(8);
    const key = `sk1_${prefix}_${randomSecret(48)}`;
    const row = await q(db.from('api_clients').insert({ public_id: `app_${randomChars(10)}`, name, family, contact_email: contact || null, countries, scopes, key_prefix: prefix, key_hash: await hashKey(key), agreement_reference: agreement || null, created_by: actorId }).select('*').single());
    return { client: toClient(row), apiKey: key };
  }
  if (method === 'POST' && id && body.action === 'revoke') {
    await q(db.from('api_clients').update({ status: 'REVOKED', revoked_at: now() }).eq('id', id));
    await q(db.from('api_webhooks').update({ status: 'DISABLED' }).eq('client_id', id));
    return { ok: true };
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

export const toGrant = (g: Row, c?: Row) => ({ id: g.id, scopes: g.scopes, createdAt: g.created_at, app: c ? { publicId: c.public_id, name: c.name, family: c.family, status: c.status } : null });

/** Owner: list, give or withdraw an application's access to one business. Returns the audit action to record. */
export async function ownerApiGrants(db: Db, actorId: string, business: { id: string; country: string }, method: string, grantId: string | undefined, body: Row): Promise<{ result: unknown; audit?: { action: string; target: string } }> {
  if (method === 'GET' && !grantId) {
    const appId = typeof body.app === 'string' ? body.app : '';
    if ('app' in body) { // preview of an application before consent
      if (!PUBLIC_ID_RE.test(appId)) fail(400, 'INVALID_INPUT', 'Identifiant d’application invalide (format app_xxxxxxxxxx).');
      const c = await q(db.from('api_clients').select('*').eq('public_id', appId).maybeSingle());
      if (!c || c.status !== 'ACTIVE') fail(404, 'NOT_FOUND', 'Application inconnue ou désactivée.');
      return { result: { publicId: c!.public_id, name: c!.name, family: c!.family, scopes: (c!.scopes as string[]).filter(s => GRANTABLE_SCOPES.includes(s as never)), countryAllowed: !c!.countries.length || c!.countries.includes(business.country) } };
    }
    const grants = await all(db.from('api_grants').select('*').eq('business_id', business.id).is('revoked_at', null));
    const clients = grants.length ? await all(db.from('api_clients').select('*').in('id', grants.map(g => g.client_id))) : [];
    return { result: grants.map(g => toGrant(g, clients.find(c => c.id === g.client_id))) };
  }
  if (method === 'POST' && !grantId) {
    if (body.consent !== true) fail(400, 'CONSENT_REQUIRED', 'Confirme que tu autorises cette application.');
    const appId = String(body.app ?? '');
    if (!PUBLIC_ID_RE.test(appId)) fail(400, 'INVALID_INPUT', 'Identifiant d’application invalide (format app_xxxxxxxxxx).');
    const c = await q(db.from('api_clients').select('*').eq('public_id', appId).maybeSingle());
    if (!c || c.status !== 'ACTIVE') fail(404, 'NOT_FOUND', 'Application inconnue ou désactivée.');
    if (c!.countries.length && !c!.countries.includes(business.country)) fail(403, 'COUNTRY_NOT_ALLOWED', 'Cette application n’est pas ouverte pour le pays de ton entreprise.');
    const scopes = sanitizeScopes(body.scopes, (c!.scopes as string[]).filter(s => GRANTABLE_SCOPES.includes(s as never)));
    if (!scopes.length) fail(400, 'INVALID_INPUT', 'Choisis au moins une information à partager.');
    const existing = await q(db.from('api_grants').select('*').eq('client_id', c!.id).eq('business_id', business.id).is('revoked_at', null).maybeSingle());
    if (existing) await q(db.from('api_grants').update({ revoked_at: now(), revoked_by: actorId }).eq('id', existing.id));
    const g = await q(db.from('api_grants').insert({ client_id: c!.id, business_id: business.id, granted_by: actorId, scopes }).select('*').single());
    return { result: toGrant(g, c!), audit: { action: 'API_GRANT_GIVEN', target: g.id } };
  }
  if (method === 'DELETE' && grantId) {
    const g = await q(db.from('api_grants').select('*').eq('id', grantId).eq('business_id', business.id).is('revoked_at', null).maybeSingle());
    if (!g) fail(404, 'NOT_FOUND', 'Autorisation introuvable.');
    await q(db.from('api_grants').update({ revoked_at: now(), revoked_by: actorId }).eq('id', grantId));
    return { result: { ok: true }, audit: { action: 'API_GRANT_REVOKED', target: grantId } };
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  return { result: null };
}

/** Webhook management for an authenticated API client. */
export async function clientWebhooks(db: Db, client: Row, method: string, id: string | undefined, body: Row) {
  const shape = (w: Row) => ({ id: w.id, url: w.url, events: w.events, status: w.status, createdAt: w.created_at });
  if (method === 'GET' && !id) return (await all(db.from('api_webhooks').select('*').eq('client_id', client.id))).map(shape);
  if (method === 'POST' && !id) {
    const err = webhookUrlError(body.url); if (err) fail(400, 'INVALID_URL', err);
    const events = (Array.isArray(body.events) ? body.events as unknown[] : []).filter((e): e is WebhookEvent => WEBHOOK_EVENTS.some(x => x.id === e && (client.scopes as string[]).includes(x.scope)));
    if (!events.length) fail(400, 'INVALID_INPUT', 'Choisis au moins un événement autorisé pour ta clé.');
    const active = await all(db.from('api_webhooks').select('id').eq('client_id', client.id).eq('status', 'ACTIVE'));
    if (active.length >= 5) fail(409, 'LIMIT_REACHED', 'Cinq adresses actives au maximum.');
    const last = await q(db.from('audit').select('seq').order('seq', { ascending: false }).limit(1).maybeSingle());
    const secret = randomSecret(48);
    const w = await q(db.from('api_webhooks').insert({ client_id: client.id, url: new URL(String(body.url)).toString(), events: [...new Set(events)], secret, last_seq: Number(last?.seq ?? 0) }).select('*').single());
    return { ...shape(w), secret }; // the signing secret is returned once
  }
  if (method === 'DELETE' && id) {
    const w = await q(db.from('api_webhooks').select('id').eq('id', id).eq('client_id', client.id).maybeSingle());
    if (!w) fail(404, 'NOT_FOUND', 'Adresse introuvable.');
    await q(db.from('api_webhooks').update({ status: 'DISABLED' }).eq('id', id));
    return { ok: true };
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

/** Queues thin events from the audit trail for granted businesses, then delivers due ones with signed requests. */
export async function runWebhooks(db: Db, fetcher: typeof fetch = fetch, limit = 200) {
  const hooks = await all(db.from('api_webhooks').select('*').eq('status', 'ACTIVE'));
  let queued = 0, delivered = 0, failed = 0;
  for (const w of hooks) {
    const client = await q(db.from('api_clients').select('*').eq('id', w.client_id).maybeSingle());
    if (!client || client.status !== 'ACTIVE') continue;
    const grants = await all(db.from('api_grants').select('business_id, scopes, revoked_at, created_at').eq('client_id', client.id));
    if (!grants.length) continue;
    const rows = await all(db.from('audit').select('seq, business_id, action, target_id, created_at').gt('seq', w.last_seq).in('business_id', [...new Set(grants.map(g => g.business_id))]).order('seq', { ascending: true }).limit(limit));
    let cursor = Number(w.last_seq);
    for (const a of rows) {
      const event = eventForAction(String(a.action));
      if (!event || !(w.events as string[]).includes(event)) { cursor = Math.max(cursor, Number(a.seq)); continue; }
      const scope = WEBHOOK_EVENTS.find(e => e.id === event)!.scope;
      const active = grants.find(g => g.business_id === a.business_id && !g.revoked_at);
      // grant.revoked is the only event sent after withdrawal; everything else needs an active grant with the scope.
      // Events older than the consent are never sent.
      if (event === 'grant.revoked' ? !grants.some(g => g.business_id === a.business_id) : !(active && (active.scopes as string[]).includes(scope) && String(a.created_at) >= String(active.created_at))) { cursor = Math.max(cursor, Number(a.seq)); continue; }
      const payload = { event, businessId: a.business_id, targetId: a.target_id, occurredAt: a.created_at, apiVersion: '2026-11-11' };
      const { error } = await db.from('api_webhook_deliveries').insert({ webhook_id: w.id, audit_seq: a.seq, event, business_id: a.business_id, payload });
      // Only an already-queued event (unique conflict) is skipped; any other failure stops here so nothing is lost.
      if (error && error.code !== '23505') { console.error('webhook queue', error.code); break; }
      if (!error) {
        queued++;
        if (client.team_alerts) {
          const { alertStaffNow } = await import('./staffAlerts.server');
          const biz = await q(db.from('businesses').select('name, country').eq('id', a.business_id).maybeSingle());
          const label = WEBHOOK_EVENTS.find(e => e.id === event)?.label ?? event;
          await alertStaffNow(db, { key: `apihook:${w.id}:${a.seq}`, title: `${client.name} : ${label}`, body: [biz?.name ?? 'Entreprise', biz?.country].filter(Boolean).join(' · '), country: biz?.country ?? null });
        }
      }
      cursor = Math.max(cursor, Number(a.seq));
    }
    if (cursor !== Number(w.last_seq)) await q(db.from('api_webhooks').update({ last_seq: cursor }).eq('id', w.id));
  }
  const due = await all(db.from('api_webhook_deliveries').select('*').eq('status', 'PENDING').lte('next_attempt_at', now()).order('next_attempt_at', { ascending: true }).limit(limit));
  const deadline = Date.now() + 45_000; // bounded run: what is left waits for the next run
  for (const d of due) {
    if (Date.now() > deadline) break;
    const w = hooks.find(h => h.id === d.webhook_id);
    if (!w) continue;
    // Lease: one worker per delivery (a concurrent run finds the row already moved forward).
    const leased = await all(db.from('api_webhook_deliveries').update({ next_attempt_at: new Date(Date.now() + 600_000).toISOString() }).eq('id', d.id).eq('status', 'PENDING').eq('next_attempt_at', d.next_attempt_at).select('id'));
    if (!leased.length) continue;
    // Access is checked again at sending time: a withdrawn consent or revoked key stops pending events.
    const c = await q(db.from('api_clients').select('status').eq('id', w.client_id).maybeSingle());
    const g = d.event === 'grant.revoked' ? true : await q(db.from('api_grants').select('scopes').eq('client_id', w.client_id).eq('business_id', d.business_id).is('revoked_at', null).maybeSingle());
    const needScope = WEBHOOK_EVENTS.find(e => e.id === d.event)?.scope;
    if (c?.status !== 'ACTIVE' || !g || (g !== true && needScope && !(g.scopes as string[]).includes(needScope))) {
      await q(db.from('api_webhook_deliveries').update({ status: 'FAILED', last_error: 'ACCESS_WITHDRAWN' }).eq('id', d.id));
      continue;
    }
    const body = JSON.stringify({ id: d.id, ...d.payload });
    const ts = String(Math.floor(Date.now() / 1000));
    const attempts = Number(d.attempts) + 1;
    let status = 0, err = '';
    try {
      if (!(await hostIsPublic(new URL(String(w.url)).hostname, fetcher))) throw new Error('DESTINATION_NOT_PUBLIC');
      const res = await fetcher(w.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { 'Content-Type': 'application/json', 'User-Agent': 'SankofaOne-Webhooks/1', 'X-Sankofa-Event': String(d.event), 'X-Sankofa-Delivery': String(d.id), 'X-Sankofa-Timestamp': ts, 'X-Sankofa-Signature': await signWebhook(String(w.secret), ts, body) }, body });
      status = res.status; if (!res.ok) err = `HTTP ${res.status}`;
    } catch (e) { err = (e as Error).message.slice(0, 200); }
    if (!err) { delivered++; await q(db.from('api_webhook_deliveries').update({ status: 'DELIVERED', attempts, last_status: status, last_error: null, delivered_at: now() }).eq('id', d.id)); continue; }
    failed++;
    const final = attempts >= WEBHOOK_MAX_ATTEMPTS;
    await q(db.from('api_webhook_deliveries').update({ status: final ? 'FAILED' : 'PENDING', attempts, last_status: status || null, last_error: err, next_attempt_at: new Date(Date.now() + retryDelayMs(attempts)).toISOString() }).eq('id', d.id));
  }
  // Retention: request log and delivery history kept 90 days.
  const cutoff = new Date(Date.now() - 90 * 864e5).toISOString();
  await db.from('api_request_log').delete().lt('created_at', cutoff);
  await db.from('api_webhook_deliveries').delete().lt('created_at', cutoff);
  return { queued, delivered, failed };
}

/** Partner space: the approved partner's own applications, its access requests, and key rotation (key shown once, to the partner only). */
export async function partnerApi(db: Db, actorId: string, method: string, sub: string | undefined, arg: string | undefined, body: Row) {
  const shapeReq = (r: Row) => ({ id: r.id, appName: r.app_name, family: r.family, scopes: r.scopes, countries: r.countries, useCase: r.use_case, status: r.status, reviewNote: r.review_note ?? '', createdAt: r.created_at, reviewedAt: r.reviewed_at ?? null });
  if (method === 'GET' && !sub) {
    const apps = await all(db.from('api_clients').select('*').eq('partner_user_id', actorId).order('created_at', { ascending: false }));
    const ids = apps.map(a => a.id);
    const grants = ids.length ? await all(db.from('api_grants').select('client_id').in('client_id', ids).is('revoked_at', null)) : [];
    const { submissionCounts } = await import('./apiSubmissions.server');
    const subs = ids.length ? await submissionCounts(db, ids) : {};
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    // Exact counts grouped in the database (no silent cap on busy applications).
    const usage = new Map((ids.length ? await all(db.rpc('api_request_counts', { _clients: ids, _since: since })) : []).map(r => [r.client_id, { calls: Number(r.calls), errors: Number(r.errors) }]));
    const requests = await all(db.from('api_access_requests').select('*').eq('user_id', actorId).order('created_at', { ascending: false }).limit(20));
    return {
      apps: apps.map(a => ({ ...toClient(a), contactEmail: undefined, grants: grants.filter(g => g.client_id === a.id).length, submissions: (subs as Record<string, unknown>)[a.id] ?? {}, calls30d: usage.get(a.id)?.calls ?? 0, errors30d: usage.get(a.id)?.errors ?? 0 })),
      requests: requests.map(shapeReq),
    };
  }
  if (method === 'POST' && sub === 'request') {
    const name = String(body.appName ?? '').trim();
    if (name.length < 2 || name.length > 120) fail(400, 'INVALID_INPUT', 'Nom de l’application : 2 à 120 caractères.');
    const family = String(body.family ?? '');
    if (!API_FAMILIES.some(([f]) => f === family)) fail(400, 'INVALID_INPUT', 'Famille d’application invalide.');
    const scopes = sanitizeScopes(body.scopes);
    if (!scopes.length) fail(400, 'INVALID_INPUT', 'Choisis au moins une autorisation.');
    const countries = (Array.isArray(body.countries) ? body.countries as unknown[] : []).map(c => String(c).toUpperCase()).filter((c: string, i: number, a: string[]) => COUNTRIES.some(x => x.code === c) && a.indexOf(c) === i);
    const useCase = String(body.useCase ?? '').trim();
    if (useCase.length < 10 || useCase.length > 2000) fail(400, 'INVALID_INPUT', 'Décris ton usage en 10 à 2 000 caractères.');
    const { data, error } = await db.from('api_access_requests').insert({ user_id: actorId, app_name: name, family, scopes, countries, use_case: useCase }).select('*').single();
    if (error?.code === '23505') fail(409, 'ALREADY_REQUESTED', 'Une demande est déjà en cours d’examen.');
    if (error) fail(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.');
    return shapeReq(data);
  }
  if (method === 'POST' && sub === 'requests' && arg && body.action === 'withdraw') {
    const rows = await all(db.from('api_access_requests').update({ status: 'WITHDRAWN' }).eq('id', arg).eq('user_id', actorId).eq('status', 'PENDING').select('id'));
    if (!rows.length) fail(404, 'NOT_FOUND', 'Demande introuvable ou déjà traitée.');
    return { ok: true };
  }
  if (method === 'POST' && sub === 'apps' && arg && body.action === 'rotate') {
    if (!PUBLIC_ID_RE.test(arg)) fail(400, 'INVALID_INPUT', 'Identifiant d’application invalide.');
    if (body.confirm !== true) fail(400, 'CONFIRM_REQUIRED', 'Confirme : l’ancienne clé cessera de fonctionner immédiatement.');
    const prefix = randomChars(8);
    const key = `sk1_${prefix}_${randomSecret(48)}`;
    const rows = await all(db.from('api_clients').update({ key_prefix: prefix, key_hash: await hashKey(key) }).eq('public_id', arg).eq('partner_user_id', actorId).eq('status', 'ACTIVE').select('*'));
    if (!rows.length) fail(404, 'NOT_FOUND', 'Application introuvable ou désactivée.');
    return { client: toClient(rows[0]), apiKey: key };
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

/** Admin: review partners' API access requests. Approval creates the application linked to the partner, with no usable key
 * until the partner generates one in its own space (the secret never goes through the team). */
export async function adminApiRequests(db: Db, actorId: string, method: string, id: string | undefined, body: Row) {
  if (method === 'GET' && !id) {
    const rows = await all(db.from('api_access_requests').select('*').order('created_at', { ascending: false }).limit(200));
    const ids = [...new Set(rows.map(r => r.user_id))];
    const partners = ids.length ? await all(db.from('partner_applications').select('user_id, organization, profession, country, status').in('user_id', ids)) : [];
    return rows.map(r => { const p = partners.find(x => x.user_id === r.user_id); return { id: r.id, appName: r.app_name, family: r.family, scopes: r.scopes, countries: r.countries, useCase: r.use_case, status: r.status, createdAt: r.created_at, partner: p ? { organization: p.organization, profession: p.profession, country: p.country, status: p.status } : null }; });
  }
  if (method === 'POST' && id) {
    const r = await q(db.from('api_access_requests').select('*').eq('id', id).eq('status', 'PENDING').maybeSingle());
    if (!r) fail(404, 'NOT_FOUND', 'Demande introuvable ou déjà traitée.');
    const note = String(body.note ?? '').slice(0, 1000) || null;
    if (body.decision === 'REFUSED') { await q(db.from('api_access_requests').update({ status: 'REFUSED', review_note: note, reviewed_by: actorId, reviewed_at: now() }).eq('id', id).eq('status', 'PENDING')); return { ok: true }; }
    if (body.decision !== 'APPROVED') fail(400, 'INVALID_INPUT', 'Décision invalide.');
    const partner = await q(db.from('partner_applications').select('status').eq('user_id', r.user_id).maybeSingle());
    if (partner?.status !== 'APPROVED') fail(409, 'PARTNER_NOT_APPROVED', 'Le partenaire doit d’abord être vérifié et approuvé.');
    const scopes = sanitizeScopes(body.scopes ?? r.scopes, r.scopes);
    const agreement = String(body.agreementReference ?? '').trim().slice(0, 160);
    if (scopes.some(s => AGREEMENT_SCOPES.includes(s)) && !agreement) fail(400, 'INVALID_INPUT', 'Indique la référence de la convention signée.');
    const prefix = randomChars(8);
    const client = await q(db.from('api_clients').insert({ public_id: `app_${randomChars(10)}`, name: r.app_name, family: r.family, countries: r.countries, scopes, key_prefix: prefix, key_hash: await hashKey(`sk1_${prefix}_${randomSecret(48)}`), agreement_reference: agreement || null, created_by: actorId, partner_user_id: r.user_id }).select('*').single());
    await q(db.from('api_access_requests').update({ status: 'APPROVED', review_note: note, reviewed_by: actorId, reviewed_at: now(), client_id: client.id }).eq('id', id));
    return { client: toClient(client), partnerUserId: r.user_id };
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
