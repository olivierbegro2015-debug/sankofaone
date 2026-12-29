// Server-only: in-app notifications (deduplicated) and the WhatsApp alert outbox per module.
// Called by the engine and the scheduled jobs after they checked the caller; admin client only.
import type { SupabaseClient } from '@supabase/supabase-js';
import { officialUiLang, type UiLang } from './i18n';
import { activePlan, companyFormed } from './payments';
import { WA_ALERTS, alertParams, canReceive, expiresAt, moduleEnabled, type AlertModule, type AlertType } from './whatsappAlerts';

type Db = SupabaseClient<any>;
type Row = any;
export type WaAlert = { type: AlertType; params: unknown[]; key: string };

/**
 * Inserts one notification per user. With `dedupeKey`, a second run with the same key adds nothing
 * (unique index) and returns no user, so its WhatsApp alert is not queued twice either.
 * Returns the users actually notified. Throws on database errors so callers can retry.
 */
export async function notifyUsers(db: Db, userIds: string[], n: { businessId?: string | null; title: string; body: string; dedupeKey?: string; alert?: WaAlert }): Promise<string[]> {
  const users = [...new Set(userIds)].filter(Boolean);
  if (!users.length) return [];
  const rows = users.map(user_id => ({ user_id, business_id: n.businessId ?? null, title: n.title.slice(0, 300), body: n.body.slice(0, 2000), ...(n.dedupeKey ? { dedupe_key: `${n.dedupeKey}:${user_id}`.slice(0, 200) } : {}) }));
  let notified = users;
  if (n.dedupeKey) {
    const { data, error } = await db.from('notifications').upsert(rows, { onConflict: 'dedupe_key', ignoreDuplicates: true }).select('user_id');
    if (error) throw new Error(`notifications insert failed: ${error.code ?? error.message}`);
    notified = (data ?? []).map((r: Row) => String(r.user_id));
  } else {
    const { error } = await db.from('notifications').insert(rows);
    if (error) throw new Error(`notifications insert failed: ${error.code ?? error.message}`);
  }
  // WhatsApp has its own dedupe key: a queueing failure is retried on the next run even if the in-app note exists.
  if (n.alert) {
    for (const u of users) {
      try { await enqueueAlert(db, u, n.businessId ?? null, n.alert); } catch (e) { console.error('wa alert queue', (e as Error).message); }
    }
  }
  return notified;
}

/** Owners of a business (role OWNER). */
export async function ownersOf(db: Db, businessId: string): Promise<string[]> {
  const { data, error } = await db.from('memberships').select('user_id').eq('business_id', businessId).eq('role', 'OWNER');
  if (error) throw new Error(`owners read failed: ${error.code}`);
  return (data ?? []).map((r: Row) => String(r.user_id));
}

/** Everything that decides whether this user receives this module's WhatsApp alerts for this company. */
export async function alertContext(db: Db, userId: string, businessId: string | null) {
  const reads = await Promise.all([
    db.from('whatsapp_contacts').select('wa_id, opted_out_at').eq('user_id', userId).maybeSingle(),
    db.from('user_consents').select('granted').eq('user_id', userId).eq('purpose', 'whatsapp_updates').maybeSingle(),
    db.from('whatsapp_alert_prefs').select('module, enabled').eq('user_id', userId),
    // Abonnement de CETTE entreprise (comme les modules), quel que soit le membre qui l'a payé ; sans entreprise : aucun module payant.
    businessId ? db.from('payments').select('product, status, created_at, paid_at').eq('business_id', businessId).in('product', ['TPE', 'PME', 'TPE_AN', 'PME_AN', 'UPGRADE']).eq('status', 'PAID') : Promise.resolve({ data: [] }),
    businessId ? db.from('businesses').select('country').eq('id', businessId).maybeSingle() : Promise.resolve({ data: null }),
    businessId ? db.from('records').select('kind, status').eq('business_id', businessId).eq('kind', 'formalizations').eq('status', 'OFFICIAL_PROOF_RECORDED').limit(1) : Promise.resolve({ data: [] }),
  ]);
  // Une lecture en échec : on n'envoie rien (jamais une alerte décidée sur des réglages ou un consentement non lus).
  if (reads.some(r => (r as { error?: unknown }).error)) throw new Error('alert context read failed');
  const [{ data: contact }, { data: consent }, { data: prefs }, { data: pays }, biz, recs] = reads as unknown as [{ data: Row | null }, { data: Row | null }, { data: Row[] | null }, { data: Row[] | null }, { data: Row | null }, { data: Row[] | null }];
  const pref: Partial<Record<AlertModule, boolean>> = Object.fromEntries(((prefs ?? []) as Row[]).map(p => [p.module, Boolean(p.enabled)]));
  const formed = companyFormed(((recs as { data: Row[] | null }).data ?? []) as { kind: string; status: string }[]);
  const plan = activePlan((pays ?? []) as { product: string; status: string; created_at: string }[]);
  const country = String((biz as { data: Row | null }).data?.country ?? 'CI');
  return {
    waId: contact?.wa_id ? String(contact.wa_id) : null,
    eligible: canReceive({ linked: Boolean(contact?.wa_id), optedOut: Boolean(contact?.opted_out_at), consent: consent ? Boolean(consent.granted) : null }),
    enabled: (m: AlertModule) => moduleEnabled(m, pref, formed, plan),
    lang: officialUiLang(country) as UiLang,
  };
}

