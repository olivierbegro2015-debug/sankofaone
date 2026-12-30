// File durable des réponses WhatsApp (serveur). Voir les règles dans whatsappReplies.ts.
import type { SupabaseClient } from '@supabase/supabase-js';
import { nextReplyStatus, replyExpired, replyOutcome, replyRetryDelayMs } from './whatsappReplies';

type Db = SupabaseClient<any>;
type Row = { message_id: string; wa_id: string; body: string; status: string; attempts: number; created_at: string };
type Sender = (to: string, body: string, screen?: string) => Promise<{ sent: true; id?: string | undefined } | { sent: false; code: string }>;

/** Enregistre la réponse à envoyer pour ce message reçu (une seule par message). */
export async function queueReply(db: Db, messageId: string, wa: string, body: string, inboundAt: string, logBody?: string): Promise<void> {
  const { error } = await db.from('whatsapp_reply_outbox').upsert({ message_id: messageId.slice(0, 200), wa_id: wa, body: body.slice(0, 4000), created_at: inboundAt }, { onConflict: 'message_id', ignoreDuplicates: true });
  if (error) throw new Error(`whatsapp reply queue failed: ${error.code}`);
  const { logWhatsAppMessage } = await import('./whatsappMessages.server');
  await logWhatsAppMessage(db, { wa_id: wa, direction: 'out', author: 'djeli', body: logBody ?? body, meta_message_id: `reply:${messageId.slice(0, 190)}`, status: 'queued' });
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
  // Les boutons portent ce message précis : un écran identique d'une autre opération a une autre empreinte.
  const r = await send(row.wa_id, row.body, row.message_id);
  const status = replyOutcome(r, attempts);
  await finish(db, row.message_id, {
    status, attempts,
    ...(r.sent ? { body: '', provider_message_id: r.id?.slice(0, 200) ?? null, last_error: null } : { last_error: r.code.slice(0, 60) }),
    ...(status === 'FAILED' ? { next_attempt_at: new Date(Date.now() + replyRetryDelayMs(attempts)).toISOString() } : {}),
    ...(status === 'EXPIRED' ? { body: '' } : {}),
  });
  // Historique vérifiable : la réponse passe de « queued » à « accepted » (ou échec), puis suit les statuts Meta.
  try {
    await setReplyStatus(db, row.message_id, r.sent ? 'accepted' : status === 'UNKNOWN' ? 'unknown' : `failed:${r.code}`.slice(0, 40));
    if (r.sent && r.id) await reconcileReplyStatuses(db, r.id);
  } catch { /* historique informatif : l'envoi déjà enregistré ne doit pas être rejoué */ }
  return status;
}

async function finish(db: Db, messageId: string, patch: Record<string, unknown>) {
  const { error } = await db.from('whatsapp_reply_outbox').update({ ...patch, updated_at: new Date().toISOString() }).eq('message_id', messageId);
  if (error) throw new Error(`whatsapp reply update failed: ${error.code}`);
}

/**
 * A number taken off an account (changed, lost, unlinked): the replies still waiting for it are dropped, never retried,
 * so private figures cannot reach the former number.
 */
export async function cancelRepliesFor(db: Db, numbers: string[]): Promise<void> {
  if (!numbers.length) return;
  const { error } = await db.from('whatsapp_reply_outbox').update({ status: 'EXPIRED', body: '', last_error: 'NUMBER_UNLINKED', updated_at: new Date().toISOString() })
    .in('wa_id', numbers).in('status', ['PENDING', 'FAILED']);
  if (error) console.error('whatsapp reply cancel failed', error.code); // the unlink itself is done; the 23 h window still bounds any retry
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

async function setReplyStatus(db: Db, inboundId: string, next: string) {
  const { error } = await db.from('whatsapp_messages').update({ status: next }).eq('meta_message_id', `reply:${inboundId.slice(0, 190)}`).eq('direction', 'out');
  if (error) console.error('whatsapp reply history status failed', error.code); // informatif : l'envoi est déjà fait
}

/** Applique un statut Meta (sent/delivered/read/failed) à la réponse correspondante de l'historique. */
export async function applyReplyStatus(db: Db, providerId: string, incoming: string): Promise<void> {
  const { data: ob, error } = await db.from('whatsapp_reply_outbox').select('message_id').eq('provider_message_id', providerId.slice(0, 200)).maybeSingle();
  if (error) throw new Error(`whatsapp reply status lookup failed: ${error.code}`);
  // Réponse de l'assistant (clé reply:<message reçu>) ou message d'un conseiller/média (clé = id Meta).
  const key = ob ? `reply:${String((ob as { message_id: string }).message_id).slice(0, 190)}` : providerId.slice(0, 200);
  const { data: msg, error: mErr } = await db.from('whatsapp_messages').select('status').eq('meta_message_id', key).eq('direction', 'out').maybeSingle();
  if (mErr) throw new Error(`whatsapp reply status read failed: ${mErr.code}`);
  if (!msg) return;
  const next = nextReplyStatus((msg as { status: string | null }).status, incoming);
  if (!next) return;
  const { error: uErr } = await db.from('whatsapp_messages').update({ status: next }).eq('meta_message_id', key).eq('direction', 'out');
  if (uErr) throw new Error(`whatsapp reply status update failed: ${uErr.code}`);
}

/** Un statut peut arriver avant l'enregistrement de l'id d'envoi : on rejoue ceux déjà reçus. */
export async function reconcileReplyStatuses(db: Db, providerId: string): Promise<void> {
  const { data, error } = await db.from('whatsapp_events').select('external_id').eq('kind', 'status').like('external_id', `${providerId.replace(/[%_]/g, '')}:%`).limit(10);
  if (error) { console.error('whatsapp reply early statuses', error.code); return; }
  for (const e of (data ?? []) as { external_id: string }[]) {
    try { await applyReplyStatus(db, providerId, e.external_id.split(':').pop() ?? ''); } catch { /* un statut suivant corrigera */ }
  }
}
