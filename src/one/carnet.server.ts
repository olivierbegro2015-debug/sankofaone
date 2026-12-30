// Engine routes of the carnet de la journée (rules in carnet.ts). Module Gérer: proven registration, then an active
// TPE/PME subscription for this business (owner's choice of 16 Nov. 2026, confirmed 18 Dec.); admins bypass.
// Rows are append-only; seq makes two simultaneous writes retry, client_ref + payload hash make a replay harmless.
import type { StockArticle, StockPage } from './carnetStock';
import { CARNET_VERSION, carnetState, daySummary, payloadKey, prepareOp, type Account, type CarnetOp, type OpInput } from './carnet';
import { cashierOpError, cashierView } from './cashier';
import { creditReductions, linkedInvoiceIds } from './salesChain';
import { businessDay } from './businessDay';
import { invoiceAmount } from './insights';
import type { RecordItem } from './types';
import { COUNTRIES } from './countries';
import { b64decode, b64encode, fail, object } from './engineBase.server';
import { MAX_PHOTOS_PER_OP, MAX_PHOTO_BYTES, PHOTO_TYPES, imageMatches, type PhotoRef, type PhotoType } from './carnetPhoto';
import { sha256Hex } from './hash';
import { readPages } from './pagedRead';
import type { Business } from './types';
import type { EngineContext } from './engineContext.server';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
const toOp = (r: Row): CarnetOp => ({
  id: r.id, seq: r.seq, clientRef: r.client_ref, kind: r.kind, opDate: r.op_date, recordedAt: r.recorded_at, currency: r.currency, amount: Number(r.amount),
  received: r.received ?? {}, account: r.account, toAccount: r.to_account, customer: r.customer, allocations: r.allocations ?? [], label: r.label, reason: r.reason,
  stockId: r.stock_id ?? null, stockQuantity: r.stock_quantity == null ? null : Number(r.stock_quantity), stockBefore: r.stock_before == null ? null : Number(r.stock_before), stockAfter: r.stock_after == null ? null : Number(r.stock_after), stockWarning: r.stock_warning === true,
  cancelsId: r.cancels_id, expected: r.expected === null ? null : Number(r.expected), author: r.author_name, dueDate: r.due_date ?? null,
});

/** The whole carnet of one business, in the order it was written. */
export async function loadCarnetOps(ctx: Pick<EngineContext, 'db' | 'q'>, businessId: string): Promise<CarnetOp[]> {
  return (await readPages((a, b) => ctx.q(ctx.db.from('carnet_ops').select('*').eq('business_id', businessId).order('seq').range(a, b)) as Promise<Row[]>, 5_000_000)).map(toOp);
}

export async function assertCarnetAccess(ctx: EngineContext, business: Business) {
  const { data: staff, error: staffErr } = await ctx.db.rpc('has_role', { _user_id: ctx.actor.id, _role: 'admin' });
  if (staffErr) throw new Error(`role check ${staffErr.code}`);
  if (staff) return;
  const { data: forms, error: formsErr } = await ctx.db.from('records').select('kind,status').eq('business_id', business.id).eq('kind', 'formalizations');
  if (formsErr) throw new Error(`formalization read ${formsErr.code}`);
  const { companyFormed, moduleAllowed, KIND_MODULE } = await import('./payments');
  if (!companyFormed((forms ?? []) as { kind: string; status: string }[])) fail(403, 'COMPANY_NOT_FORMED', 'Termine d’abord la création de ton entreprise (immatriculation réalisée) avant d’utiliser ce module.');
  const { status } = await (await import('./subscription.server')).loadSubscription(ctx.db, business.id);
  if (status.state === 'PAUSED') fail(402, 'SUBSCRIPTION_PAUSED', 'Ton abonnement est en pause. Reprends-le pour utiliser le carnet.');
  if (!moduleAllowed(status.plan, KIND_MODULE['carnet'] ?? 'manage')) fail(402, 'SUBSCRIPTION_REQUIRED', 'Le carnet est réservé aux abonnés TPE ou PME.');
}

