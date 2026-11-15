// Mode agent hors connexion du guichet : règles pures (navigateur) des brouillons de recensement.
// Un brouillon ne contient que les champs du formulaire « Recenser un entrepreneur » (aucune pièce d'identité,
// aucun paiement), est chiffré dans le coffre de l'appareil (offlineVault.ts) et garde son identifiant d'envoi :
// le moteur rend le même recensement si l'envoi est rejoué, donc jamais de double création.

export const CENSUS_DRAFT_MAX = 100;
const ID = /^[0-9a-f]{32}$/;

export type CensusIdentityForm = { firstName: string; lastName: string; usualName: string; phone: string; regionLabel: string; city: string; commune: string; district: string; location: string; language: string; channel: string };
export type CensusActivityForm = { trade: string; sector: string; startedOn: string; existing: boolean; workers: string; partners: string; revenueBand: string; hasRccm: boolean; hasDfe: boolean; otherProof: string; needsLicense: boolean; need: string };
export type CensusConsentForm = { infoGiven: boolean; mandate: boolean; mandateReference: string; campaignId: string; cohortId?: string };

export type CensusDraftState = 'QUEUED' | 'SYNC_CHECK' | 'DUPLICATES' | 'UNKNOWN_RESULT' | 'REJECTED';
export const CENSUS_DRAFT_LABELS: Record<CensusDraftState, string> = {
  QUEUED: 'Prêt à envoyer', SYNC_CHECK: 'Envoi en cours', DUPLICATES: 'Peut-être déjà recensé : à vérifier',
  UNKNOWN_RESULT: 'Envoi interrompu : à renvoyer', REJECTED: 'Refusé : à corriger',
};
export type DraftDuplicate = { id: string; reference: string; name: string; commune: string; status: string; reasons: ('PHONE' | 'NAME')[]; hidden?: number | undefined };
export interface CensusDraft {
  /** Identifiant d'envoi (clientRequestId) : le même à chaque envoi. */
  id: string; userId: string; deskKey: string; savedAt: string; updatedAt: string; state: CensusDraftState;
  message?: string | undefined; duplicates?: DraftDuplicate[] | undefined;
  a: CensusIdentityForm; b: CensusActivityForm; c: CensusConsentForm;
}

const IDENTITY_MAX: Record<keyof CensusIdentityForm, number> = { firstName: 60, lastName: 60, usualName: 120, phone: 30, regionLabel: 120, city: 120, commune: 120, district: 120, location: 200, language: 40, channel: 20 };
const ACTIVITY_TEXT_MAX = { trade: 400, sector: 30, startedOn: 7, workers: 6, partners: 10, revenueBand: 20, otherProof: 120, need: 30 } as const;
const ACTIVITY_BOOL = ['existing', 'hasRccm', 'hasDfe', 'needsLicense'] as const;

const s = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
type Keys = 'id' | 'userId' | 'deskKey' | 'savedAt' | 'updatedAt' | 'state' | 'message' | 'duplicates' | 'a' | 'b' | 'c' | 'infoGiven' | 'mandate' | 'mandateReference' | 'campaignId' | 'cohortId' | 'reference' | 'name' | 'commune' | 'status' | 'reasons' | 'hidden';
type Loose = Partial<Record<Keys, unknown>> & Record<string, unknown>;
const obj = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? v as Loose : {});

/** Le guichet auquel le brouillon appartient (un agent qui change de guichet ne peut pas l'y envoyer). */
export const deskKeyOf = (desk: { country: string; organization: string; profession: string }) => `${desk.country}|${desk.profession}|${desk.organization}`.slice(0, 220);
export const isDraftId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);
export const draftName = (d: Pick<CensusDraft, 'a'>) => d.a.usualName.trim() || `${d.a.firstName} ${d.a.lastName}`.trim();

