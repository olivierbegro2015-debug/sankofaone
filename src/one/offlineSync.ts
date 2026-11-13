// Règles partagées (navigateur + serveur) du mode hors connexion V5.4.
// Seuls des champs non engageants d'un dossier de création en BROUILLON peuvent être préparés hors ligne.
// Aucune pièce d'identité, aucun paiement, signature, dépôt, statut ou rôle ne passe par ce canal.

type Loose = Partial<Record<'id' | 'name' | 'country' | 'legalForm' | 'status' | 'role' | 'businessId' | 'kind' | 'title' | 'revision' | 'updatedAt' | 'data' | 'operationId' | 'userId' | 'entity' | 'entityId' | 'intent' | 'fields' | 'baseRevision' | 'createdAt', unknown>>;
export const SYNC_INTENT = 'PATCH_DRAFT_FIELDS' as const;
export const SYNC_ENTITY = 'formalization' as const;
/** Champs autorisés hors ligne (étape 1 « Mon projet »). */
export const OFFLINE_DRAFT_FIELDS = ['companyName', 'activity', 'address'] as const;
export type OfflineDraftField = typeof OFFLINE_DRAFT_FIELDS[number];
export const FIELD_MAX: Record<OfflineDraftField, number> = { companyName: 160, activity: 1000, address: 300 };

export type SyncState = 'LOCAL_DRAFT' | 'QUEUED' | 'SYNC_CHECK' | 'SYNCED' | 'CONFLICT' | 'UNKNOWN_RESULT' | 'REJECTED' | 'LOCKED';
export const SYNC_STATE_LABELS: Record<SyncState, string> = {
  LOCAL_DRAFT: 'Brouillon local, non transmis', QUEUED: 'Prêt à synchroniser', SYNC_CHECK: 'Vérification en cours',
  SYNCED: 'Enregistré sur le serveur', CONFLICT: 'Conflit à résoudre', UNKNOWN_RESULT: 'Résultat inconnu : à vérifier',
  REJECTED: 'Refusé par le serveur', LOCKED: 'Coffre verrouillé',
};

export interface SyncCommand {
  operationId: string; userId: string; businessId: string; entity: typeof SYNC_ENTITY; entityId: string;
  intent: typeof SYNC_INTENT; fields: Partial<Record<OfflineDraftField, string>>; baseRevision: number; createdAt: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);

/** Filtre les champs AVANT stockage ou envoi : liste blanche, chaînes uniquement, longueur bornée. */
export function sanitizeDraftFields(raw: unknown): Partial<Record<OfflineDraftField, string>> {
  const out: Partial<Record<OfflineDraftField, string>> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const key of OFFLINE_DRAFT_FIELDS) {
    const v = (raw as Record<string, unknown>)[key];
    if (typeof v === 'string') out[key] = v.trim().slice(0, FIELD_MAX[key]);
  }
  return out;
}

/** Validation stricte côté serveur : renvoie la commande ou un message d'erreur. */
export function parseSyncCommand(raw: unknown): SyncCommand | string {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 'Commande de synchronisation invalide.';
  const o = raw as Loose;
  const allowed = ['operationId', 'userId', 'businessId', 'entity', 'entityId', 'intent', 'fields', 'baseRevision', 'createdAt'];
  if (Object.keys(o).some(k => !allowed.includes(k))) return 'Champ non autorisé dans la commande.';
  if (o.intent !== SYNC_INTENT || o.entity !== SYNC_ENTITY) return 'Seule la mise à jour d’un brouillon de création est autorisée hors ligne.';
  if (!isUuid(o.operationId) || !isUuid(o.userId) || !isUuid(o.businessId) || !isUuid(o.entityId)) return 'Identifiants invalides.';
  if (!Number.isSafeInteger(o.baseRevision) || (o.baseRevision as number) < 0) return 'Révision de base invalide.';
  if (typeof o.createdAt !== 'string' || !Number.isFinite(Date.parse(o.createdAt))) return 'Date invalide.';
  const f = o.fields;
  if (!f || typeof f !== 'object' || Array.isArray(f)) return 'Champs invalides.';
  const keys = Object.keys(f);
  if (!keys.length) return 'Aucune modification à synchroniser.';
  if (keys.some(k => !(OFFLINE_DRAFT_FIELDS as readonly string[]).includes(k))) return 'Ce champ ne peut pas être modifié hors ligne.';
  for (const k of keys) { const v = (f as Record<string, unknown>)[k]; if (typeof v !== 'string' || v.length > FIELD_MAX[k as OfflineDraftField]) return 'Valeur de champ invalide.'; }
  return { operationId: o.operationId, userId: o.userId, businessId: o.businessId, entity: SYNC_ENTITY, entityId: o.entityId, intent: SYNC_INTENT, fields: sanitizeDraftFields(f), baseRevision: o.baseRevision as number, createdAt: o.createdAt };
}

