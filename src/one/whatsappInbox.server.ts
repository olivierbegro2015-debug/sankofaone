// Durable inbox for every verified WhatsApp delivery (Lovable connection or direct Meta).
// Each delivery is stored before processing, processed idempotently, and retried from the database
// (bounded catch-up on later deliveries and when an admin opens the WhatsApp panel).
import type { SupabaseClient } from '@supabase/supabase-js';
import { processWebhook } from './whatsapp.server';

type Db = SupabaseClient<any>;
type Row = { delivery_id: string; event: string; payload: unknown; processed_at: string | null; attempts: number };
const COLS = 'delivery_id,event,payload,processed_at,attempts';
export const INBOX_MAX_BYTES = 4 * 1024 * 1024;
const CATCH_UP = 3;

/** Retry delay after a failed processing attempt: 30 s, 2 min, 8 min… capped at 6 h. */
export function inboxRetryDelayMs(attempts: number): number {
  return Math.min(30_000 * 4 ** Math.max(0, attempts - 1), 6 * 3600_000);
}

/** Valid delivery/event header values (non-empty, bounded, printable). */
export function validInboxHeaders(deliveryId: string | null, event: string | null): boolean {
  return Boolean(deliveryId && event && /^[\x21-\x7e]{1,200}$/.test(deliveryId) && /^[a-z0-9_.-]{1,80}$/i.test(event));
}

/** The gateway forwards Meta's payload with one change; Meta's own envelope is kept when present. */
function asMetaPayload(payload: unknown): Parameters<typeof processWebhook>[1] {
  const p = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
  return (p['object'] ? p : { object: 'whatsapp_business_account', ...p }) as Parameters<typeof processWebhook>[1];
}

/** A six-digit text may be the personal secret code: once processed, the stored delivery no longer holds it. */
export function withoutCodes(payload: unknown): unknown {
  return JSON.parse(JSON.stringify(payload ?? null), (key, value) => key === 'body' && typeof value === 'string' && /^\s*\d{6}\s*$/.test(value) ? '[code masqué]' : value);
}

async function processRow(db: Db, row: Row): Promise<void> {
  try {
    await processWebhook(db, asMetaPayload(row.payload));
  } catch (error) {
    const attempts = row.attempts + 1;
    const { error: upd } = await db.from('whatsapp_webhook_events').update({ attempts, processing_error: (error instanceof Error ? error.message : 'unknown').slice(0, 300), next_attempt_at: new Date(Date.now() + inboxRetryDelayMs(attempts)).toISOString() }).eq('delivery_id', row.delivery_id);
    if (upd) console.error('whatsapp inbox retry update failed', upd.code);
    throw error;
  }
  const { error: done } = await db.from('whatsapp_webhook_events').update({ processed_at: new Date().toISOString(), processing_error: null, attempts: row.attempts + 1, payload: withoutCodes(row.payload) as never }).eq('delivery_id', row.delivery_id);
  if (done) throw new Error(`whatsapp inbox completion failed: ${done.code}`);
}

/** Stores then processes one verified delivery. Throws when it is not durably stored or processing failed (caller answers 5xx). */
export async function receiveDelivery(db: Db, deliveryId: string, event: string, payload: unknown, source: 'gateway' | 'meta', opts: { storeOnly?: boolean } = {}): Promise<void> {
  const { error: ins } = await db.from('whatsapp_webhook_events').upsert({ delivery_id: deliveryId, event, payload: payload as never, source }, { onConflict: 'delivery_id', ignoreDuplicates: true });
  if (ins) throw new Error(`whatsapp inbox insert failed: ${ins.code}`);
  const { data, error } = await db.from('whatsapp_webhook_events').select(COLS).eq('delivery_id', deliveryId).single();
  if (error || !data) throw new Error(`whatsapp inbox read failed: ${error?.code ?? 'missing'}`);
  const row = data as Row;
  if (opts.storeOnly) return;
  if (!row.processed_at) await processRow(db, row);
}

/** Bounded catch-up of unfinished deliveries, oldest due first; failing rows are pushed back so they cannot starve others. */
export async function processPendingDeliveries(db: Db, opts: { limit?: number; budgetMs?: number; exclude?: string } = {}): Promise<{ processed: number; failed: number }> {
  const deadline = Date.now() + (opts.budgetMs ?? 2000);
  let q = db.from('whatsapp_webhook_events').select(COLS).is('processed_at', null).lte('next_attempt_at', new Date().toISOString()).order('next_attempt_at', { ascending: true }).limit(opts.limit ?? CATCH_UP);
  if (opts.exclude) q = q.neq('delivery_id', opts.exclude);
  const { data, error } = await q;
  if (error) { console.error('whatsapp inbox pending read failed', error.code); return { processed: 0, failed: 0 }; }
  let processed = 0, failed = 0;
  for (const row of (data ?? []) as Row[]) {
    if (Date.now() > deadline) break;
    try { await processRow(db, row); processed++; } catch { failed++; }
  }
  // Réponses en échec dont le délai est passé (file durable) : relancées dans le même temps imparti.
  if (Date.now() < deadline) {
    try {
      const [{ processDueReplies }, { sendWhatsAppReply }] = await Promise.all([import('./whatsappReplies.server'), import('./whatsapp.server')]);
      await processDueReplies(db, sendWhatsAppReply, 3);
    } catch { console.error('whatsapp reply catch-up failed'); }
  }
  return { processed, failed };
}
