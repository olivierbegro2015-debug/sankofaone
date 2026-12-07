// File des réponses de l'assistant WhatsApp (règles pures). Une réponse est enregistrée AVANT d'être envoyée ;
// un échec explicite est relancé, un résultat inconnu (coupure réseau) reste « à vérifier » : jamais de renvoi à l'aveugle.
export const REPLY_MAX_ATTEMPTS = 5;
/** Les réponses libres ne sont permises que dans les 24 h qui suivent le message du client : au-delà, abandon. */
export const REPLY_WINDOW_MS = 23 * 3600_000;
export type ReplyStatus = 'PENDING' | 'SENDING' | 'SENT' | 'FAILED' | 'UNKNOWN' | 'EXPIRED';

export const replyRetryDelayMs = (attempts: number) => Math.min(60_000 * 4 ** Math.max(0, attempts - 1), 3 * 3600_000);

/** État après un essai d'envoi. */
export function replyOutcome(r: { sent: true } | { sent: false; code: string }, attempts: number): ReplyStatus {
  if (r.sent) return 'SENT';
  if (r.code === 'NETWORK') return 'UNKNOWN'; // le message est peut-être parti : pas de renvoi automatique
  return attempts >= REPLY_MAX_ATTEMPTS ? 'EXPIRED' : 'FAILED';
}
export const replyExpired = (createdAt: string, now = Date.now()) => !Number.isFinite(Date.parse(createdAt)) || Date.parse(createdAt) > now || now - Date.parse(createdAt) >= REPLY_WINDOW_MS;

/** Meta's original message time, not the time a delayed webhook is replayed. */
export function inboundReplyTime(timestamp: unknown, now = Date.now()): string | null {
  if (typeof timestamp !== 'string' || !/^[0-9]{1,12}$/.test(timestamp)) return null;
  const ms = Number(timestamp) * 1000;
  if (ms <= 0 || ms > now || now - ms >= REPLY_WINDOW_MS) return null;
  return new Date(ms).toISOString();
}

/** Statut visible d'une réponse dans l'historique : jamais de retour en arrière (un « sent » tardif n'efface pas « read »). */
const DELIVERY_RANK: Record<string, number> = { queued: 0, accepted: 1, sent: 2, delivered: 3, read: 4 };
export function nextReplyStatus(current: string | null | undefined, incoming: string): string | null {
  const cur = current ?? 'queued';
  if (incoming === 'failed') return cur === 'delivered' || cur === 'read' ? null : 'failed';
  const inRank = DELIVERY_RANK[incoming];
  if (inRank === undefined) return null;
  if (cur === 'failed' || cur.startsWith('failed:')) return inRank >= 2 ? incoming : null;
  const curRank = DELIVERY_RANK[cur] ?? 0;
  return inRank > curRank ? incoming : null;
}
