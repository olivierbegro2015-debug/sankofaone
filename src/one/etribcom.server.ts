// Server-only e-TribCom connector (Tribunal de commerce d'Abidjan): outbound modification requests and inbound
// registry events. Dormant without a signed agreement (env credentials). Admin client; callers checked by the engine.
import type { SupabaseClient } from '@supabase/supabase-js';
import { ApiError, sha } from './engine.server';
import { amendmentError, type AmendmentType } from './amendments';
import { buildPackage, canMove, eventStatus, inboundSchema, requestError, STATUS_LABEL, type TransmissionStatus } from './etribcom';

type Db = SupabaseClient<any>;
type Row = any;
const fail = (status: number, code: string, message: string): never => { throw new ApiError(status, code, message); };
const q = async (p: PromiseLike<{ data: any; error: any }>): Promise<any> => { const { data, error } = await p; if (error) { console.error('etribcom db', error.code ?? error.message); fail(error.code === '23505' ? 409 : 500, error.code === '23505' ? 'ALREADY_REQUESTED' : 'INTERNAL_ERROR', error.code === '23505' ? 'Une transmission est déjà en cours pour cette modification.' : 'Une erreur interne empêche cette opération.'); } return data; };
const now = () => new Date().toISOString();
/** Lot C0 : durée de la réservation d'un envoi ; passé ce délai, un envoi interrompu peut être relancé. */
export const SEND_CLAIM_MS = 2 * 60_000;
const ALNUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const reference = () => `SNK-ETC-${[...crypto.getRandomValues(new Uint8Array(10))].map(b => ALNUM[b % ALNUM.length]).join('')}`;
const enc = new TextEncoder();
const hmacHex = async (secret: string, msg: string) => { const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(msg)))].map(b => b.toString(16).padStart(2, '0')).join(''); };
const safeEqual = (a: string, b: string) => { let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; };

export const etribcomConfigured = () => Boolean(process.env['ETRIBCOM_API_URL'] && process.env['ETRIBCOM_API_KEY'] && process.env['ETRIBCOM_WEBHOOK_SECRET']);
const shape = (t: Row, name?: string) => ({ id: t.id, businessId: t.business_id, businessName: name ?? null, recordId: t.record_id, amendmentType: t.amendment_type, reference: t.reference, channel: t.channel, status: t.status, statusLabel: STATUS_LABEL[t.status as TransmissionStatus] ?? t.status, externalRef: t.external_ref, sentAt: t.sent_at, lastEventAt: t.last_event_at, verifiedAt: t.verified_at, createdAt: t.created_at });

async function packageFor(db: Db, t: Row) {
  const b = await q(db.from('businesses').select('name, legal_form, city').eq('id', t.business_id).maybeSingle());
  const r = await q(db.from('records').select('data').eq('id', t.record_id).eq('business_id', t.business_id).maybeSingle());
  const proof = await q(db.from('records').select('data').eq('business_id', t.business_id).eq('kind', 'formalizations').eq('status', 'OFFICIAL_PROOF_RECORDED').limit(1).maybeSingle());
  const docs = await q(db.from('documents').select('id, name, checksum').eq('business_id', t.business_id).in('id', [r?.data?.decisionDocumentId, r?.data?.statutesDocumentId].filter((x: unknown) => typeof x === 'string')));
  const rccm = String(proof?.data?.officialReference ?? proof?.data?.claimedReference ?? '') || null;
  return buildPackage(t.reference, { name: b?.name ?? '', legalForm: b?.legal_form ?? '', rccm, city: b?.city ?? '' }, t.amendment_type as AmendmentType, r?.data ?? {}, docs ?? []);
}

