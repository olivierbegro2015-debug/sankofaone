// F06 / C-01 (V6.3): one payment per checkout request. Browser-safe rules shared by checkout and tests.
// The browser sends a random request ID per attempt; the server derives the JoonaPay transaction ID from it,
// so a double click or a retry after a lost answer reuses the same payment instead of creating a second one.
import { sha256Hex } from './hash';

export const isRequestId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

/** Same user + product + business + request ID → same transaction ID; anything else → a different one. */
export async function requestTransactionId(userId: string, product: string, businessId: string, requestId: string): Promise<string> {
  const h = await sha256Hex(new TextEncoder().encode(`${userId}:${product}:${businessId}:${requestId.toLowerCase()}`));
  return `SNK${h.slice(0, 28).toUpperCase()}`;
}

export type ExistingPayment = { status: string; provider_payload?: { payment_link?: unknown } | null } | null;
export type Replay = { kind: 'new' } | { kind: 'link'; url: string } | { kind: 'paid' } | { kind: 'pending' } | { kind: 'closed' };

/** What to do when the same request comes back. */
export function replayDecision(row: ExistingPayment): Replay {
  if (!row) return { kind: 'new' };
  if (row.status === 'PAID') return { kind: 'paid' };
  if (row.status !== 'PENDING') return { kind: 'closed' };
  const url = row.provider_payload?.payment_link;
  return typeof url === 'string' && url.startsWith('https://') ? { kind: 'link', url } : { kind: 'pending' };
}

export const REPLAY_MESSAGE: Record<'paid' | 'pending' | 'closed', string> = {
  paid: 'Ce paiement est déjà confirmé.',
  pending: 'Ton paiement est déjà en préparation. Réessaie dans un instant.',
  closed: 'Ce paiement n’a pas abouti. Recommence depuis le bouton.',
};
