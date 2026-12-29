// Coffre hors connexion V5.4 : IndexedDB chiffré (AES-GCM 256, clé PBKDF2-SHA256 dérivée d'une phrase secrète locale).
// Activation volontaire par appareil et par compte. La clé n'existe qu'en mémoire : jamais en localStorage,
// sessionStorage, cookie, IndexedDB ni service worker. Format partagé avec public/offline.js (écran de secours).
import { minimizeSnapshot, nextSyncState, sanitizeDraftFields, SYNC_ENTITY, SYNC_INTENT, type OfflineDraftField, type SyncCommand, type SyncState, type VaultSnapshot } from './offlineSync';
import { CARNET_DRAFT_MAX, afterRetry, compactView, isViewCopy, nextCarnetState, sanitizeCarnetDraft, sanitizeCarnetInput, type CarnetDraft, type CarnetDraftState, type CarnetSendResult, type CarnetView, type CarnetViewCopy } from './carnetOffline';
import type { OpInput } from './carnet';
import { autoSendable, CENSUS_DRAFT_MAX, censusBody, draftName, nextCensusState, sanitizeCensusDraft, type CensusDraft, type CensusDraftState, type CensusSendResult } from './desk/offlineCensus';

export const VAULT_DB = 'sankofa-offline-vault';
export const VAULT_DB_VERSION = 1;
export const PBKDF2_ITERATIONS = 310_000;
export const MIN_PASSPHRASE = 12;
export const VAULT_TTL_DAYS = 30;
export const MAX_OPS = 50;
export const MAX_ITEM_BYTES = 200_000;
export const IDLE_LOCK_MS = 10 * 60_000;
export const HIDDEN_LOCK_MS = 60_000;
const CHECK_PLAINTEXT = 'sankofa-vault-check-v1';
const CHANNEL = 'sankofa-offline';

export type VaultStatus = 'unsupported' | 'off' | 'locked' | 'unlocked';
export class VaultError extends Error { constructor(public code: 'UNSUPPORTED' | 'WEAK_PASSPHRASE' | 'LOCKED' | 'QUOTA' | 'TOO_LARGE' | 'WRONG_ACCOUNT' | 'CORRUPTED' | 'EXISTS', message: string) { super(message); } }

interface VaultMeta { userId: string; v: 1; salt: string; iterations: number; check: { iv: string; ct: string }; createdAt: string; ttlDays: number; lastSyncedAt?: string }
interface VaultItem { key: string; userId: string; businessId: string; type: 'snapshot' | 'op' | 'census' | 'form' | 'carnet' | 'carnetview'; id: string; iv: string; ct: string; state?: SyncState | CensusDraftState | CarnetDraftState | undefined; updatedAt: string; expiresAt: string }
export interface LocalOp extends SyncCommand { state: SyncState; message?: string | undefined; server?: { fields: Partial<Record<OfflineDraftField, string>>; revision: number; title?: string | undefined } | undefined; draftTitle?: string | undefined }

// ---------- encodage + cryptographie (pur, testable) ----------
const b64 = (u: Uint8Array) => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const enc = new TextEncoder(); const dec = new TextDecoder();
export const aad = (userId: string, businessId: string, resource: string) => enc.encode(`sankofa-vault/v1|${userId}|${businessId}|${resource}`);

export async function deriveKey(passphrase: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function seal(key: CryptoKey, data: unknown, additional: Uint8Array) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: additional as BufferSource }, key, enc.encode(JSON.stringify(data))));
  return { iv: b64(iv), ct: b64(ct) };
}
export async function open<T>(key: CryptoKey, box: { iv: string; ct: string }, additional: Uint8Array): Promise<T> {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) as BufferSource, additionalData: additional as BufferSource }, key, unb64(box.ct) as BufferSource);
  return JSON.parse(dec.decode(pt)) as T;
}

