// Server-only: Carte Jeunes CIV routes (client request + operator decisions). Reached only through the engine,
// which already verified the session; every write uses the admin client after the checks below.
import { adminScope } from './adminScope';
import { sha256Hex } from './hash';
import { notifyUsers } from './notify.server';
import { b64decode, b64encode, fail, now, object } from './engineBase.server';
import { imageMatches } from './carnetPhoto';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import { canAskAgain, cardLast4, cardNumberError, decisionError, effectiveStatus, normalizeCardNumber, youthOcrOutcome, YOUTH_CARD_COUNTRY, YOUTH_CARD_PROFESSION, YOUTH_IMAGE_MAX_BYTES, YOUTH_OFFER, YOUTH_STATUS_LABEL, type YouthStatus } from './youthCard';

const YOUTH_BUCKET = 'youth-cards';

const today = () => new Date().toISOString().slice(0, 10);
const cardHash = (n: string) => sha256Hex(`sankofa-youth-card:${normalizeCardNumber(n)}`);

async function discountsOn(ctx: EngineContext) {
  const { data, error } = await ctx.db.from('feature_switches').select('enabled').eq('key', 'youth_card_discounts').maybeSingle();
  // Ne pas faire payer plein tarif en silence si la lecture échoue.
  if (error) throw new Error('Lecture impossible. Réessaie.');
  return Boolean(data?.enabled);
}

const clientView = (r: Row | null, events: Row[], on: boolean) => ({
  status: (r ? effectiveStatus(r.status, r.valid_until, today()) : 'not_linked') as YouthStatus,
  cardLast4: r?.card_last4 ?? null, requestedAt: r?.requested_at ?? null, verifiedAt: r?.verified_at ?? null,
  validUntil: r?.valid_until ?? null, note: r && ['rejected', 'suspended', 'revoked'].includes(r.status) ? r.note : null,
  canAskAgain: r ? canAskAgain(effectiveStatus(r.status, r.valid_until, today()), Number(r.attempts)) : true,
  offer: YOUTH_OFFER, discountsActive: on, autoVerified: Boolean(r?.auto_verified),
  history: events.map(e => ({ at: e.created_at, status: e.to_status, label: YOUTH_STATUS_LABEL[e.to_status as YouthStatus] ?? e.to_status })),
});