/** Owner: ask Legalis Africa to transmit a recorded statutory modification to the registry (mandate required). */
export async function ownerRequest(db: Db, actorId: string, business: { id: string; country: string }, body: Row) {
  const recordId = String(body?.recordId ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(recordId)) fail(400, 'INVALID_INPUT', 'Modification introuvable.');
  const rec = await q(db.from('records').select('id, kind, data').eq('id', recordId).eq('business_id', business.id).eq('kind', 'registry').maybeSingle());
  const err = requestError(business.country, rec?.data ?? null, body?.mandate);
  if (err) fail(400, 'INVALID_INPUT', err);
  const complete = amendmentError(rec!.data); if (complete) fail(400, 'INVALID_INPUT', complete);
  const formed = await q(db.from('records').select('id').eq('business_id', business.id).eq('kind', 'formalizations').eq('status', 'OFFICIAL_PROOF_RECORDED').limit(1).maybeSingle());
  if (!formed) fail(409, 'NOT_REGISTERED', 'Une modification au RCCM suppose une entreprise déjà immatriculée et vérifiée.');
  const ref = reference();
  const t0 = { id: crypto.randomUUID(), business_id: business.id, record_id: recordId, amendment_type: String(rec!.data.amendmentType), reference: ref, prepared_by: actorId };
  const pkg = await packageFor(db, t0);
  const t = await q(db.from('etrib_transmissions').insert({ ...t0, payload_hash: await sha(JSON.stringify(pkg)), channel: etribcomConfigured() ? 'API' : 'MANUAL' }).select('*').single());
  await q(db.from('etrib_events').insert({ transmission_id: t.id, direction: 'OUT', event: 'REQUESTED_BY_OWNER', payload: { mandate: true, at: now() } }));
  return shape(t);
}

export async function ownerList(db: Db, businessId: string) {
  return ((await q(db.from('etrib_transmissions').select('*').eq('business_id', businessId).order('created_at', { ascending: false }).limit(50))) ?? []).map((t: Row) => shape(t));
}

