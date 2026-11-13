/**
 * SANKOFA ONE V5.4 — private offline vault.
 * Opt-in only: AES-GCM encryption with a password-derived key kept ONLY in memory.
 * No document bytes, authentication secrets, admin responses or payment credentials.
 */
const DB_NAME = 'sankofa-one-offline-v54';
const DB_VERSION = 1;
const OWNER_HINT = 'sankofa-offline-owner-v54';
const CHECK = 'sankofa-one-v54-offline-unlock';
const ITERATIONS = 310_000;

type Cipher = { iv: number[]; bytes: number[] };
type VaultMeta = { id: string; salt: number[]; check: Cipher; version: 1 };
type Stored = { id: string; owner: string; resource: string; cipher: Cipher; at: number };
export type OfflineEdit = {
  id: string; userId: string; businessId: string; recordId: string;
  method: 'PATCH'; path: string; body: { data: Record<string, unknown>; title?: string; expectedRevision: number };
  at: number; uncertain?: boolean;
};
let unlocked: { owner: string; key: CryptoKey } | null = null;

function requireBrowser(): void {
  if (typeof window === 'undefined' || !('indexedDB' in window) || !crypto?.subtle) {
    throw new Error('Le stockage sécurisé hors connexion est indisponible sur cet appareil.');
  }
}
function openDb(): Promise<IDBDatabase> {
  requireBrowser();
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('entries')) {
        const store = db.createObjectStore('entries', { keyPath: 'id' });
        store.createIndex('owner', 'owner');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB indisponible'));
    req.onblocked = () => reject(new Error('Ferme les autres onglets de Sankofa One puis réessaie.'));
  });
}
async function read<T>(store: 'meta' | 'entries', id: string): Promise<T | undefined> {
  const db = await openDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const req = db.transaction(store, 'readonly').objectStore(store).get(id);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  } finally { db.close(); }
}
async function write(store: 'meta' | 'entries', value: Stored | VaultMeta): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
async function entriesFor(owner: string): Promise<Stored[]> {
  const db = await openDb();
  try {
    return await new Promise<Stored[]>((resolve, reject) => {
      const req = db.transaction('entries', 'readonly').objectStore('entries').index('owner').getAll(owner);
      req.onsuccess = () => resolve((req.result || []) as Stored[]);
      req.onerror = () => reject(req.error);
    });
  } finally { db.close(); }
}
async function removeEntry(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('entries', 'readwrite');
      tx.objectStore('entries').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
async function derive(password: string, salt: number[]): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: Uint8Array.from(salt), iterations: ITERATIONS, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}
async function encrypt(key: CryptoKey, value: unknown, aad: string): Promise<Cipher> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(aad) },
    key, new TextEncoder().encode(JSON.stringify(value))
  );
  return { iv: Array.from(iv), bytes: Array.from(new Uint8Array(bytes)) };
}
async function decrypt<T>(key: CryptoKey, cipher: Cipher, aad: string): Promise<T> {
  const data = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: Uint8Array.from(cipher.iv), additionalData: new TextEncoder().encode(aad) },
    key, Uint8Array.from(cipher.bytes)
  );
  return JSON.parse(new TextDecoder().decode(data)) as T;
}
function vaultKey(userId: string): CryptoKey {
  if (!unlocked || unlocked.owner !== userId) throw new Error('Déverrouille les données hors connexion de ce compte.');
  return unlocked.key;
}
export function unlockedOwner(): string | null { return unlocked?.owner ?? null; }
export function offlineOwnerHint(): string | null {
  try { return localStorage.getItem(OWNER_HINT); } catch { return null; }
}
export function lockOfflineVault(): void { unlocked = null; if (typeof window !== 'undefined') window.dispatchEvent(new Event('one:offline-vault')); }
export async function hasOfflineVault(userId: string): Promise<boolean> {
  try { return Boolean(await read<VaultMeta>('meta', userId)); } catch { return false; }
}
/** Password is NEVER persisted or sent to Supabase. */
export async function unlockOfflineVault(userId: string, password: string, create = false): Promise<void> {
  if (!userId || !/^[0-9a-f-]{36}$/i.test(userId)) throw new Error('Compte incorrect.');
  if (password.length < 12) throw new Error('Choisis une phrase secrète de 12 caractères minimum.');
  const meta = await read<VaultMeta>('meta', userId);
  if (!meta && !create) throw new Error('Le mode hors connexion n’est pas activé pour ce compte.');
  const salt = meta?.salt ?? Array.from(crypto.getRandomValues(new Uint8Array(16)));
  const key = await derive(password, salt);
  if (meta) {
    try { if (await decrypt<string>(key, meta.check, userId + ':check') !== CHECK) throw new Error('Invalid'); }
    catch { throw new Error('Phrase secrète incorrecte ou coffre endommagé.'); }
  } else {
    await write('meta', { id: userId, salt, check: await encrypt(key, CHECK, userId + ':check'), version: 1 });
  }
  unlocked = { owner: userId, key };
  try { localStorage.setItem(OWNER_HINT, userId); } catch { /* optional hint */ }
  window.dispatchEvent(new Event('one:offline-vault'));
}
export function snapshotPathAllowed(path: string): boolean {
  return path === '/v2/session' || /^\/v2\/businesses\/[0-9a-f-]{36}\/workspace$/i.test(path);
}
export async function storeOfflineSnapshot(userId: string, path: string, data: unknown): Promise<void> {
  if (!snapshotPathAllowed(path) || !unlocked || unlocked.owner !== userId) return;
  // No bytes, API secrets, admin, download or auth responses are stored.
  // Minimize cached PII: NEVER store full business records, attachments, tokens, identity or financial data.
  const source = data && typeof data === 'object' ? data as Record<string, unknown> : {};
  let safe: unknown;
  if (path === '/v2/session') {
    const businesses = Array.isArray(source['businesses']) ? source['businesses'] : [];
    safe = {
      user: { id: userId, name: 'Entrepreneur (hors ligne)', email: '' },
      businesses: businesses.map(b => {
        const obj = b && typeof b === 'object' ? b as Record<string, unknown> : {};
        return { id: obj['id'], name: obj['name'], legalForm: obj['legalForm'], country: obj['country'],
          activity: obj['activity'], city: obj['city'], status: obj['status'], role: obj['role'],
          initialIntent: obj['initialIntent'] };
      }),
      mode: 'development', isAdmin: false, isPartner: false,
    };
  } else {
    const b = source['business'] && typeof source['business'] === 'object' ? source['business'] as Record<string, unknown> : {};
    safe = {
      business: { id: b['id'], name: b['name'], legalForm: b['legalForm'], country: b['country'],
        activity: b['activity'], city: b['city'], status: b['status'], role: b['role'], initialIntent: b['initialIntent'] },
      // Only editable non-sensitive draft fields. Never cache personal identity or document content.
      records: (Array.isArray(source['records']) ? source['records'] : []).filter(r => {
        const v = r && typeof r === 'object' ? r as Record<string, unknown> : {};
        return v['kind'] === 'formalizations' && v['status'] === 'DRAFT';
      }).map(r => {
        const v = r as Record<string, unknown>;
        const d = v['data'] && typeof v['data'] === 'object' ? v['data'] as Record<string, unknown> : {};
        return { id: v['id'], businessId: v['businessId'], kind: 'formalizations', title: v['title'],
          status: 'DRAFT', createdAt: v['createdAt'], updatedAt: v['updatedAt'], revision: v['revision'],
          data: { companyName: typeof d['companyName'] === 'string' ? d['companyName'] : '',
            activity: typeof d['activity'] === 'string' ? d['activity'] : '',
            address: typeof d['address'] === 'string' ? d['address'] : '',
            legalForm: typeof d['legalForm'] === 'string' ? d['legalForm'] : '' } };
      }),
      documents: [], audit: [], connectors: [], journal: [],
    };
  }
  await write('entries', {
    id: 'snap:' + userId + ':' + path, owner: userId, resource: path, at: Date.now(),
    cipher: await encrypt(vaultKey(userId), safe, userId + ':' + path),
  });
}
export async function readOfflineSnapshot<T>(userId: string, path: string): Promise<{ data: T; at: number } | null> {
  if (!snapshotPathAllowed(path)) return null;
  const row = await read<Stored>('entries', 'snap:' + userId + ':' + path);
  if (!row || row.owner !== userId) return null;
  return { data: await decrypt<T>(vaultKey(userId), row.cipher, userId + ':' + path), at: row.at };
}
export async function offlineStats(userId: string): Promise<{ snapshots: number; pending: number; oldest: number | null }> {
  const rows = await entriesFor(userId);
  const snaps = rows.filter(r => r.id.startsWith('snap:'));
  const queue = rows.filter(r => r.id.startsWith('queue:'));
  return { snapshots: snaps.length, pending: queue.length, oldest: snaps.length ? Math.min(...snaps.map(r => r.at)) : null };
}
export async function readOfflineQueue(userId: string): Promise<OfflineEdit[]> {
  const rows = (await entriesFor(userId)).filter(r => r.id.startsWith('queue:')).sort((a, b) => a.at - b.at);
  const key = vaultKey(userId);
  return Promise.all(rows.map(r => decrypt<OfflineEdit>(key, r.cipher, userId + ':' + r.id)));
}
export async function saveOfflineEdit(userId: string, edit: OfflineEdit): Promise<void> {
  const resource = 'queue:' + edit.id;
  const before = await offlineStats(userId);
  if (before.pending >= 100) throw new Error('Limite de 100 actions hors connexion. Synchronise avant de continuer.');
  await write('entries', { id: resource, owner: userId, resource, at: edit.at,
    cipher: await encrypt(vaultKey(userId), edit, userId + ':' + resource) });
  window.dispatchEvent(new Event('one:offline-vault'));
}
export async function markEditUncertain(userId: string, edit: OfflineEdit): Promise<void> {
  const resource = 'queue:' + edit.id;
  await write('entries', { id: resource, owner: userId, resource, at: edit.at,
    cipher: await encrypt(vaultKey(userId), { ...edit, uncertain: true }, userId + ':' + resource) });
}
export async function removeOfflineEdit(userId: string, id: string): Promise<void> {
  await removeEntry('queue:' + id);
  window.dispatchEvent(new Event('one:offline-vault'));
}
/** Restricted editable non-sensitive formalization fields, saved locally until online confirmation. */
export async function saveLocalFormalizationDraft(
  userId: string, businessId: string, recordId: string, expectedRevision: number,
  values: { companyName: string; activity: string; address: string }
): Promise<void> {
  if (![userId, businessId, recordId].every(v => /^[0-9a-f-]{36}$/i.test(v))) throw new Error('Identifiant invalide.');
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw new Error('Révision serveur inconnue : connecte-toi une fois avant toute préparation hors ligne.');
  const entries = await readOfflineQueue(userId);
  const superseded = entries.filter(e => e.recordId === recordId && e.businessId === businessId);
  const id = crypto.randomUUID(), path = `/v2/businesses/${businessId}/formalizations/${recordId}`;
  const data = Object.fromEntries(
    (['companyName', 'activity', 'address'] as const).map(k => [k, values[k].trim().slice(0, k === 'activity' ? 400 : 150)])
  ) as Record<string, unknown>;
  const edit: OfflineEdit = { id, userId, businessId, recordId, method: 'PATCH', path,
    body: { data, expectedRevision }, at: Date.now() };
  // Persist the replacement first: never discard the earlier unsent draft on quota/crypto errors.
  await saveOfflineEdit(userId, edit);
  for (const old of superseded) await removeOfflineEdit(userId, old.id);
}
export function isSafeOfflineEdit(edit: OfflineEdit, userId: string): boolean {
  if (edit.userId !== userId || edit.method !== 'PATCH' || !edit.id || edit.uncertain) return false;
  const allowed = /^\/v2\/businesses\/([0-9a-f-]{36})\/formalizations\/([0-9a-f-]{36})$/i.exec(edit.path);
  if (!allowed || allowed[1] !== edit.businessId || allowed[2] !== edit.recordId) return false;
  if (!Number.isSafeInteger(edit.body.expectedRevision) || edit.body.expectedRevision < 0) return false;
  return Object.keys(edit.body).every(k => ['data', 'expectedRevision'].includes(k))
    && Object.keys(edit.body.data).every(k => ['companyName', 'activity', 'address'].includes(k))
    && Object.values(edit.body.data).every(v => typeof v === 'string' && v.length <= 400);
}

export async function eraseOfflineVault(userId: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['meta', 'entries'], 'readwrite');
      tx.objectStore('meta').delete(userId);
      tx.objectStore('entries').index('owner').openCursor(IDBKeyRange.only(userId)).onsuccess = function (event) {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (cursor) { cursor.delete(); cursor.continue(); }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
  if (unlocked?.owner === userId) unlocked = null;
  if (offlineOwnerHint() === userId) try { localStorage.removeItem(OWNER_HINT); } catch { /* ignored */ }
  window.dispatchEvent(new Event('one:offline-vault'));
}