/** Avoirs des factures écrites dans le carnet : ils réduisent ce qui reste dû sur la vente. */
export async function loadCreditReductions(ctx: Pick<EngineContext, 'db' | 'q'>, businessId: string, ops: CarnetOp[]): Promise<Map<string, number>> {
  if (!linkedInvoiceIds(ops).length) return new Map();
  const credits = await readPages((a, b) => ctx.q(ctx.db.from('records').select('id,data,status').eq('business_id', businessId).eq('kind', 'invoices').in('status', ['APPROVED', 'PAID']).not('data->>creditFor', 'is', null).order('id').range(a, b)) as Promise<Row[]>, 100_000);
  if (!credits.length) return new Map();
  const credited = new Map<string, number>();
  for (const c of credits) { const id = String(c.data?.creditFor ?? '').toLowerCase(); credited.set(id, (credited.get(id) ?? 0) + invoiceAmount(c as unknown as RecordItem)); }
  const linked = linkedInvoiceIds(ops).filter(id => credited.has(id));
  if (!linked.length) return new Map();
  const originals = await ctx.q(ctx.db.from('records').select('id,data').eq('business_id', businessId).eq('kind', 'invoices').in('id', linked)) as Row[];
  return creditReductions(ops, new Map(originals.map(r => [String(r.id).toLowerCase(), invoiceAmount(r as unknown as RecordItem) - (credited.get(String(r.id).toLowerCase()) ?? 0)])));
}
const RECENT_DAYS = 45;

function parseInput(body: unknown): OpInput {
  const o = object(body);
  const num = (v: unknown) => typeof v === 'number' ? v : Number.NaN;
  const str = (v: unknown) => typeof v === 'string' ? v : '';
  const rec = o.received && typeof o.received === 'object' && !Array.isArray(o.received) ? o.received as Record<string, unknown> : null;
  return {
    clientRef: str(o.clientRef), kind: str(o.kind) as OpInput['kind'], opDate: str(o.opDate), amount: num(o.amount),
    ...(rec ? { received: { ...(rec['CASH'] !== undefined ? { CASH: num(rec['CASH']) } : {}), ...(rec['MOBILE'] !== undefined ? { MOBILE: num(rec['MOBILE']) } : {}), ...(rec['BANK'] !== undefined ? { BANK: num(rec['BANK']) } : {}) } } : {}),
    account: (str(o.account) || null) as Account | null, toAccount: (str(o.toAccount) || null) as Account | null,
    stockId: str(o.stockId) || null, stockQuantity: o.stockQuantity == null ? null : num(o.stockQuantity),
    customer: str(o.customer), label: str(o.label), reason: str(o.reason), cancelsId: str(o.cancelsId) || null, dueDate: str(o.dueDate) || null,
    ...(Array.isArray(o.allocations) ? { allocations: o.allocations.slice(0, 50).map((a: unknown) => { const x = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>; return { saleId: str(x['saleId']), amount: num(x['amount']) }; }) } : {}),
  };
}

/** Sale picker only: no costs, supplier information or other registry entries are exposed to a cashier. */
export async function loadCarnetStock(ctx: Pick<EngineContext, 'db' | 'q'>, businessId: string): Promise<StockArticle[]> {
  const rows = await readPages((a,b) => ctx.q(ctx.db.from('records').select('id,title,data').eq('business_id',businessId).eq('kind','registry').eq('status','OPEN').eq('data->>entryType','STOCK').order('id').range(a,b)) as Promise<Row[]>, 100_000);
  return rows.map(r => ({ id: String(r.id), name: String(r.data?.name ?? r.title), qty: Number(r.data?.stockQty) || 0 }));
}
/** Bounded picker for WhatsApp; never store the complete catalogue in a conversation. */
export async function loadCarnetStockPage(ctx: Pick<EngineContext, 'db' | 'q'>, businessId: string, page: number): Promise<StockPage> {
  const rows = await ctx.q(ctx.db.from('records').select('id,title,data').eq('business_id',businessId).eq('kind','registry').eq('status','OPEN').eq('data->>entryType','STOCK').order('id').range(page*8,page*8+8)) as Row[];
  return { items:rows.slice(0,8).map(r=>({id:String(r.id),name:String(r.data?.name ?? r.title).slice(0,80),qty:Number(r.data?.stockQty)||0})),more:rows.length>8,page };
}
const PHOTO_BUCKET = 'carnet-photos';
const toPhoto = (r: Row): PhotoRef => ({ id: r.id, opId: r.op_id, docType: r.doc_type });