/** Liste blanche avant stockage : seulement les champs du formulaire, bornés comme à l'écran. */
export function sanitizeCensusDraft(raw: unknown): CensusDraft | null {
  const o = obj(raw);
  if (!isDraftId(o.id) || typeof o.userId !== 'string' || !o.userId || typeof o.deskKey !== 'string' || !o.deskKey) return null;
  const ra = obj(o.a), rb = obj(o.b), rc = obj(o.c);
  const a = Object.fromEntries(Object.entries(IDENTITY_MAX).map(([k, max]) => [k, s(ra[k], max)])) as CensusIdentityForm;
  const b = {
    ...Object.fromEntries(Object.entries(ACTIVITY_TEXT_MAX).map(([k, max]) => [k, s(rb[k], max)])),
    ...Object.fromEntries(ACTIVITY_BOOL.map(k => [k, rb[k] === true])),
  } as CensusActivityForm;
  const c: CensusConsentForm = { infoGiven: rc.infoGiven === true, mandate: rc.mandate === true, mandateReference: s(rc.mandateReference, 60), campaignId: s(rc.campaignId, 40), ...(s(rc.cohortId, 40) ? { cohortId: s(rc.cohortId, 40) } : {}) };
  const state = (Object.keys(CENSUS_DRAFT_LABELS) as CensusDraftState[]).includes(o.state as CensusDraftState) ? o.state as CensusDraftState : 'QUEUED';
  const duplicates = Array.isArray(o.duplicates) ? o.duplicates.slice(0, 10).map(x => { const d = obj(x); return { id: s(d.id, 40), reference: s(d.reference, 40), name: s(d.name, 200), commune: s(d.commune, 120), status: s(d.status, 40), reasons: (Array.isArray(d.reasons) ? d.reasons : []).filter((r): r is 'PHONE' | 'NAME' => r === 'PHONE' || r === 'NAME'), hidden: typeof d.hidden === 'number' && d.hidden > 0 ? Math.min(10, Math.floor(d.hidden)) : undefined }; }).filter(d => d.id || d.hidden) : undefined;
  const at = (v: unknown) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : new Date().toISOString());
  return { id: o.id, userId: o.userId.slice(0, 64), deskKey: o.deskKey.slice(0, 220), savedAt: at(o.savedAt), updatedAt: at(o.updatedAt), state, message: typeof o.message === 'string' ? o.message.slice(0, 300) : undefined, duplicates: state === 'DUPLICATES' ? duplicates : undefined, a, b, c };
}

/** Activité telle que le moteur la contrôle (même conversion que l'écran). */
export const censusActivity = (b: CensusActivityForm) => ({ ...b, workers: Number.parseInt(b.workers, 10), revenueBand: b.revenueBand || undefined });

/** Corps envoyé au moteur, identique en ligne et depuis un brouillon. */
export function censusBody(a: CensusIdentityForm, b: CensusActivityForm, c: CensusConsentForm, clientRequestId: string, confirmNotDuplicate: boolean) {
  return { ...a, phone: a.phone.trim() || undefined, ...censusActivity(b), infoGiven: c.infoGiven, mandate: c.mandate, mandateReference: c.mandateReference, campaignId: c.campaignId || undefined, cohortId: c.campaignId && c.cohortId ? c.cohortId : undefined, clientRequestId, confirmNotDuplicate };
}

export type CensusSendResult =
  | { ok: true; result: { created: { id: string; reference: string; name: string } | null; duplicates: DraftDuplicate[] } }
  | { ok: false; status?: number | undefined; code?: string | undefined; message?: string | undefined };

/** État après un envoi. 'SENT' = enregistré au guichet (le brouillon est alors effacé du téléphone). */
export function nextCensusState(r: CensusSendResult): CensusDraftState | 'SENT' {
  if (r.ok) return r.result.created ? 'SENT' : 'DUPLICATES';
  if (r.code === 'OFFLINE' || r.status === 401 || r.status === 428 || r.status === 429) return 'QUEUED'; // rien n'est parti
  if (!r.status || r.status >= 500 || r.status === 408 || r.code === 'UNKNOWN_RESULT' || r.code === 'OPERATION_IN_PROGRESS') return 'UNKNOWN_RESULT';
  return 'REJECTED';
}
/** Envois automatiques possibles (« Tout envoyer ») : un brouillon refusé ou à doublon attend l'agent. */
export const autoSendable = (d: Pick<CensusDraft, 'state'>) => d.state === 'QUEUED' || d.state === 'UNKNOWN_RESULT';
