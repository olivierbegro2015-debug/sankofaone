// Server side of partner submissions (prospects / dossiers). Service-role tables only; callers have been
// authenticated before: the public API handler checked the API key, the engine checked the signed-in person.
import type { SupabaseClient } from '@supabase/supabase-js';
import { ApiError, sha } from './engine.server';
import { CONSENT_METHOD_LABELS, SUBMISSION_DAILY_QUOTA, SUBMISSION_RULESET, SUBMISSION_STATUS_LABELS, SUBMISSION_TTL_DAYS, canonical, maskEmail, maskPhoneE164, parseSubmission, type SubmissionPreview, type SubmissionStatus } from './apiSubmissions';

type Row = any;
type Db = SupabaseClient<any>;
const fail = (status: number, code: string, message: string): never => { throw new ApiError(status, code, message); };
const q = async (p: PromiseLike<{ data: any; error: any }>): Promise<any> => { const { data, error } = await p; if (error) { console.error('submissions db', error.code ?? error.message); fail(500, 'INTERNAL_ERROR', 'Erreur interne.'); } return data; };
const all = async (p: PromiseLike<{ data: any; error: any }>): Promise<any[]> => (await q(p)) ?? [];
const now = () => new Date().toISOString();
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const newToken = () => { const b = crypto.getRandomValues(new Uint8Array(32)); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const event = (db: Db, submissionId: string, ev: string, actor: 'PARTNER' | 'PERSON' | 'SYSTEM', detail?: string) => q(db.from('api_submission_events').insert({ submission_id: submissionId, event: ev, actor, detail: detail?.slice(0, 200) ?? null }));
export const MAX_CONTACT_ATTEMPTS = 5;
export const NOTICE = 'Proposition reçue : rien n’est créé dans Sankofa One tant que la personne ne l’a pas acceptée elle-même via le lien claimUrl. Aucun dossier n’est déposé automatiquement auprès d’une administration.';

const shape = (r: Row) => ({ id: r.id, kind: r.kind, externalRef: r.external_ref, country: r.country, status: r.status as SubmissionStatus, statusLabel: SUBMISSION_STATUS_LABELS[r.status as SubmissionStatus], createdAt: r.created_at, expiresAt: r.expires_at, decidedAt: r.decided_at ?? null, progressShared: Boolean(r.progress_shared), businessId: r.progress_shared ? r.business_id ?? null : null });

/** Partner API: POST (send), GET (list / one, status only), DELETE (withdraw while pending). */
export async function partnerSubmissions(db: Db, client: Row, method: string, id: string | undefined, body: unknown, baseUrl: string) {
  const scopes = client.scopes as string[];
  if (method === 'POST' && !id) {
    const kind = (body as Row)?.kind;
    const scope = kind === 'DOSSIER' ? 'dossiers:write' : 'leads:write';
    if (!scopes.includes(scope)) fail(403, 'SCOPE_REQUIRED', `Autorisation « ${scope} » requise pour cette clé.`);
    const parsed = parseSubmission(body);
    if (!parsed.ok) throw Object.assign(new ApiError(422, 'VALIDATION_ERROR', parsed.errors.join(' | ')), { details: parsed.errors });
    const v = parsed.value;
    if ((client.countries as string[]).length && !(client.countries as string[]).includes(v.country)) fail(403, 'COUNTRY_NOT_ALLOWED', 'Ta clé n’est pas ouverte pour ce pays.');
    const since = new Date(Date.now() - 864e5).toISOString();
    const recent = await all(db.from('api_submissions').select('id').eq('client_id', client.id).gt('created_at', since).limit(SUBMISSION_DAILY_QUOTA));
    if (recent.length >= SUBMISSION_DAILY_QUOTA) fail(429, 'QUOTA_EXCEEDED', `Limite de ${SUBMISSION_DAILY_QUOTA} envois par 24 heures atteinte pour ton application.`);
    const dup = await q(db.from('api_submissions').select('id, status').eq('client_id', client.id).eq('external_ref', v.externalRef).maybeSingle());
    if (dup) fail(409, 'DUPLICATE', `externalRef déjà utilisé (envoi ${dup.id}, statut ${dup.status}). Utilise une nouvelle référence pour un nouvel envoi.`);
    const payload = { person: v.person, activity: v.activity, city: v.city, ...(v.intent ? { intent: v.intent } : {}), ...(v.dossier ? { dossier: v.dossier } : {}) };
    const token = newToken();
    const expiresAt = new Date(Date.now() + SUBMISSION_TTL_DAYS * 864e5).toISOString();
    const { data: row, error } = await db.from('api_submissions').insert({
      client_id: client.id, kind: v.kind, external_ref: v.externalRef, country: v.country, payload,
      payload_hash: await sha(canonical({ kind: v.kind, externalRef: v.externalRef, country: v.country, payload })),
      consent: { ...v.consent, attestedBy: client.public_id, ruleset: SUBMISSION_RULESET },
      claim_token_hash: await sha(token), expires_at: expiresAt,
    }).select('*').single();
    if (error) { if (error.code === '23505') fail(409, 'DUPLICATE', 'externalRef déjà utilisé.'); console.error('submission insert', error.code); fail(500, 'INTERNAL_ERROR', 'Erreur interne.'); }
    await event(db, row.id, 'RECEIVED', 'PARTNER', v.kind);
    return { ...shape(row), claimUrl: `${baseUrl}/reprise/${token}`, notice: NOTICE };
  }
  if (!scopes.includes('leads:write') && !scopes.includes('dossiers:write')) fail(403, 'SCOPE_REQUIRED', 'Autorisation « leads:write » ou « dossiers:write » requise pour cette clé.');
  if (method === 'GET' && !id) return (await all(db.from('api_submissions').select('*').eq('client_id', client.id).order('created_at', { ascending: false }).limit(100))).map(shape);
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) fail(404, 'NOT_FOUND', 'Envoi introuvable.');
  const row = await q(db.from('api_submissions').select('*').eq('id', id).eq('client_id', client.id).maybeSingle());
  if (!row) fail(404, 'NOT_FOUND', 'Envoi introuvable.');
  if (method === 'GET') return shape(row);
  if (method === 'DELETE') {
    if (row.status !== 'RECEIVED') fail(409, 'INVALID_STATE', 'Seul un envoi en attente peut être retiré.');
    const done = await all(db.from('api_submissions').update({ status: 'WITHDRAWN', payload: null, decided_at: now() }).eq('id', row.id).eq('status', 'RECEIVED').select('id'));
    if (!done.length) fail(409, 'INVALID_STATE', 'Cet envoi vient d’être traité.');
    await event(db, row.id, 'WITHDRAWN', 'PARTNER');
    return { ...shape({ ...row, status: 'WITHDRAWN', decided_at: now() }) };
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

async function byToken(db: Db, token: string): Promise<{ row: Row; client: Row } | null> {
  if (!TOKEN_RE.test(token)) return null;
  const row = await q(db.from('api_submissions').select('*').eq('claim_token_hash', await sha(token)).maybeSingle());
  if (!row) return null;
  const client = await q(db.from('api_clients').select('*').eq('id', row.client_id).maybeSingle());
  if (!client || client.status !== 'ACTIVE') return null;
  return { row, client };
}
const isExpired = (r: Row) => r.status === 'RECEIVED' && Date.parse(r.expires_at) < Date.now();
async function expireOne(db: Db, r: Row) {
  const done = await all(db.from('api_submissions').update({ status: 'EXPIRED', payload: null, decided_at: now() }).eq('id', r.id).eq('status', 'RECEIVED').select('id'));
  if (done.length) await event(db, r.id, 'EXPIRED', 'SYSTEM');
}

/** Public preview for the link holder (the person): masked contact, no partner internals. */
export async function previewSubmission(db: Db, token: string): Promise<SubmissionPreview | { ok: false }> {
  const found = await byToken(db, token);
  if (!found) return { ok: false };
  const { row, client } = found;
  if (isExpired(row)) await expireOne(db, row);
  const p = (row.payload ?? {}) as Row;
  if (row.status === 'RECEIVED') {
    const seen = await q(db.from('api_submission_events').select('id').eq('submission_id', row.id).eq('event', 'VIEWED').limit(1).maybeSingle());
    if (!seen) await event(db, row.id, 'VIEWED', 'PERSON');
  }
  const person = (p.person ?? {}) as Row;
  return {
    ok: true, status: isExpired(row) ? 'EXPIRED' : row.status, expired: isExpired(row), kind: row.kind, country: row.country,
    app: { name: client.name, family: client.family }, firstName: String(person.firstName ?? ''), activity: String(p.activity ?? ''), city: String(p.city ?? ''),
    companyName: p.dossier?.companyName ?? null, legalForm: p.dossier?.legalForm ?? null,
    contact: person.phone ? maskPhoneE164(String(person.phone)) : person.email ? maskEmail(String(person.email)) : '',
    consentMethod: CONSENT_METHOD_LABELS[row.consent?.method as keyof typeof CONSENT_METHOD_LABELS] ?? '', consentAt: String(row.consent?.collectedAt ?? ''), expiresAt: row.expires_at,
    canShareProgress: row.kind === 'DOSSIER' && (client.scopes as string[]).includes('dossiers:read'),
  };
}

/** The person refuses: the data is erased at once. Works without an account. */
export async function refuseSubmission(db: Db, token: string): Promise<{ ok: boolean }> {
  const found = await byToken(db, token);
  if (!found || found.row.status !== 'RECEIVED') return { ok: false };
  const done = await all(db.from('api_submissions').update({ status: 'REFUSED', payload: null, decided_at: now() }).eq('id', found.row.id).eq('status', 'RECEIVED').select('id'));
  if (done.length) await event(db, found.row.id, 'REFUSED', 'PERSON');
  return { ok: done.length > 0 };
}

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase().replace(/[\s().-]/g, '');
/**
 * The signed-in person accepts. They must confirm the full phone number or e-mail the application sent
 * (unless their account e-mail is that address): a forwarded link alone is not enough. The claim is atomic
 * and erases the quarantined payload; the caller copies the returned payload into the person's account.
 */
export async function claimSubmission(db: Db, token: string, account: { id: string; email: string }, contact: unknown): Promise<{ row: Row; payload: Row; client: Row }> {
  const found = await byToken(db, token);
  if (!found) fail(404, 'NOT_FOUND', 'Ce lien n’est pas valide ou a été annulé.');
  const { row, client } = found!;
  if (isExpired(row)) { await expireOne(db, row); fail(410, 'EXPIRED', 'Ce lien a expiré : les informations ont été effacées. Demande un nouvel envoi.'); }
  if (row.status !== 'RECEIVED') fail(409, 'INVALID_STATE', 'Cette proposition a déjà été traitée.');
  const failures = await all(db.from('api_submission_events').select('id').eq('submission_id', row.id).eq('event', 'REJECTED_INPUT').limit(MAX_CONTACT_ATTEMPTS));
  if (failures.length >= MAX_CONTACT_ATTEMPTS) fail(429, 'LOCKED', 'Trop d’essais. Cette proposition est bloquée : demande un nouvel envoi.');
  const person = (row.payload?.person ?? {}) as Row;
  const accountMatches = Boolean(person.email) && norm(person.email) === norm(account.email);
  const typed = norm(contact);
  const contactMatches = typed.length >= 6 && (typed === norm(person.email) || (person.phone && typed.replace(/^\+/, '') === norm(person.phone).replace(/^\+/, '')));
  if (!accountMatches && !contactMatches) {
    await event(db, row.id, 'REJECTED_INPUT', 'PERSON', 'contact_mismatch');
    fail(403, 'CONTACT_MISMATCH', 'Ce numéro ou cet e-mail ne correspond pas à celui transmis. Indique le contact complet que tu as donné à l’application.');
  }
  const payload = structuredClone(row.payload); // kept in memory only, to be copied into the person's account
  const done = await all(db.from('api_submissions').update({ status: 'ACCEPTED', payload: null, user_id: account.id, decided_at: now() }).eq('id', row.id).eq('status', 'RECEIVED').select('id'));
  if (!done.length) fail(409, 'INVALID_STATE', 'Cette proposition vient d’être traitée.');
  await event(db, row.id, 'ACCEPTED', 'PERSON');
  return { row, payload, client };
}

export async function linkSubmission(db: Db, id: string, patch: { business_id?: string; record_id?: string; progress_shared?: boolean }) {
  await q(db.from('api_submissions').update(patch).eq('id', id));
  if (patch.progress_shared) await event(db, id, 'PROGRESS_SHARED', 'PERSON');
}

/** Daily job: pending submissions past their deadline are expired and their data erased. */
export async function expireSubmissions(db: Db): Promise<{ expired: number }> {
  const due = await all(db.from('api_submissions').select('id, status, expires_at').eq('status', 'RECEIVED').lt('expires_at', now()).limit(1000));
  for (const r of due) await expireOne(db, r);
  return { expired: due.length };
}

/** Admin counters per application (last 30 days). */
export async function submissionCounts(db: Db, clientIds: string[]): Promise<Record<string, Record<string, number>>> {
  if (!clientIds.length) return {};
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  // Exact counts in the database: no row cap that would silently undercount busy applications.
  const statuses = Object.keys(SUBMISSION_STATUS_LABELS) as SubmissionStatus[];
  const out: Record<string, Record<string, number>> = {};
  await Promise.all(clientIds.flatMap(id => statuses.map(async st => {
    const { count, error } = await db.from('api_submissions').select('id', { count: 'exact', head: true }).eq('client_id', id).eq('status', st).gt('created_at', since);
    if (error) throw new Error(error.message);
    if (count) (out[id] ??= {})[st] = count;
  })));
  return out;
}