/** Forme canonique (ordre fixe) pour l'empreinte d'idempotence. */
export const canonicalCommand = (c: SyncCommand) => JSON.stringify([c.operationId, c.userId, c.businessId, c.entity, c.entityId, c.intent, OFFLINE_DRAFT_FIELDS.map(k => c.fields[k] ?? null), c.baseRevision]);

/** Après une réponse : état local suivant. Une erreur réseau ou serveur 5xx = résultat inconnu (jamais rejoué en silence). */
export function nextSyncState(outcome: { ok: true } | { ok: false; status?: number | undefined; code?: string | undefined }): SyncState {
  if (outcome.ok) return 'SYNCED';
  if (outcome.status === 401 || outcome.status === 428 || outcome.status === 429) return 'QUEUED'; // session ou code à refaire : rien n'a été écrit
  if (!outcome.status || outcome.status >= 500 || outcome.status === 408) return 'UNKNOWN_RESULT';
  if (outcome.status === 409 && (outcome.code === 'REVISION_CONFLICT')) return 'CONFLICT';
  if (outcome.status === 409 && outcome.code === 'OPERATION_IN_PROGRESS') return 'UNKNOWN_RESULT';
  return 'REJECTED';
}

// ---- Instantané minimisé (lecture hors ligne) ----
export interface SnapshotBusiness { id: string; name: string; country: string; legalForm: string; status: string; role: string }
export interface SnapshotDraft { id: string; businessId: string; title: string; status: string; revision: number; updatedAt: string; fields: Partial<Record<OfflineDraftField, string>> }
export interface VaultSnapshot { businesses: SnapshotBusiness[]; drafts: SnapshotDraft[]; savedAt: string }

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
/** Ne garde que le strict nécessaire : aucun contact, dirigeant, pièce, numéro d'identité, document ou montant. */
export function minimizeSnapshot(businesses: unknown[], records: unknown[], now = new Date()): VaultSnapshot {
  const bs = (Array.isArray(businesses) ? businesses : []).slice(0, 20).flatMap(b => {
    const o = b as Loose;
    return isUuid(o?.id) ? [{ id: o.id, name: str(o.name, 150), country: str(o.country, 2), legalForm: str(o.legalForm, 40), status: str(o.status, 40), role: str(o.role, 20) }] : [];
  });
  const ids = new Set(bs.map(b => b.id));
  const drafts = (Array.isArray(records) ? records : []).flatMap(r => {
    const o = r as Loose;
    if (!isUuid(o?.id) || !isUuid(o.businessId) || !ids.has(o.businessId) || o.kind !== 'formalizations') return [];
    return [{ id: o.id, businessId: o.businessId, title: str(o.title, 160), status: str(o.status, 40), revision: Number.isSafeInteger(o.revision) ? o.revision as number : 0, updatedAt: str(o.updatedAt, 40), fields: o.status === 'DRAFT' ? sanitizeDraftFields(o.data) : {} }];
  }).slice(0, 50);
  return { businesses: bs, drafts, savedAt: now.toISOString() };
}

/** Comparaison champ par champ pour l'écran de conflit. */
export function diffFields(local: Partial<Record<OfflineDraftField, string>>, server: Partial<Record<OfflineDraftField, string>>) {
  return OFFLINE_DRAFT_FIELDS.filter(k => k in local).map(k => ({ key: k, local: local[k] ?? '', server: server[k] ?? '', same: (local[k] ?? '') === (server[k] ?? '') }));
}