/** Photos joined to an operation: evidence only, append-only like the carnet. Members read, the owner adds. */
async function photoRoutes(ctx: EngineContext, business: Business, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor } = ctx;
  const one = async (column: string, value: string) => {
    const { data, error } = await db.from('carnet_photos').select('*').eq('business_id', business.id).eq(column, value).maybeSingle();
    if (error) throw new Error(`carnet photo read ${error.code}`);
    return data as Row | null;
  };
  if (method === 'GET' && parts[4] && !parts[5]) {
    const row = /^[A-Za-z0-9-]{1,64}$/.test(parts[4]) ? await one('id', parts[4]) : null;
    if (!row) fail(404, 'NOT_FOUND', 'Photo introuvable.');
    const dl = await db.storage.from(PHOTO_BUCKET).download(row.storage_path);
    if (dl.error || !dl.data) { console.error('carnet photo download', dl.error?.message); fail(500, 'INTERNAL_ERROR', 'La photo n’a pas pu être ouverte. Réessaie.'); }
    return { ...toPhoto(row), mimeType: row.mime_type as string, contentBase64: b64encode(new Uint8Array(await dl.data.arrayBuffer())) };
  }
  if (method !== 'POST' || parts[4]) fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  if (business.role !== 'OWNER') fail(403, 'FORBIDDEN', 'Seul le dirigeant ajoute une photo au carnet.');
  const o = object(body);
  const str = (v: unknown) => typeof v === 'string' ? v : '';
  const clientRef = str(o.clientRef), opId = str(o.opId), mimeType = str(o.mimeType), b64 = str(o.contentBase64);
  const docType = ((PHOTO_TYPES as readonly string[]).includes(str(o.docType)) ? str(o.docType) : '') as PhotoType | '';
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(clientRef)) fail(422, 'INVALID_INPUT', 'Référence de saisie invalide.', { field: 'clientRef' });
  if (!docType) fail(422, 'INVALID_INPUT', 'Choisis le type de document.', { field: 'docType' });
  if (!/^[A-Za-z0-9-]{1,64}$/.test(opId)) fail(422, 'INVALID_INPUT', 'Opération introuvable.', { field: 'opId' });
  if (mimeType !== 'image/jpeg' && mimeType !== 'image/png') fail(422, 'INVALID_FILE', 'La photo doit être une image JPEG ou PNG.', { field: 'photo' });
  if (!b64 || b64.length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4 || b64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) fail(422, 'INVALID_FILE', 'Photo invalide ou trop lourde (3 Mo maximum).', { field: 'photo' });
  const bytes = b64decode(b64);
  if (!bytes.length || bytes.length > MAX_PHOTO_BYTES || !imageMatches(mimeType, bytes)) fail(422, 'INVALID_FILE', 'Ce fichier n’est pas une photo lisible.', { field: 'photo' });
  const { data: op, error: opErr } = await db.from('carnet_ops').select('id').eq('business_id', business.id).eq('id', opId).maybeSingle();
  if (opErr) throw new Error(`carnet op read ${opErr.code}`);
  if (!op) fail(422, 'INVALID_INPUT', 'Opération introuvable.', { field: 'opId' });
  const checksum = await sha256Hex(bytes);
  // Replay: same reference and same photo → the first result; same reference with another photo → refused.
  const replay = (row: Row) => {
    if (row.checksum !== checksum || row.op_id !== opId) fail(409, 'REPLAY_CONFLICT', 'Cette photo a déjà été envoyée pour une autre opération. Recharge le carnet.');
    return { photo: toPhoto(row), replayed: true };
  };
  const same = await one('client_ref', clientRef);
  if (same) return replay(same);
  const { data: onOp, error: listErr } = await db.from('carnet_photos').select('id,op_id,doc_type,checksum').eq('business_id', business.id).eq('op_id', opId).order('recorded_at').limit(MAX_PHOTOS_PER_OP + 1);
  if (listErr) throw new Error(`carnet photo list ${listErr.code}`);
  const twin = ((onOp ?? []) as Row[]).find(p => p.checksum === checksum);
  if (twin) return { photo: toPhoto(twin), replayed: true };
  if ((onOp ?? []).length >= MAX_PHOTOS_PER_OP) fail(422, 'TOO_MANY', `Cette opération a déjà ${MAX_PHOTOS_PER_OP} photos.`, { field: 'photo' });
  const id = crypto.randomUUID(); const storagePath = `${business.id}/${id}`;
  const up = await db.storage.from(PHOTO_BUCKET).upload(storagePath, bytes, { contentType: mimeType, upsert: false });
  if (up.error) { console.error('carnet photo upload', up.error.message); fail(500, 'INTERNAL_ERROR', 'La photo n’a pas pu être enregistrée. Réessaie.'); }
  const { data: row, error } = await db.from('carnet_photos').insert({
    id, business_id: business.id, op_id: opId, client_ref: clientRef, doc_type: docType, mime_type: mimeType, size: bytes.length, checksum, storage_path: storagePath,
    author_id: actor.id, author_name: actor.name.slice(0, 200) || 'Dirigeant',
  }).select('*').single();
  if (!error) return { photo: toPhoto(row), replayed: false };
  // The row was not written: the file must not stay behind without its record.
  const rm = await db.storage.from(PHOTO_BUCKET).remove([storagePath]);
  if (rm.error) console.error('carnet photo cleanup', rm.error.message);
  if (error.code === '23505') { const again = await one('client_ref', clientRef); if (again) return replay(again); }
  console.error('carnet photo insert', error.code);
  fail(500, 'INTERNAL_ERROR', 'La photo n’a pas pu être enregistrée. Réessaie.');
}