/** Staff (global admins checked by the engine): list, send, record a manual filing, report a registry status, verify. */
export async function staffTransmissions(db: Db, actorId: string, method: string, id: string | undefined, body: Row): Promise<{ result: unknown; audit?: { businessId: string; action: string; target: string }; notify?: { businessId: string; title: string; body: string } }> {
  if (method === 'GET' && !id) {
    const rows = (await q(db.from('etrib_transmissions').select('*').order('created_at', { ascending: false }).limit(200))) ?? [];
    const ids = [...new Set(rows.map((r: Row) => r.business_id))];
    const biz = ids.length ? (await q(db.from('businesses').select('id, name').in('id', ids))) ?? [] : [];
    return { result: { configured: etribcomConfigured(), items: rows.map((r: Row) => shape(r, biz.find((b: Row) => b.id === r.business_id)?.name)) } };
  }
  if (method !== 'POST' || !id || !/^[0-9a-f-]{36}$/i.test(id)) return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  const t = await q(db.from('etrib_transmissions').select('*').eq('id', id).maybeSingle());
  if (!t) fail(404, 'NOT_FOUND', 'Transmission introuvable.');
  const move = async (to: TransmissionStatus, patch: Row, event: string, payload: Row = {}) => {
    if (!canMove(t.status, to)) fail(409, 'INVALID_TRANSITION', 'Étape non autorisée pour cette transmission.');
    const rows = await q(db.from('etrib_transmissions').update({ status: to, updated_at: now(), last_event_at: now(), ...patch }).eq('id', t.id).eq('status', t.status).select('*'));
    if (!rows?.length) fail(409, 'CONCURRENT_UPDATE', 'Cette transmission a changé. Actualise.');
    await q(db.from('etrib_events').insert({ transmission_id: t.id, direction: 'OUT', event, payload: { by: actorId, ...payload } }));
    return rows[0];
  };
  const action = String(body?.action ?? '');
  if (action === 'send') {
    if (!etribcomConfigured()) fail(409, 'NOT_CONNECTED', 'e-TribCom n’est pas connecté (pas de convention). Dépose la demande sur le portail du tribunal puis enregistre sa référence.');
    const pkg = await packageFor(db, t);
    const bodyText = JSON.stringify(pkg);
    if ((await sha(bodyText)) !== t.payload_hash) fail(409, 'PACKAGE_CHANGED', 'La modification a changé depuis la demande du dirigeant : une nouvelle demande est nécessaire.');
    if (!canMove(t.status, 'SENT')) fail(409, 'INVALID_TRANSITION', 'Étape non autorisée pour cette transmission.');
    // Lot C0 : l'envoi est réservé avant l'appel externe (un double clic ou un second onglet ne renvoie rien).
    const claimed = await q(db.from('etrib_transmissions').update({ send_claimed_at: now() }).eq('id', t.id).eq('status', t.status).or(`send_claimed_at.is.null,send_claimed_at.lt.${new Date(Date.now() - SEND_CLAIM_MS).toISOString()}`).select('id'));
    if (!claimed?.length) fail(409, 'SEND_IN_PROGRESS', 'Un envoi de cette transmission est déjà en cours. Attends quelques minutes puis actualise.');
    const release = async () => { await db.from('etrib_transmissions').update({ send_claimed_at: null }).eq('id', t.id).eq('status', t.status); };
    const ts = String(Math.floor(Date.now() / 1000));
    let res: Response;
    try {
      // Clé stable : si le greffe reçoit deux fois la même demande, il peut reconnaître le doublon.
      res = await fetch(new URL('/v1/modifications', process.env['ETRIBCOM_API_URL']!).toString(), { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10_000), headers: { Authorization: `Bearer ${process.env['ETRIBCOM_API_KEY']}`, 'Content-Type': 'application/json', 'Idempotency-Key': t.reference, 'X-Sankofa-Timestamp': ts, 'X-Sankofa-Signature': `v1=${await hmacHex(process.env['ETRIBCOM_WEBHOOK_SECRET']!, `${ts}.${bodyText}`)}` }, body: bodyText });
    } catch { await release(); return fail(502, 'ETRIBCOM_UNREACHABLE', 'Le service e-TribCom ne répond pas. Réessaie plus tard.'); }
    const text = await res.text();
    if (!res.ok) { console.error(`e-TribCom send failed [${res.status}]`); await release(); await q(db.from('etrib_events').insert({ transmission_id: t.id, direction: 'OUT', event: `SEND_FAILED_${res.status}`, payload: { by: actorId } })); return fail(502, 'ETRIBCOM_ERROR', `e-TribCom a refusé la transmission [${res.status}].`); }
    let ext = ''; try { ext = String((JSON.parse(text) as { reference?: unknown }).reference ?? '').slice(0, 120); } catch { /* no reference */ }
    const row = await move('SENT', { channel: 'API', sent_at: now(), external_ref: ext || null }, 'SENT_API', { externalRef: ext || null });
    return { result: shape(row), audit: { businessId: t.business_id, action: 'ETRIBCOM_SENT', target: t.id }, notify: { businessId: t.business_id, title: 'Modification transmise au greffe', body: `Référence Sankofa ${t.reference}. Ce n’est pas encore l’inscription : nous te prévenons dès la réponse du greffe.` } };
  }
  if (action === 'manual') {
    const ext = String(body?.externalRef ?? '').trim();
    if (ext.length < 3 || ext.length > 120) fail(400, 'INVALID_INPUT', 'Indique la référence de dépôt affichée par e-TribCom.');
    if (body?.mandateChecked !== true) fail(400, 'INVALID_INPUT', 'Confirme que le mandat du dirigeant a été vérifié avant le dépôt.');
    const row = await move('SENT', { channel: 'MANUAL', sent_at: now(), external_ref: ext }, 'SENT_MANUAL', { externalRef: ext });
    return { result: shape(row), audit: { businessId: t.business_id, action: 'ETRIBCOM_FILED_MANUALLY', target: t.id }, notify: { businessId: t.business_id, title: 'Modification déposée au greffe', body: `Référence de dépôt : ${ext}. Ce n’est pas encore l’inscription.` } };
  }
  if (action === 'status') {
    const to = String(body?.status ?? '') as TransmissionStatus;
    if (!['ACKNOWLEDGED', 'INFO_REQUESTED', 'REJECTED', 'REGISTRY_REPORTED'].includes(to)) fail(400, 'INVALID_INPUT', 'Statut invalide.');
    const note = String(body?.note ?? '').slice(0, 1000);
    const row = await move(to, {}, `STAFF_${to}`, { note });
    return { result: shape(row), audit: { businessId: t.business_id, action: `ETRIBCOM_${to}`, target: t.id }, notify: { businessId: t.business_id, title: STATUS_LABEL[to], body: note || 'Le détail est disponible dans ton registre.' } };
  }
  if (action === 'verify') {
    if (body?.authenticityConfirmed !== true) fail(400, 'INVALID_INPUT', 'La vérification de l’extrait auprès du greffe est obligatoire.');
    const doc = String(body?.documentId ?? '');
    const ok = /^[0-9a-f-]{36}$/i.test(doc) && Boolean(await q(db.from('documents').select('id').eq('id', doc).eq('business_id', t.business_id).maybeSingle()));
    if (!ok) fail(400, 'INVALID_PROOF', 'Choisis l’extrait RCCM modifié, déposé dans le coffre de cette entreprise.');
    const row = await move('VERIFIED', { verified_by: actorId, verified_at: now() }, 'VERIFIED', { documentId: doc });
    return { result: shape(row), audit: { businessId: t.business_id, action: 'ETRIBCOM_VERIFIED', target: t.id }, notify: { businessId: t.business_id, title: 'Modification inscrite et vérifiée', body: 'L’extrait RCCM modifié a été contrôlé par Legalis Africa et rangé dans ton coffre.' } };
  }
  return fail(404, 'NOT_FOUND', 'Action inconnue.');
}

