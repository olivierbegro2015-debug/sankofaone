// File durable des réponses WhatsApp (serveur). Voir les règles dans whatsappReplies.ts.
import type { SupabaseClient } from '@supabase/supabase-js';
import { replyExpired, replyOutcome, replyRetryDelayMs } from './whatsappReplies';

type Db = SupabaseClient<any>;
type Row = { message_id: string; wa_id: string; body: string; status: string; attempts: number; created_at: string };
type Sender = (to: string, body: string) => Promise<{ sent: true; id?: string | undefined } | { sent: false; code: string }>;

/** Enregistre la réponse à envoyer pour ce message reçu (une seule par message). */
export async function queueReply(db: Db, messageId: string, wa: string, body: string, inboundAt: string): Promise<void> {
  const { error } = await db.from('whatsapp_reply_outbox').upsert({ message_id: messageId.slice(0, 200), wa_id: wa, body: body.slice(0, 4000), created_at: inboundAt }, { onConflict: 'message_id', ignoreDuplicates: true });
  if (error) throw new Error(`whatsapp reply queue failed: ${error.code}`);
  const { logWhatsAppMessage } = await import('./whatsappMessages.server');
  await logWhatsAppMessage(db, { wa_id: wa, direction: 'out', author: 'djeli', body, meta_message_id: `reply:${messageId.slice(0, 190)}`, status: 'queued' });
}

/** Envoie une réponse due, après l'avoir réservée (un seul envoi même si deux traitements tournent). */
export async function sendQueuedReply(db: Db, messageId: string, send: Sender): Promise<string> {
  const now = new Date().toISOString();
  const { data, error } = await db.from('whatsapp_reply_outbox').update({ status: 'SENDING', updated_at: now })
    .eq('message_id', messageId).in('status', ['PENDING', 'FAILED']).lte('next_attempt_at', now).select('message_id,wa_id,body,status,attempts,created_at').maybeSingle();
  if (error) throw new Error(`whatsapp reply claim failed: ${error.code}`);
  const row = data as Row | null;
  if (!row) return 'not_due';
  if (replyExpired(row.created_at)) { await finish(db, row.message_id, { status: 'EXPIRED', body: '', last_error: 'WINDOW_CLOSED' }); return 'EXPIRED'; }
  const attempts = row.attempts + 1;
  const r = await send(row.wa_id, row.body);
  const status = replyOutcome(r, attempts);
  await finish(db, row.message_id, {
    status, attempts,
    ...(r.sent ? { body: '', provider_message_id: r.id?.slice(0, 200) ?? null, last_error: null } : { last_error: r.code.slice(0, 60) }),
    ...(status === 'FAILED' ? { next_attempt_at: new Date(Date.now() + replyRetryDelayMs(attempts)).toISOString() } : {}),
    ...(status === 'EXPIRED' ? { body: '' } : {}),
  });
  return status;
}

async function finish(db: Db, messageId: string, patch: Record<string, unknown>) {
  const { error } = await db.from('whatsapp_reply_outbox').update({ ...patch, updated_at: new Date().toISOString() }).eq('message_id', messageId);
  if (error) throw new Error(`whatsapp reply update failed: ${error.code}`);
}

/** Reprise bornée des réponses en échec dont le délai est passé. */
export async function processDueReplies(db: Db, send: Sender, limit = 5): Promise<number> {
  const { data, error } = await db.from('whatsapp_reply_outbox').select('message_id').in('status', ['PENDING', 'FAILED']).lte('next_attempt_at', new Date().toISOString()).order('next_attempt_at', { ascending: true }).limit(limit);
  if (error) { console.error('whatsapp reply due read failed', error.code); return 0; }
  let sent = 0;
  for (const r of (data ?? []) as { message_id: string }[]) {
    try { if ((await sendQueuedReply(db, r.message_id, send)) === 'SENT') sent++; } catch { /* reprise suivante */ }
  }
  return sent;
}