/** Queues a WhatsApp alert when the client can and wants to receive it. Same key = queued once. */
export async function enqueueAlert(db: Db, userId: string, businessId: string | null, alert: WaAlert): Promise<boolean> {
  const def = WA_ALERTS[alert.type];
  const ctx = await alertContext(db, userId, businessId).catch(() => null); // réglages illisibles : aucune alerte
  if (!ctx || !ctx.eligible || !ctx.enabled(def.module)) return false;
  const { error } = await db.from('whatsapp_alert_outbox').upsert({
    user_id: userId, business_id: businessId, module: def.module, alert_type: alert.type,
    dedupe_key: `${alert.type}:${alert.key}:${userId}`.slice(0, 200), lang: ctx.lang,
    params: alertParams(alert.type, alert.params), expires_at: expiresAt(alert.type),
  }, { onConflict: 'dedupe_key', ignoreDuplicates: true });
  if (error) throw new Error(`wa outbox insert failed: ${error.code}`);
  return true;
}

export const WA_ALERT_MAX_ATTEMPTS = 5;
const retryDelay = (attempt: number) => Math.min(6 * 3600_000, 2 ** attempt * 60_000);

/**
 * Sends due alerts (bounded run). Nothing is sent while the WhatsApp channel or the approved templates are missing:
 * alerts wait and expire instead of being sent late. Consent and STOP are re-checked right before each send.
 */
