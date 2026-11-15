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
export const replyExpired = (createdAt: string, now = Date.now()) => now - Date.parse(createdAt) > REPLY_WINDOW_MS;