/** Inbound API (POST /api/public/etribcom/webhook): signed events from the court platform. Never verifies an inscription. */
export async function inboundEvent(db: Db, raw: string, headers: Headers): Promise<{ status: number; body: Row }> {
  const secret = process.env['ETRIBCOM_WEBHOOK_SECRET'];
  if (!secret) return { status: 503, body: { error: 'NOT_CONNECTED' } };
  const sig = /^t=(\d{10}),v1=([0-9a-f]{64})$/.exec(headers.get('x-etribcom-signature') ?? '');
  if (!sig || Math.abs(Date.now() / 1000 - Number(sig[1])) > 300 || !safeEqual(await hmacHex(secret, `${sig[1]}.${raw}`), sig[2]!)) return { status: 401, body: { error: 'INVALID_SIGNATURE' } };
  const delivery = (headers.get('x-etribcom-delivery') ?? '').trim();
  if (!/^[A-Za-z0-9_-]{8,120}$/.test(delivery)) return { status: 400, body: { error: 'DELIVERY_ID_REQUIRED' } };
  let json: unknown; try { json = JSON.parse(raw); } catch { return { status: 400, body: { error: 'INVALID_JSON' } }; }
  const parsed = inboundSchema.safeParse(json);
  if (!parsed.success) return { status: 422, body: { error: 'INVALID_EVENT' } };
  const e = parsed.data;
  const { data: t, error } = await db.from('etrib_transmissions').select('*').eq('reference', e.reference).maybeSingle();
  if (error) return { status: 500, body: { error: 'INTERNAL_ERROR' } };
  const { error: insErr } = await db.from('etrib_events').insert({ transmission_id: t?.id ?? null, direction: 'IN', event: e.event, delivery_id: delivery, payload: e });
  // Lot C0 : une relivraison est rejouée tant que son changement d'étape n'a pas été appliqué (échec après
  // l'enregistrement de l'événement) ; une fois appliqué, la transition n'est plus possible et rien ne change.
  const duplicate = insErr?.code === '23505';
  if (insErr && !duplicate) return { status: 500, body: { error: 'INTERNAL_ERROR' } };
  if (!t) return { status: 200, body: { ok: true, matched: false, ...(duplicate ? { duplicate: true } : {}) } }; // stored for staff review
  const to = eventStatus(e.event);
  if (!canMove(t.status, to)) return { status: 200, body: { ok: true, applied: false, ...(duplicate ? { duplicate: true } : {}) } };
  const { data: rows, error: updErr } = await db.from('etrib_transmissions').update({ status: to, last_event_at: e.occurredAt, updated_at: now(), ...(e.externalRef && !t.external_ref ? { external_ref: e.externalRef } : {}) }).eq('id', t.id).eq('status', t.status).select('id');
  if (updErr) return { status: 500, body: { error: 'INTERNAL_ERROR' } };
  if (rows?.length) {
    const { notifyUsers, ownersOf } = await import('./notify.server');
    const title = STATUS_LABEL[to];
    try {
      await notifyUsers(db, await ownersOf(db, t.business_id), { businessId: t.business_id, title, body: e.message ? e.message.slice(0, 500) : to === 'REGISTRY_REPORTED' ? 'Le greffe annonce l’inscription ; Legalis Africa la vérifie avant de la confirmer.' : 'Le détail est disponible dans ton registre.', dedupeKey: `etribcom:${delivery}` });
      const { data: admins, error: admErr } = await db.from('user_roles').select('user_id').eq('role', 'admin').limit(20);
      if (admErr) throw new Error(`etribcom admins ${admErr.code}`);
      await notifyUsers(db, (admins ?? []).map((a: Row) => String(a.user_id)), { businessId: t.business_id, title: `e-TribCom · ${title}`, body: `Transmission ${t.reference}.`, dedupeKey: `etribcom-staff:${delivery}` });
    } catch (err) { console.error('etribcom notify', (err as Error).message); }
  }
  return { status: 200, body: { ok: true, applied: Boolean(rows?.length) } };
}