export async function dispatchAlerts(db: Db, opts: { limit?: number; budgetMs?: number } = {}) {
  const nowIso = new Date().toISOString();
  const { error: expErr } = await db.from('whatsapp_alert_outbox').update({ status: 'EXPIRED' }).eq('status', 'PENDING').lt('expires_at', nowIso);
  if (expErr) throw new Error(`wa outbox expiry failed: ${expErr.code}`);
  const { whatsappConfigured, sendWhatsAppTemplate } = await import('./whatsapp.server');
  const ready = whatsappConfigured() && process.env['WHATSAPP_ALERT_TEMPLATES_APPROVED'] === 'true';
  const { count: waiting } = await db.from('whatsapp_alert_outbox').select('id', { count: 'exact', head: true }).eq('status', 'PENDING');
  if (!ready) return { sent: 0, failed: 0, waiting: waiting ?? 0, channel: 'NOT_CONNECTED' as const };
  const { data: due, error } = await db.from('whatsapp_alert_outbox').select('*').eq('status', 'PENDING').lte('next_attempt_at', nowIso).order('next_attempt_at', { ascending: true }).limit(opts.limit ?? 50);
  if (error) throw new Error(`wa outbox read failed: ${error.code}`);
  const deadline = Date.now() + (opts.budgetMs ?? 30_000);
  let sent = 0, failed = 0, uncertain = 0;
  for (const a of (due ?? []) as Row[]) {
    if (Date.now() > deadline) break;
    const ctx = await alertContext(db, a.user_id, a.business_id).catch(() => null);
    if (!ctx) continue; // lecture en échec : rien n'est envoyé, nouvelle tentative au prochain passage
    if (!ctx.eligible || !ctx.waId || !ctx.enabled(a.module)) { await db.from('whatsapp_alert_outbox').update({ status: 'SKIPPED', last_error: 'CONSENT_OR_PREFERENCE' }).eq('id', a.id).eq('status', 'PENDING'); continue; }
    // Claim: compare-and-set PENDING -> SENDING. A row left in SENDING (outcome not recorded after a database
    // failure) is never sent again automatically: an accepted message must not go out twice.
    const { data: claimed, error: claimErr } = await db.from('whatsapp_alert_outbox').update({ status: 'SENDING' }).eq('id', a.id).eq('status', 'PENDING').eq('next_attempt_at', a.next_attempt_at).select('id');
    if (claimErr) throw new Error(`wa outbox claim failed: ${claimErr.code}`);
    if (!claimed?.length) continue;
    const attempts = Number(a.attempts) + 1;
    const r = await sendWhatsAppTemplate(ctx.waId, a.alert_type, a.lang, (a.params ?? []) as string[]);
    if (r.sent) {
      sent++;
      const { error: upd } = await db.from('whatsapp_alert_outbox').update({ status: 'ACCEPTED', attempts, provider_message_id: r.id, delivery_status: 'accepted', sent_at: new Date().toISOString(), last_error: null }).eq('id', a.id);
      if (upd) { uncertain++; console.error('wa outbox accepted update', upd.code); }
      else await reconcileEarlyStatuses(db, r.id);
      continue;
    }
    failed++;
    const final = attempts >= WA_ALERT_MAX_ATTEMPTS || r.code === 'INVALID_RECIPIENT';
    const { error: back } = await db.from('whatsapp_alert_outbox').update({ status: final ? 'FAILED' : 'PENDING', attempts, last_error: r.code.slice(0, 200), next_attempt_at: new Date(Date.now() + retryDelay(attempts)).toISOString() }).eq('id', a.id);
    if (back) { uncertain++; console.error('wa outbox failure update', back.code); }
  }
  return { sent, failed, uncertain, waiting: waiting ?? 0, channel: 'CONNECTED' as const };
}

const RANK: Record<string, number> = { accepted: 1, sent: 2, delivered: 3, read: 4 };
/** Applies a WhatsApp delivery status to the alert it belongs to; states only move forward, « failed » is final. */
export async function applyAlertStatus(db: Db, messageId: string, status: string, at?: string): Promise<boolean> {
  const { data: row, error } = await db.from('whatsapp_alert_outbox').select('id, delivery_status').eq('provider_message_id', messageId.slice(0, 200)).maybeSingle();
  if (error) throw new Error(`wa alert status read failed: ${error.code}`);
  if (!row) return false;
  const cur = String(row.delivery_status ?? 'accepted');
  if (cur === 'failed') return true;
  const next = status === 'failed' ? 'failed' : (RANK[status] ?? 0) > (RANK[cur] ?? 0) ? status : cur;
  if (next === cur) return true;
  const { error: upd } = await db.from('whatsapp_alert_outbox').update({ delivery_status: next, delivery_at: at ?? new Date().toISOString() }).eq('id', row.id).eq('delivery_status', cur);
  if (upd) throw new Error(`wa alert status update failed: ${upd.code}`);
  return true;
}

/** A status callback can arrive before the message id is saved: the logged webhook statuses are replayed once the id exists. */
async function reconcileEarlyStatuses(db: Db, messageId: string) {
  const { data, error } = await db.from('whatsapp_events').select('external_id').eq('kind', 'status').like('external_id', `${messageId.replace(/[%_]/g, '')}:%`).limit(10);
  if (error) { console.error('wa early statuses', error.code); return; } // next status callback updates the message
  for (const e of (data ?? []) as Row[]) { const s = String(e.external_id).split(':').pop() ?? ''; try { await applyAlertStatus(db, messageId, s); } catch { /* next callback will retry */ } }
}