// ---------- IndexedDB ----------
export const vaultSupported = () => typeof indexedDB !== 'undefined' && typeof crypto !== 'undefined' && Boolean(crypto.subtle);
let dbPromise: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (!vaultSupported()) return Promise.reject(new VaultError('UNSUPPORTED', 'Ce navigateur ne permet pas le coffre hors connexion (navigation privée ou stockage désactivé).'));
  return dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(VAULT_DB, VAULT_DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('vaults')) d.createObjectStore('vaults', { keyPath: 'userId' });
      if (!d.objectStoreNames.contains('items')) d.createObjectStore('items', { keyPath: 'key' }).createIndex('byUser', 'userId');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbPromise = null; reject(new VaultError('UNSUPPORTED', 'Le stockage de l’appareil est indisponible.')); };
  });
}
/** Une écriture n'est « enregistrée » qu'après la fin (commit) de la transaction. */
async function tx<T>(stores: string[], mode: IDBTransactionMode, work: (t: IDBTransaction) => T | Promise<T>): Promise<T> {
  const d = await db();
  return new Promise<T>((resolve, reject) => {
    const t = d.transaction(stores, mode); let out: T;
    Promise.resolve(work(t)).then(v => { out = v; }, e => { try { t.abort(); } catch { /* déjà terminée */ } reject(e); });
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error?.name === 'QuotaExceededError' ? new VaultError('QUOTA', 'Espace de stockage plein : ta version précédente est conservée. Libère de l’espace puis réessaie.') : t.error);
    t.onabort = () => reject(t.error ?? new Error('Transaction annulée.'));
  });
}
const req = <T>(r: IDBRequest<T>) => new Promise<T>((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });

// ---------- session en mémoire ----------
let session: { userId: string; key: CryptoKey; idle?: ReturnType<typeof setTimeout>; hidden?: ReturnType<typeof setTimeout> } | null = null;
const emit = () => { try { window.dispatchEvent(new Event('one:vault')); new BroadcastChannel(CHANNEL).postMessage({ type: 'changed' }); } catch { /* environnement sans BroadcastChannel */ } };
function touch() {
  if (!session) return;
  if (session.idle) clearTimeout(session.idle);
  session.idle = setTimeout(lockVault, IDLE_LOCK_MS);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (!session) return;
  if (document.visibilityState === 'hidden') session.hidden = setTimeout(lockVault, HIDDEN_LOCK_MS);
  else if (session.hidden) clearTimeout(session.hidden);
});
if (typeof BroadcastChannel !== 'undefined') try { new BroadcastChannel(CHANNEL).onmessage = () => window.dispatchEvent(new Event('one:vault')); } catch { /* ignore */ }

export function lockVault() { if (session?.idle) clearTimeout(session.idle); if (session?.hidden) clearTimeout(session.hidden); session = null; emit(); }
const keyFor = (userId: string) => { if (!session || session.userId !== userId) throw new VaultError('LOCKED', 'Déverrouille ton coffre hors connexion.'); touch(); return session.key; };
export const unlockedFor = (userId: string) => Boolean(session && session.userId === userId);

async function meta(userId: string): Promise<VaultMeta | undefined> { return tx(['vaults'], 'readonly', t => req(t.objectStore('vaults').get(userId))) as Promise<VaultMeta | undefined>; }

export async function vaultStatus(userId: string): Promise<VaultStatus> {
  if (!vaultSupported()) return 'unsupported';
  try { if (!(await meta(userId))) return 'off'; } catch { return 'unsupported'; }
  return unlockedFor(userId) ? 'unlocked' : 'locked';
}