/** /youth-card (client): GET own status; POST request {cardNumber, consent}. Côte d'Ivoire accounts only. */
export async function youthCardClientRoutes(ctx: EngineContext, method: string, body: unknown) {
  const { db, actor, q } = ctx;
  const businesses = await ctx.businessesFor();
  const inCi = businesses.some(b => b.country === YOUTH_CARD_COUNTRY);
  const load = async () => {
    const link = await q(db.from('youth_card_links').select('*').eq('user_id', actor.id).maybeSingle()) as Row | null;
    const events = link ? await q(db.from('youth_card_events').select('to_status, created_at').eq('link_id', link.id).order('created_at', { ascending: false }).limit(20)) as Row[] : [];
    return clientView(link, events, await discountsOn(ctx));
  };
  if (method === 'GET') return { available: inCi, ...(await load()) };
  if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
  if (!inCi) fail(403, 'NOT_CI', 'La Carte Jeunes concerne les entreprises de Côte d’Ivoire.');
  const o = object(body);
  if (o.consent !== true) fail(400, 'CONSENT_REQUIRED', 'Accepte que ta carte soit lue et vérifiée.');
  const err = cardNumberError(String(o.cardNumber ?? ''));
  if (err) fail(400, 'INVALID_CARD', err);
  // Photo of the card (owner decision, 19 Dec. 2026): required, read automatically, kept in a private bucket.
  const mimeType = typeof o.mimeType === 'string' ? o.mimeType : '', b64 = typeof o.contentBase64 === 'string' ? o.contentBase64 : '';
  if (mimeType !== 'image/jpeg' && mimeType !== 'image/png') fail(422, 'INVALID_FILE', 'Ajoute une photo de ta Carte Jeunes (image JPEG ou PNG).');
  if (!b64 || b64.length > Math.ceil(YOUTH_IMAGE_MAX_BYTES / 3) * 4 || b64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) fail(422, 'INVALID_FILE', 'Photo invalide ou trop lourde (3 Mo maximum).');
  const bytes = b64decode(b64);
  if (!bytes.length || bytes.length > YOUTH_IMAGE_MAX_BYTES || !imageMatches(mimeType, bytes)) fail(422, 'INVALID_FILE', 'Ce fichier n’est pas une photo lisible.');
  const hash = await cardHash(String(o.cardNumber));
  const last4 = cardLast4(String(o.cardNumber));
  const current = await q(db.from('youth_card_links').select('*').eq('user_id', actor.id).maybeSingle()) as Row | null;
  const st = current ? effectiveStatus(current.status, current.valid_until, today()) : 'not_linked';
  if (current && !canAskAgain(st, Number(current.attempts))) fail(409, 'ALREADY_LINKED', st === 'pending' ? 'Ta demande est déjà en cours de vérification.' : 'Ta carte est déjà rattachée, ou le nombre de demandes est atteint.');
  // Automatic reading. Refused reading = nothing stored. Reading service unavailable = the request waits for an operator.
  let auto: { validUntil: string | null } | null = null;
  const { aiAllowed } = await import('./aiAvailability.server');
  const { reserveAi } = await import('./aiBudget.server');
  if (aiAllowed('doc_kind') && await reserveAi(db, `u:${actor.id}`, 'doc_kind')) {
    let reading = null;
    try { reading = await (await import('./documentAi.server')).readYouthCardAi(mimeType, b64); } catch (e) { console.error('youth card reading', (e as Error).message); }
    if (reading) {
      const outcome = youthOcrOutcome(reading, String(o.cardNumber), today());
      if (!outcome.ok) fail(422, 'CARD_NOT_RECOGNISED', outcome.message);
      else auto = { validUntil: outcome.validUntil };
    }
  }
  const path = `${actor.id}/${crypto.randomUUID()}`;
  const up = await db.storage.from(YOUTH_BUCKET).upload(path, bytes, { contentType: mimeType, upsert: false });
  if (up.error) { console.error('youth card upload', up.error.message); fail(500, 'INTERNAL_ERROR', 'La photo n’a pas pu être enregistrée. Réessaie.'); }
  const dropFile = async () => { const rm = await db.storage.from(YOUTH_BUCKET).remove([path]); if (rm.error) console.error('youth card cleanup', rm.error.message); };
  const fields: Row = {
    status: auto ? 'verified' : 'pending', card_hash: hash, card_last4: last4, card_image_path: path, card_image_mime: mimeType, requested_at: now(),
    provider: auto ? 'ocr_auto' : 'manual_business_pro', ocr_checked_at: auto ? now() : null, auto_verified: Boolean(auto), recheck: auto ? 'PENDING' : null, rechecked_by_name: null, rechecked_at: null,
    verified_by: null, verified_by_name: auto ? 'Lecture automatique de la carte' : null, verified_at: auto ? now() : null, verification_ref: auto ? 'OCR' : null, valid_until: auto?.validUntil ?? null, note: null, updated_at: now(),
  };
  let linkId: string;
  if (current) {
    const { data: upd, error } = await db.from('youth_card_links').update({ ...fields, attempts: Number(current.attempts) + 1, revision: Number(current.revision) + 1 }).eq('id', current.id).eq('revision', current.revision).select('id');
    if (error || !upd?.length) await dropFile();
    if (error?.code === '23505') fail(409, 'CARD_IN_USE', 'Cette carte est déjà rattachée à un autre compte. Contacte Legalis Africa si c’est une erreur.');
    if (error || !upd?.length) fail(409, 'STALE', 'Ta demande a changé entre-temps. Recharge la page.');
    linkId = String(current.id);
    // The earlier photo is no longer referenced by any request: remove it so it can never be left behind.
    if (current.card_image_path && current.card_image_path !== path) { const rm = await db.storage.from(YOUTH_BUCKET).remove([String(current.card_image_path)]); if (rm.error) console.error('youth card old photo cleanup', rm.error.message); }
  } else {
    const { data: ins, error } = await db.from('youth_card_links').insert({ user_id: actor.id, ...fields }).select('id').single();
    if (error || !ins) await dropFile();
    if (error?.code === '23505') fail(409, 'CARD_IN_USE', 'Cette carte est déjà rattachée à un autre compte. Contacte Legalis Africa si c’est une erreur.');
    if (error || !ins) fail(500, 'INTERNAL_ERROR', 'Ta demande n’a pas pu être enregistrée.');
    linkId = String(ins!.id);
  }
  await q(db.from('youth_card_events').insert({ link_id: linkId, user_id: actor.id, action: auto ? 'AUTO_VERIFIED' : 'REQUESTED', from_status: st, to_status: auto ? 'verified' : 'pending', actor_id: actor.id, actor_name: actor.name, note: auto ? 'Numéro saisi identique au numéro lu sur la photo ; à revérifier par l’équipe.' : '' }));
  return { available: true, ...(await load()) };
}