export async function carnetRoutes(ctx: EngineContext, business: Business, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q } = ctx;
  await assertCarnetAccess(ctx, business);
  const currency = COUNTRIES.find(c => c.code === business.country)?.currency ?? 'XOF';
  const load = () => loadCarnetOps(ctx, business.id);
  const cashier = business.role === 'CASHIER';
  const canWrite = business.role === 'OWNER' || cashier;
  const view = async (ops: CarnetOp[]) => { const v = await fullView(ops); return cashier ? cashierView(v) : v; };
  const fullView = async (ops: CarnetOp[]) => {
    const today = businessDay(business.country);
    const from = new Date(Date.now() - RECENT_DAYS * 86_400_000).toISOString().slice(0, 10);
    // A photo is always recorded after its operation, and an operation at most one day before its date: this window covers every recent operation.
    const since = new Date(Date.now() - (RECENT_DAYS + 2) * 86_400_000).toISOString();
    const photos = await readPages((a, b) => q(db.from('carnet_photos').select('id,op_id,doc_type').eq('business_id', business.id).gte('recorded_at', since).order('recorded_at').order('id').range(a, b)) as Promise<Row[]>, 200_000);
    const byOp = new Map<string, PhotoRef[]>();
    for (const p of photos) { const list = byOp.get(p.op_id) ?? []; list.push(toPhoto(p)); byOp.set(p.op_id, list); }
    // Recent operations only on screen; the figures above are computed on the whole carnet.
    return { stock: await loadCarnetStock(ctx, business.id), currency, today, state: carnetState(ops, await loadCreditReductions(ctx, business.id, ops)), lastKnownAt: ops.reduce<string | null>((d, o) => (d === null || o.recordedAt > d ? o.recordedAt : d), null), day: daySummary(ops, today), ops: ops.filter(o => o.opDate >= from).reverse().map(o => ({ ...o, photos: byOp.get(o.id) ?? [] })), total: ops.length, canWrite, version: CARNET_VERSION, maxPhotos: MAX_PHOTOS_PER_OP, invoiceLinks: linkedInvoiceIds(ops) };
  };
  if (method === 'GET' && parts[3] === 'stock' && /^[0-9]{1,8}$/.test(parts[4] ?? '') && !parts[5]) return loadCarnetStockPage(ctx, business.id, Number(parts[4]));
  if (parts[3] === 'photos') { if (cashier) fail(403, 'FORBIDDEN', 'Les photos du carnet sont réservées au dirigeant.'); return photoRoutes(ctx, business, method, parts, body); }
  if (method === 'GET' && !parts[3]) return view(await load());
  if (method !== 'POST' || parts[3]) fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  if (!canWrite) fail(403, 'FORBIDDEN', 'Seuls le dirigeant et le caissier écrivent dans le carnet.');
  const input = parseInput(body);
  const hash = await sha256Hex(payloadKey(input));
  // Le jour de l’entreprise. Le caissier garde aussi la date de Greenwich si elle est en retard (saisie juste après minuit).
  const latest = businessDay(business.country);
  const utcDay = new Date().toISOString().slice(0, 10);
  if (cashier) {
    const refused = cashierOpError(input, utcDay < latest ? utcDay : latest, latest);
    // Sent again a day later: what this cashier already wrote is confirmed (nothing new is written), anything else stays refused.
    if (refused?.field === 'opDate') {
      const { data: mine, error: mineErr } = await db.from('carnet_ops').select('id').eq('business_id', business.id).eq('client_ref', input.clientRef).eq('payload_hash', hash).eq('author_id', actor.id).maybeSingle();
      if (mineErr) throw new Error(`carnet replay read ${mineErr.code}`);
      if (mine) { const ops = await load(); return { ...(await view(ops)), op: ops.find(o => o.id === mine.id), replayed: true }; }
    }
    if (refused) fail(403, 'CASHIER_LIMITED', refused.message, { field: refused.field });
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const ops = await load();
    // Replay (API-02): same reference and same content → the first result; same reference, other content → refused, nothing written.
    const { data: same, error: sameErr } = await db.from('carnet_ops').select('id,payload_hash').eq('business_id', business.id).eq('client_ref', input.clientRef).maybeSingle();
    if (sameErr) throw new Error(`carnet replay read ${sameErr.code}`);
    if (same) {
      if (same.payload_hash !== hash) fail(409, 'REPLAY_CONFLICT', 'Cette saisie a déjà été envoyée avec d’autres valeurs. Recharge le carnet avant de recommencer.');
      return { ...(await view(ops)), op: ops.find(o => o.id === same.id), replayed: true };
    }
    const r = prepareOp(ops, input, latest, currency, await loadCreditReductions(ctx, business.id, ops));
    if ('error' in r) fail(422, 'INVALID_INPUT', r.error.message, { field: r.error.field });
    const p = r.op;
    // Le rang suit exactement l’historique qui vient d’être vérifié : une écriture arrivée entre-temps (clôture,
    // règlement) prend ce rang, l’insertion échoue (23505) et tout est relu puis revérifié.
    const nextSeq = ops.reduce((m, o) => Math.max(m, o.seq), 0) + 1;
    const { data: row, error } = await db.from('carnet_ops').insert({
      business_id: business.id, seq: nextSeq, client_ref: p.clientRef, payload_hash: hash, kind: p.kind, op_date: p.opDate, currency: p.currency,
      amount: p.amount, received: p.received, account: p.account, to_account: p.toAccount, customer: p.customer.slice(0, 120), allocations: p.allocations, label: p.label, reason: p.reason,
      stock_id: p.stockId ?? null, stock_quantity: p.stockQuantity ?? null,
      cancels_id: p.cancelsId, expected: p.expected, due_date: p.dueDate ?? null, rules_version: CARNET_VERSION, author_id: actor.id, author_name: actor.name.slice(0, 200) || (cashier ? 'Caissier' : 'Dirigeant'),
    }).select('*').single();
    if (!error) { const op = toOp(row); return { ...(await view([...ops, op])), op, replayed: false }; }
    // 23505: another write took this rank (or this reference) meanwhile → read again and re-check everything.
    if (error.code === '22023' && input.stockId) fail(422, 'INVALID_STOCK', 'Cet article n’est plus disponible dans ton stock. Actualise et choisis à nouveau.', { field: 'stockQuantity' });
    if (error.code !== '23505') { console.error('carnet insert', error.code); fail(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.'); }
  }
  fail(409, 'BUSY', 'Le carnet est en cours d’écriture sur un autre appareil. Réessaie dans un instant.');
}