export async function enableVault(userId: string, passphrase: string) {
  if (passphrase.length < MIN_PASSPHRASE) throw new VaultError('WEAK_PASSPHRASE', `La phrase secrète doit contenir au moins ${MIN_PASSPHRASE} caractères.`);
  if (await meta(userId)) throw new VaultError('EXISTS', 'Le coffre est déjà activé sur cet appareil.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(passphrase, salt);
  const check = await seal(key, CHECK_PLAINTEXT, aad(userId, '-', 'check'));
  const m: VaultMeta = { userId, v: 1, salt: b64(salt), iterations: PBKDF2_ITERATIONS, check, createdAt: new Date().toISOString(), ttlDays: VAULT_TTL_DAYS };
  await tx(['vaults'], 'readwrite', t => { t.objectStore('vaults').add(m); });
  lockVault(); session = { userId, key }; touch(); emit();
}

/** Mauvaise phrase = refus sans détail. Purge aussi les éléments expirés. */
export async function unlockVault(userId: string, passphrase: string): Promise<boolean> {
  const m = await meta(userId); if (!m) return false;
  const key = await deriveKey(passphrase, unb64(m.salt), m.iterations);
  try { if ((await open<string>(key, m.check, aad(userId, '-', 'check'))) !== CHECK_PLAINTEXT) return false; } catch { return false; }
  lockVault(); session = { userId, key }; touch();
  await purgeExpired(userId); emit();
  return true;
}

export async function wipeVault(userId: string) {
  await tx(['vaults', 'items'], 'readwrite', async t => {
    t.objectStore('vaults').delete(userId);
    const keys = await req(t.objectStore('items').index('byUser').getAllKeys(userId));
    for (const k of keys) t.objectStore('items').delete(k);
  });
  if (session?.userId === userId) lockVault(); else emit();
}

async function items(userId: string): Promise<VaultItem[]> { return tx(['items'], 'readonly', t => req(t.objectStore('items').index('byUser').getAll(userId))) as Promise<VaultItem[]>; }
async function purgeExpired(userId: string) {
  const now = Date.now(); const old = (await items(userId)).filter(i => Date.parse(i.expiresAt) < now && (i.type === 'snapshot' || i.type === 'form' || i.type === 'carnetview' || i.state === 'SYNCED'));
  if (old.length) await tx(['items'], 'readwrite', t => { for (const i of old) t.objectStore('items').delete(i.key); });
}
async function putItem(userId: string, businessId: string, type: VaultItem['type'], id: string, data: unknown, state?: VaultItem['state']) {
  const key = keyFor(userId);
  const box = await seal(key, data, aad(userId, businessId, `${type}:${id}`));
  if (box.ct.length > MAX_ITEM_BYTES) throw new VaultError('TOO_LARGE', 'Ce contenu est trop volumineux pour le coffre hors connexion.');
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate().catch(() => ({ usage: 0, quota: 0 }));
    if (quota && usage + box.ct.length > quota * 0.9) throw new VaultError('QUOTA', 'Espace de stockage presque plein : ta version précédente est conservée. Libère de l’espace puis réessaie.');
  }
  const now = new Date(); const item: VaultItem = { key: `${userId}:${type}:${id}`, userId, businessId, type, id, ...box, state, updatedAt: now.toISOString(), expiresAt: new Date(now.getTime() + VAULT_TTL_DAYS * 864e5).toISOString() };
  await tx(['items'], 'readwrite', t => { t.objectStore('items').put(item); });
  emit();
}

// ---------- instantané minimisé ----------
export async function saveSnapshot(userId: string, businesses: unknown[], records: unknown[]) {
  if (!unlockedFor(userId)) return;
  await putItem(userId, '-', 'snapshot', 'workspace', minimizeSnapshot(businesses, records));
}
export async function readSnapshot(userId: string): Promise<VaultSnapshot | null> {
  const key = keyFor(userId);
  const it = (await items(userId)).find(i => i.type === 'snapshot');
  if (!it) return null;
  try { return await open<VaultSnapshot>(key, it, aad(userId, it.businessId, `snapshot:${it.id}`)); } catch { throw new VaultError('CORRUPTED', 'L’instantané local est illisible ; il sera remplacé à la prochaine connexion.'); }
}