/** Operator = approved Carte Jeunes partner in CI, or an admin whose scope covers CI. */
async function assertOperator(ctx: EngineContext) {
  const { db, actor } = ctx;
  const [{ data: me }, isAdmin, { data: scopes }] = await Promise.all([
    db.from('partner_applications').select('status, profession, country, organization').eq('user_id', actor.id).maybeSingle(),
    ctx.actorIsAdmin(),
    db.from('admin_scopes').select('scope').eq('user_id', actor.id),
  ]);
  const sc = adminScope(((scopes ?? []) as Row[]).map(s => String(s.scope)));
  if (isAdmin && (sc.global || sc.countries.includes(YOUTH_CARD_COUNTRY))) return { organization: 'Legalis Africa' };
  if (me?.status === 'APPROVED' && me.profession === YOUTH_CARD_PROFESSION && me.country === YOUTH_CARD_COUNTRY) return { organization: String(me.organization) };
  fail(403, 'FORBIDDEN', 'Réservé aux opérateurs Carte Jeunes habilités.');
}

/** /partner/youth-card: GET queue; POST /partner/youth-card/:id {to, verificationRef, validUntil, note, checkedInBusinessPro, revision}. */
export async function youthCardOperatorRoutes(ctx: EngineContext, method: string, parts: string[], body: unknown) {
  const { db, actor, q } = ctx;
  const op = await assertOperator(ctx);
  const id = parts[2];
  if (method === 'GET' && !id) {
    const rows = await q(db.from('youth_card_links').select('id, user_id, status, card_last4, requested_at, attempts, verified_at, verified_by_name, verification_ref, valid_until, note, revision, card_image_path, auto_verified, recheck, rechecked_by_name, rechecked_at').order('requested_at', { ascending: true }).limit(200)) as Row[];
    const ids = [...new Set(rows.map(r => String(r.user_id)))];
    const { data: profiles } = ids.length ? await db.from('profiles').select('id, name').in('id', ids) : { data: [] };
    const names = new Map(((profiles ?? []) as Row[]).map(p => [String(p.id), String(p.name ?? '')]));
    const shaped = rows.map(r => ({ id: r.id, name: names.get(String(r.user_id)) || 'Bénéficiaire', status: effectiveStatus(r.status, r.valid_until, today()), cardLast4: r.card_last4, requestedAt: r.requested_at, attempts: r.attempts, verifiedAt: r.verified_at, verifiedBy: r.verified_by_name, verificationRef: r.verification_ref, validUntil: r.valid_until, note: r.note, revision: r.revision, hasImage: Boolean(r.card_image_path), autoVerified: Boolean(r.auto_verified), recheck: r.recheck ?? null, recheckedBy: r.rechecked_by_name ?? null, recheckedAt: r.rechecked_at ?? null }));
    return { operator: op.organization, pending: shaped.filter(r => r.status === 'pending'), toRecheck: shaped.filter(r => r.status === 'verified' && r.recheck === 'PENDING'), decided: shaped.filter(r => r.status !== 'pending').slice(-100).reverse() };
  }
  // Photo of the card, for the operator's check only (never listed, never sent to the browser without this request).
  if (method === 'GET' && id && parts[3] === 'image' && /^[0-9a-f-]{36}$/i.test(id)) {
    const row = await q(db.from('youth_card_links').select('card_image_path, card_image_mime').eq('id', id).maybeSingle()) as Row | null;
    if (!row?.card_image_path) fail(404, 'NOT_FOUND', 'Aucune photo pour cette demande.');
    const dl = await db.storage.from(YOUTH_BUCKET).download(String(row!.card_image_path));
    if (dl.error || !dl.data) { console.error('youth card download', dl.error?.message); fail(500, 'INTERNAL_ERROR', 'La photo n’a pas pu être ouverte. Réessaie.'); }
    return { mimeType: String(row!.card_image_mime ?? 'image/jpeg'), contentBase64: b64encode(new Uint8Array(await dl.data!.arrayBuffer())) };
  }
  // Re-check of an automatically accepted card: confirms it; a problem goes through suspend / revoke below.
  if (method === 'POST' && id && parts[3] === 'recheck' && /^[0-9a-f-]{36}$/i.test(id)) {
    const o = object(body);
    const link = await q(db.from('youth_card_links').select('*').eq('id', id).maybeSingle()) as Row | null;
    if (!link) fail(404, 'NOT_FOUND', 'Demande introuvable.');
    if (link!.user_id === actor.id) fail(403, 'SELF_CHECK', 'Tu ne peux pas vérifier ta propre carte.');
    if (link!.status !== 'verified' || link!.recheck !== 'PENDING') fail(409, 'INVALID_STATE', 'Cette carte n’attend pas de revérification.');
    const { data: upd, error } = await db.from('youth_card_links').update({ recheck: 'DONE', rechecked_by_name: `${actor.name} · ${op.organization}`.slice(0, 160), rechecked_at: now(), revision: Number(link!.revision) + 1, updated_at: now() }).eq('id', id).eq('revision', Number(o.revision)).eq('recheck', 'PENDING').select('id');
    if (error || !upd?.length) fail(409, 'STALE', 'Cette demande a changé entre-temps. Recharge la liste.');
    await q(db.from('youth_card_events').insert({ link_id: id, user_id: link!.user_id, action: 'RECHECKED', from_status: 'verified', to_status: 'verified', actor_id: actor.id, actor_name: `${actor.name} · ${op.organization}`.slice(0, 160), note: 'Carte acceptée automatiquement, revérifiée.' }));
    return { ok: true };
  }
  if (method !== 'POST' || !id || parts[3] || !/^[0-9a-f-]{36}$/i.test(id)) fail(404, 'NOT_FOUND', 'Demande introuvable.');
  const o = object(body);
  const link = await q(db.from('youth_card_links').select('*').eq('id', id).maybeSingle()) as Row | null;
  if (!link) fail(404, 'NOT_FOUND', 'Demande introuvable.');
  if (Number(o.revision) !== Number(link!.revision)) fail(409, 'STALE', 'Cette demande a changé entre-temps. Recharge la liste.');
  if (link!.user_id === actor.id) fail(403, 'SELF_CHECK', 'Tu ne peux pas vérifier ta propre carte.');
  const from = effectiveStatus(link!.status, link!.valid_until, today());
  const d = { to: String(o.to ?? ''), verificationRef: String(o.verificationRef ?? '').trim().slice(0, 80), validUntil: String(o.validUntil ?? '').trim(), note: String(o.note ?? '').trim().slice(0, 500), checkedInBusinessPro: o.checkedInBusinessPro === true };
  const err = decisionError(from, d, today());
  if (err) fail(400, 'INVALID_DECISION', err);
  const patch: Row = { status: d.to, note: d.note || null, revision: Number(link!.revision) + 1, updated_at: now() };
  if (link!.recheck === 'PENDING') Object.assign(patch, { recheck: 'DONE', rechecked_by_name: `${actor.name} · ${op.organization}`.slice(0, 160), rechecked_at: now() });
  if (d.to === 'verified') Object.assign(patch, { verified_by: actor.id, verified_by_name: `${actor.name} · ${op.organization}`.slice(0, 160), verified_at: now(), verification_ref: d.verificationRef, valid_until: d.validUntil || null });
  const { data: upd, error } = await db.from('youth_card_links').update(patch).eq('id', id).eq('revision', link!.revision).select('id');
  if (error || !upd?.length) fail(409, 'STALE', 'Cette demande a changé entre-temps. Recharge la liste.');
  await q(db.from('youth_card_events').insert({ link_id: id, user_id: link!.user_id, action: 'DECIDED', from_status: from, to_status: d.to, actor_id: actor.id, actor_name: `${actor.name} · ${op.organization}`.slice(0, 160), note: d.to === 'verified' ? `Réf. ${d.verificationRef}` : d.note }));
  try {
    await notifyUsers(db, [String(link!.user_id)], { title: `Carte Jeune : ${YOUTH_STATUS_LABEL[d.to as YouthStatus]}`, body: d.to === 'verified' ? 'Tes avantages Carte Jeune sont rattachés à ton compte.' : (d.note || 'Détail disponible dans Paramètres.'), dedupeKey: `youth:${id}:${patch.revision}` });
  } catch (e) { console.error('youth notify', (e as Error).message); }
  return { ok: true };
}