// ---------- brouillons locaux ----------
export async function pendingSummary(userId: string): Promise<{ pending: number; attention: number }> {
  try { const ops = (await items(userId)).filter(i => i.type === 'op'); return { pending: ops.filter(o => o.state !== 'SYNCED').length, attention: ops.filter(o => o.state === 'CONFLICT' || o.state === 'UNKNOWN_RESULT' || o.state === 'REJECTED').length }; }
  catch { return { pending: 0, attention: 0 }; }
}
export async function listOps(userId: string): Promise<LocalOp[]> {
  const key = keyFor(userId);
  const out: LocalOp[] = [];
  for (const it of (await items(userId)).filter(i => i.type === 'op')) {
    try { const op = await open<LocalOp>(key, it, aad(userId, it.businessId, `op:${it.id}`)); if (op.userId === userId) out.push({ ...op, state: it.state === 'SYNC_CHECK' && op.state === 'SYNC_CHECK' ? 'UNKNOWN_RESULT' : op.state }); } catch { /* élément illisible : ignoré, jamais envoyé */ }
  }
  return out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export async function saveOp(op: LocalOp) {
  if (op.state === 'LOCAL_DRAFT' || op.state === 'QUEUED') {
    const others = (await listOps(op.userId)).filter(o => o.operationId !== op.operationId && o.state !== 'SYNCED');
    if (others.length >= MAX_OPS) throw new VaultError('QUOTA', `Trop de brouillons locaux (${MAX_OPS} au maximum). Synchronise-les d’abord.`);
  }
  await putItem(op.userId, op.businessId, 'op', op.operationId, op, op.state);
}
export async function deleteOp(userId: string, operationId: string) {
  keyFor(userId);
  await tx(['items'], 'readwrite', t => { t.objectStore('items').delete(`${userId}:op:${operationId}`); }); emit();
}

/** Prépare localement les champs autorisés d'un brouillon (aucun envoi). Fusionne avec un brouillon local non transmis du même dossier. */
export async function saveLocalDraft(input: { userId: string; businessId: string; recordId: string; baseRevision: number; fields: Record<string, unknown>; title?: string | undefined }) {
  const fields = sanitizeDraftFields(input.fields);
  if (!Object.keys(fields).length) throw new Error('Aucun champ autorisé hors connexion.');
  const existing = (await listOps(input.userId)).find(o => o.entityId === input.recordId && (o.state === 'LOCAL_DRAFT' || o.state === 'QUEUED'));
  const op: LocalOp = existing ? { ...existing, fields: { ...existing.fields, ...fields }, state: 'QUEUED' } : {
    operationId: crypto.randomUUID(), userId: input.userId, businessId: input.businessId, entity: SYNC_ENTITY, entityId: input.recordId,
    intent: SYNC_INTENT, fields, baseRevision: input.baseRevision, createdAt: new Date().toISOString(), state: 'QUEUED', draftTitle: input.title,
  };
  await saveOp(op);
  return op;
}

export type SendResult = { ok: true; result?: unknown } | { ok: false; status?: number | undefined; code?: string | undefined; message?: string | undefined; details?: unknown };
const command = (op: LocalOp): SyncCommand => ({ operationId: op.operationId, userId: op.userId, businessId: op.businessId, entity: op.entity, entityId: op.entityId, intent: op.intent, fields: op.fields, baseRevision: op.baseRevision, createdAt: op.createdAt });

/**
 * Synchronisation manuelle, un seul onglet à la fois (Web Locks). Chaque commande garde son operationId :
 * le serveur la déduplique, donc une vérification d'un résultat inconnu ne peut jamais créer de doublon.
 */
export async function syncNow(userId: string, send: (cmd: SyncCommand) => Promise<SendResult>, opts: { includeUnknown?: string } = {}): Promise<{ sent: number; busy?: boolean; stopped?: string | undefined }> {
  keyFor(userId);
  const run = async () => {
    let sent = 0;
    for (const op of await listOps(userId)) {
      const eligible = op.state === 'QUEUED' || op.state === 'LOCAL_DRAFT' || (op.state === 'UNKNOWN_RESULT' && opts.includeUnknown === op.operationId);
      if (!eligible) continue;
      if (!unlockedFor(userId)) return { sent, stopped: 'Le coffre a été verrouillé.' };
      await saveOp({ ...op, state: 'SYNC_CHECK' });
      let r: SendResult;
      try { r = await send(command(op)); } catch { r = { ok: false }; }
      const state = nextSyncState(r.ok ? { ok: true } : { ok: false, status: r.status, code: r.code });
      const details = !r.ok && r.details && typeof r.details === 'object' ? r.details as { serverFields?: Record<string, string>; serverRevision?: number; serverTitle?: string } : undefined;
      await saveOp({ ...op, state, message: r.ok ? undefined : r.message, server: details && Number.isSafeInteger(details.serverRevision) ? { fields: sanitizeDraftFields(details.serverFields), revision: details.serverRevision!, title: details.serverTitle } : op.server });
      if (state === 'SYNCED') sent++;
      if (state === 'QUEUED') return { sent, stopped: r.ok ? undefined : (r as { message?: string }).message || 'Reconnecte-toi puis réessaie.' };
      if (state === 'UNKNOWN_RESULT') return { sent, stopped: 'La connexion a été interrompue : vérifie ce brouillon avant de continuer.' };
    }
    if (sent) { const m = await meta(userId); if (m) await tx(['vaults'], 'readwrite', t => { t.objectStore('vaults').put({ ...m, lastSyncedAt: new Date().toISOString() }); }); emit(); }
    return { sent };
  };
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (!locks) return run();
  return (await locks.request('sankofa-offline-sync', { ifAvailable: true }, async lock => lock ? run() : { sent: 0, busy: true })) as { sent: number; busy?: boolean; stopped?: string | undefined };
}

/** Conflit : repartir de la version serveur avec les seuls champs choisis (nouvelle opération, jamais d'écrasement implicite). */
export async function resolveConflict(userId: string, operationId: string, keep: OfflineDraftField[]) {
  const op = (await listOps(userId)).find(o => o.operationId === operationId);
  if (!op || op.state !== 'CONFLICT' || !op.server) throw new Error('Aucun conflit à résoudre.');
  await deleteOp(userId, operationId);
  const fields = Object.fromEntries(keep.filter(k => k in op.fields).map(k => [k, op.fields[k]!]));
  if (!Object.keys(fields).length) return null; // « Conserver la version serveur »
  return saveLocalDraft({ userId, businessId: op.businessId, recordId: op.entityId, baseRevision: op.server.revision, fields, title: op.draftTitle });
}

// ---------- réponses de formulaires privés (dossier de financement…) ----------
/** Formulaires dont les réponses peuvent être gardées, chiffrées, sur l'appareil. Rien n'est jamais gardé en clair. */
export type FormDraftKind = 'funding' | 'guarantee';
const formId = (form: FormDraftKind, businessId: string) => `${form}:${businessId}`;
/** Garde les réponses seulement si le coffre de ce compte est ouvert ; sinon rien n'est écrit (retour false). */
export async function saveFormDraft(userId: string, businessId: string, form: FormDraftKind, data: unknown): Promise<boolean> {
  if (!unlockedFor(userId)) return false;
  await putItem(userId, businessId, 'form', formId(form, businessId), data);
  return true;
}
/** Relit les réponses gardées ; coffre fermé, autre compte ou élément illisible = null. */
export async function readFormDraft<T>(userId: string, businessId: string, form: FormDraftKind): Promise<T | null> {
  if (!unlockedFor(userId)) return null;
  const key = keyFor(userId); const id = formId(form, businessId);
  const it = (await items(userId)).find(i => i.type === 'form' && i.id === id && i.businessId === businessId);
  if (!it) return null;
  try { return await open<T>(key, it, aad(userId, businessId, `form:${id}`)); } catch { return null; }
}
export async function deleteFormDraft(userId: string, businessId: string, form: FormDraftKind) {
  await tx(['items'], 'readwrite', t => { t.objectStore('items').delete(`${userId}:form:${formId(form, businessId)}`); }); emit();
}

// ---------- brouillons de recensement du guichet (mode agent hors connexion) ----------
const DESK_BIZ = 'desk';
/** Nombre de recensements gardés (sans déverrouiller : rien n'est déchiffré). */
export async function censusDraftCount(userId: string): Promise<number> {
  try { return (await items(userId)).filter(i => i.type === 'census').length; } catch { return 0; }
}
export async function listCensusDrafts(userId: string): Promise<CensusDraft[]> {
  const key = keyFor(userId);
  const out: CensusDraft[] = [];
  for (const it of (await items(userId)).filter(i => i.type === 'census')) {
    try {
      const d = sanitizeCensusDraft(await open<unknown>(key, it, aad(userId, DESK_BIZ, `census:${it.id}`)));
      // Un envoi coupé en plein vol (onglet fermé) devient « à renvoyer » : le renvoi garde le même identifiant.
      if (d && d.userId === userId && d.id === it.id) out.push({ ...d, state: d.state === 'SYNC_CHECK' ? 'UNKNOWN_RESULT' : d.state });
    } catch { /* élément illisible : ignoré, jamais envoyé */ }
  }
  return out.sort((x, y) => x.savedAt.localeCompare(y.savedAt));
}
export async function saveCensusDraft(draft: CensusDraft) {
  const clean = sanitizeCensusDraft(draft);
  if (!clean) throw new Error('Brouillon de recensement invalide.');
  const others = (await listCensusDrafts(clean.userId)).filter(d => d.id !== clean.id);
  if (others.length >= CENSUS_DRAFT_MAX) throw new VaultError('QUOTA', `Trop de recensements gardés sur ce téléphone (${CENSUS_DRAFT_MAX} au maximum). Envoie-les d’abord.`);
  await putItem(clean.userId, DESK_BIZ, 'census', clean.id, clean, clean.state);
  return clean;
}
export async function deleteCensusDraft(userId: string, id: string) {
  keyFor(userId);
  await tx(['items'], 'readwrite', t => { t.objectStore('items').delete(`${userId}:census:${id}`); }); emit();
}

/**
 * Envoi manuel des recensements gardés, un onglet à la fois. Chaque brouillon garde son identifiant d'envoi :
 * un renvoi après coupure rend le recensement déjà créé, jamais un second. Un brouillon enregistré est effacé du téléphone.
 * `only` + `confirmNotDuplicate` : l'agent a vérifié les doublons possibles d'un brouillon et confirme.
 */
export async function sendCensusDrafts(userId: string, deskKey: string, send: (body: ReturnType<typeof censusBody>) => Promise<CensusSendResult>, opts: { only?: string; confirmNotDuplicate?: boolean } = {}): Promise<{ created: { id: string; reference: string; name: string }[]; busy?: boolean; stopped?: string | undefined }> {
  keyFor(userId);
  const run = async () => {
    const created: { id: string; reference: string; name: string }[] = [];
    for (const d of await listCensusDrafts(userId)) {
      if (d.deskKey !== deskKey) continue;
      if (opts.only ? d.id !== opts.only || d.state === 'REJECTED' : !autoSendable(d)) continue;
      if (!unlockedFor(userId)) return { created, stopped: 'Le coffre a été verrouillé.' };
      await saveCensusDraft({ ...d, state: 'SYNC_CHECK', updatedAt: new Date().toISOString() });
      let r: CensusSendResult;
      try { r = await send(censusBody(d.a, d.b, d.c, d.id, Boolean(opts.only && opts.confirmNotDuplicate))); } catch { r = { ok: false }; }
      const next = nextCensusState(r);
      if (next === 'SENT' && r.ok && r.result.created) { await deleteCensusDraft(userId, d.id); created.push({ id: r.result.created.id, reference: r.result.created.reference, name: r.result.created.name || draftName(d) }); continue; }
      await saveCensusDraft({ ...d, state: next === 'SENT' ? 'QUEUED' : next, updatedAt: new Date().toISOString(), message: r.ok ? undefined : r.message, duplicates: r.ok ? r.result.duplicates : undefined });
      if (next === 'QUEUED') return { created, stopped: r.ok ? undefined : r.message || 'Pas de connexion : réessaie dès que le réseau revient.' };
      if (next === 'UNKNOWN_RESULT') return { created, stopped: 'La connexion a été coupée pendant l’envoi. Renvoie quand le réseau revient : il ne sera pas créé deux fois.' };
    }
    return { created };
  };
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (!locks) return run();
  return (await locks.request('sankofa-offline-sync', { ifAvailable: true }, async lock => lock ? run() : { created: [], busy: true })) as { created: { id: string; reference: string; name: string }[]; busy?: boolean; stopped?: string | undefined };
}

// ---------- carnet de la journée hors connexion (règles dans carnetOffline.ts) ----------
/** Nombre d'opérations du carnet gardées pour cette entreprise (sans déverrouiller : rien n'est déchiffré). */
export async function carnetDraftCount(userId: string, businessId?: string): Promise<number> {
  try { return (await items(userId)).filter(i => i.type === 'carnet' && (!businessId || i.businessId === businessId)).length; } catch { return 0; }
}
export async function listCarnetDrafts(userId: string, businessId: string): Promise<CarnetDraft[]> {
  const key = keyFor(userId);
  const out: CarnetDraft[] = [];
  for (const it of (await items(userId)).filter(i => i.type === 'carnet' && i.businessId === businessId)) {
    try {
      const d = sanitizeCarnetDraft(await open<unknown>(key, it, aad(userId, businessId, `carnet:${it.id}`)));
      // Un envoi coupé en plein vol (onglet fermé) devient « à renvoyer » : le renvoi garde la même référence.
      if (d && d.userId === userId && d.businessId === businessId && d.id === it.id) out.push({ ...d, state: d.state === 'SYNC_CHECK' ? 'UNKNOWN_RESULT' : d.state });
    } catch { /* élément illisible : ignoré, jamais envoyé */ }
  }
  return out.sort((x, y) => x.savedAt.localeCompare(y.savedAt) || x.id.localeCompare(y.id));
}
export async function saveCarnetDraft(draft: CarnetDraft) {
  const clean = sanitizeCarnetDraft(draft);
  if (!clean) throw new Error('Cette opération ne peut pas être gardée sur cet appareil.');
  const others = (await listCarnetDrafts(clean.userId, clean.businessId)).filter(d => d.id !== clean.id);
  if (others.length >= CARNET_DRAFT_MAX) throw new VaultError('QUOTA', `Trop d’opérations gardées sur ce téléphone (${CARNET_DRAFT_MAX} au maximum). Envoie-les d’abord.`);
  await putItem(clean.userId, clean.businessId, 'carnet', clean.id, clean, clean.state);
  return clean;
}
export async function deleteCarnetDraft(userId: string, id: string) {
  keyFor(userId);
  await tx(['items'], 'readwrite', t => { t.objectStore('items').delete(`${userId}:carnet:${id}`); }); emit();
}
/**
 * Envoi manuel des opérations gardées, dans l'ordre de saisie, un onglet à la fois. L'envoi s'arrête à la première
 * opération qui n'est pas écrite : une suivante peut en dépendre (un règlement après sa vente). Une opération écrite
 * est effacée de l'appareil ; la reprise repart donc de la première non écrite, avec sa référence d'origine.
 */
export async function sendCarnetDrafts(userId: string, businessId: string, send: (input: OpInput) => Promise<CarnetSendResult>): Promise<{ sent: number; busy?: boolean; stopped?: string | undefined }> {
  keyFor(userId);
  const run = async () => {
    let sent = 0;
    for (const d of await listCarnetDrafts(userId, businessId)) {
      if (!unlockedFor(userId)) return { sent, stopped: 'Le coffre a été verrouillé.' };
      if (d.state === 'REJECTED') return { sent, stopped: 'Une opération a été refusée : corrige-la ou retire-la, puis renvoie les suivantes.' };
      const input = sanitizeCarnetInput(d.input);
      if (!input) return { sent, stopped: 'Une opération gardée est illisible : retire-la puis renvoie les suivantes.' };
      await saveCarnetDraft({ ...d, state: 'SYNC_CHECK', updatedAt: new Date().toISOString() });
      let r: CarnetSendResult;
      try { r = await send(input); } catch { r = { ok: false }; }
      const next = nextCarnetState(r);
      if (next === 'SENT') { await deleteCarnetDraft(userId, d.id); sent++; continue; }
      await saveCarnetDraft({ ...d, state: afterRetry(d.state, next), updatedAt: new Date().toISOString(), message: r.ok ? undefined : r.message });
      if (next === 'QUEUED') return { sent, stopped: (!r.ok && r.message) || 'Pas de connexion : réessaie dès que le réseau revient.' };
      if (next === 'UNKNOWN_RESULT') return { sent, stopped: 'La connexion a été coupée pendant l’envoi. Renvoie quand le réseau revient : rien ne sera écrit deux fois.' };
      return { sent, stopped: 'Une opération a été refusée : corrige-la ou retire-la, puis renvoie les suivantes.' };
    }
    return { sent };
  };
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (!locks) return run();
  return (await locks.request('sankofa-offline-sync', { ifAvailable: true }, async lock => lock ? run() : { sent: 0, busy: true })) as { sent: number; busy?: boolean; stopped?: string | undefined };
}
/** Dernière copie des chiffres confirmés du carnet ; coffre fermé = rien n'est écrit. Trop volumineuse = pas de copie. */
export async function saveCarnetView(userId: string, businessId: string, view: CarnetView): Promise<boolean> {
  if (!unlockedFor(userId)) return false;
  try { await putItem(userId, businessId, 'carnetview', businessId, compactView(view)); return true; } catch { return false; }
}
export async function readCarnetView(userId: string, businessId: string): Promise<CarnetViewCopy | null> {
  if (!unlockedFor(userId)) return null;
  const key = keyFor(userId);
  const it = (await items(userId)).find(i => i.type === 'carnetview' && i.id === businessId && i.businessId === businessId);
  if (!it || Date.parse(it.expiresAt) < Date.now()) return null;
  try { const copy = await open<unknown>(key, it, aad(userId, businessId, `carnetview:${businessId}`)); return isViewCopy(copy) ? copy : null; } catch { return null; }
}

export async function lastSyncedAt(userId: string) { try { return (await meta(userId))?.lastSyncedAt ?? null; } catch { return null; } }
/** Pour les tests uniquement. */
export async function __resetVaultForTests() { lockVault(); if (dbPromise) (await dbPromise).close(); dbPromise = null; }
