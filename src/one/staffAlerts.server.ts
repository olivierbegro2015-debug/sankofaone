// Server-only: tells the back-office team about client events (in-app at once, e-mail by the sweep job).
// Admin client only; callers already checked the action. Never throws into the client's action.
import type { SupabaseClient } from '@supabase/supabase-js';
import { notifyUsers } from './notify.server';
import { publicBaseUrl } from './publicUrl';
import { WA_EMAIL_DOMAIN } from './authOtp';
import { deliverableEmail } from './email/activityEmails';
import { adminScope } from './adminScope';
import { PAYMENT_WA_ALERT, paymentWaParams, auditAlertKey, youthAlertKey, youthCardAlert, partnerAlert, partnerAlertKey, paymentAlert, paymentAlertBody, paymentAlertKey, refundDueAlert, refundAlertKey, staffAlertBody, staffAlertFor, staffRecipients, type StaffAlert, type StaffMember } from './staffAlerts';

type Db = SupabaseClient<any>;
type Row = any;
type Pending = { key: string; alert: StaffAlert; body: string; country: string | null };

export async function loadStaff(db: Db): Promise<StaffMember[]> {
  const [{ data: roles, error: rErr }, { data: scopes, error: sErr }] = await Promise.all([
    db.from('user_roles').select('user_id').eq('role', 'admin').limit(50),
    db.from('admin_scopes').select('user_id, scope'),
  ]);
  if (rErr || sErr) throw new Error(`staff read failed: ${(rErr ?? sErr)?.code}`);
  const by = new Map<string, string[]>();
  for (const s of (scopes ?? []) as Row[]) by.set(String(s.user_id), [...(by.get(String(s.user_id)) ?? []), String(s.scope)]);
  return ((roles ?? []) as Row[]).map(r => ({ userId: String(r.user_id), scopes: by.get(String(r.user_id)) ?? [] }));
}

async function notifyStaff(db: Db, staff: StaffMember[], items: Pending[]) {
  for (const it of items) {
    const to = staffRecipients(staff, it.country);
    if (to.length) await notifyUsers(db, to, { title: `${it.alert.priority === 'HIGH' ? '🔔 ' : ''}${it.alert.title}`, body: it.body, dedupeKey: it.key });
  }
}

const auditItems = (rows: Row[]): Pending[] => rows.flatMap(r => {
  const alert = staffAlertFor(String(r.action));
  const biz = r.businesses as Row | null;
  if (!alert || biz?.is_test) return [];
  return [{ key: auditAlertKey(String(r.id)), alert, body: staffAlertBody(biz?.name, biz?.country), country: biz?.country ?? null }];
});

/** Immediate in-app alert right after the engine wrote its audit events (e-mail follows with the sweep). */
export async function alertStaffForAudit(db: Db, businessId: string, actorId: string, actions: { id: string; action: string }[]) {
  try {
    const relevant = actions.filter(a => staffAlertFor(a.action));
    if (!relevant.length) return;
    const staff = await loadStaff(db);
    if (staff.some(s => s.userId === actorId)) return; // the team does not alert itself
    const { data: biz, error: bizErr } = await db.from('businesses').select('name, country, is_test').eq('id', businessId).maybeSingle();
    // Unreadable company: no nameless alert (nor one for a test company); the audit sweep picks it up.
    if (bizErr) throw new Error(`staff alert business ${bizErr.code}`);
    await notifyStaff(db, staff, auditItems(relevant.map(a => ({ ...a, businesses: biz }))));
  } catch (e) { console.error('staff alert', (e as Error).message); }
}

async function cursor(db: Db, id: string, init: () => Promise<{ last_seq: number; last_at: string }>) {
  const { data, error } = await db.from('staff_alert_cursor').select('last_seq, last_at').eq('id', id).maybeSingle();
  if (error) throw new Error(`cursor read failed: ${error.code}`);
  if (data) return { seq: Number(data.last_seq), at: String(data.last_at), fresh: false };
  // First run: start from now, so the past history is never replayed as new alerts.
  const start = await init();
  const { error: insErr } = await db.from('staff_alert_cursor').upsert({ id, ...start }, { onConflict: 'id', ignoreDuplicates: true });
  if (insErr) throw new Error(`cursor init failed: ${insErr.code}`);
  return { seq: start.last_seq, at: start.last_at, fresh: true };
}
const saveCursor = async (db: Db, id: string, v: { last_seq?: number; last_at?: string }) => {
  const { error } = await db.from('staff_alert_cursor').update({ ...v, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(`cursor save failed: ${error.code}`);
};

/** One e-mail per admin and per alert, at most once (unique log key = provider idempotency key). */
async function emailStaff(db: Db, staff: StaffMember[], items: Pending[]) {
  if (!items.length) return { sent: 0, failed: 0 };
  const { sendTemplateEmail } = await import('@/lib/email-templates/send-email');
  const emails = new Map<string, string | null>();
  let sent = 0, failed = 0;
  for (const it of items) {
    for (const userId of staffRecipients(staff, it.country)) {
      if (!emails.has(userId)) { const { data, error: uErr } = await db.auth.admin.getUserById(userId); if (uErr) { console.error('staff email address', uErr.status); failed++; continue; } emails.set(userId, data?.user?.email ?? null); }
      const email = emails.get(userId);
      if (!deliverableEmail(email, WA_EMAIL_DOMAIN)) continue;
      const key = `${it.key}:${userId}`.slice(0, 200);
      const { data: ins, error } = await db.from('email_notification_log').upsert({ user_id: userId, kind: 'staff_alert', dedupe_key: key, lang: 'fr' }, { onConflict: 'dedupe_key', ignoreDuplicates: true }).select('id');
      if (error) { console.error('staff email log', error.code); failed++; continue; }
      if (!ins?.length) {
        const { data: retry, error: retryErr } = await db.from('email_notification_log').update({ status: 'PENDING', last_error: null }).eq('dedupe_key', key).eq('status', 'FAILED').select('id');
        if (retryErr) { console.error('staff email retry', retryErr.code); failed++; continue; }
        if (!retry?.length) continue;
      }
      try {
        const r = await sendTemplateEmail('staff-alert', email!, { templateData: { title: it.alert.title, body: it.body, high: it.alert.priority === 'HIGH', url: `${publicBaseUrl()}/?espace=1#admin` }, idempotencyKey: key });
        await db.from('email_notification_log').update({ status: r.sent ? 'SENT' : 'SUPPRESSED', sent_at: r.sent ? new Date().toISOString() : null }).eq('dedupe_key', key);
        if (r.sent) sent++;
      } catch (e) {
        failed++;
        const code = (e as { code?: string }).code ?? (e as Error).message;
        await db.from('email_notification_log').update({ status: 'FAILED', last_error: String(code).slice(0, 200) }).eq('dedupe_key', key);
        console.error('staff email', code);
      }
    }
  }
  return { sent, failed };
}

// Meta can take up to 24 h to review a message, longer if it has to be corrected: a payment waits up to 7 days.
const WA_WINDOW_MS = 7 * 864e5;
// The job only has a few seconds in the background: a small batch per run, the rest goes 5 minutes later.
const WA_BATCH = 10;

/** Meta's review state of the payment message; null when it cannot be read (the send is then simply tried). */
async function paymentTemplateStatus(): Promise<string | null> {
  const { waEndpoint } = await import('./whatsappTransport.server');
  const ep = waEndpoint('templates', { name: PAYMENT_WA_ALERT.template, fields: 'name,status,language' });
  if (!ep) return null;
  try {
    const res = await fetch(ep.url, { headers: ep.headers, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const { data } = await res.json() as { data?: { name?: string; language?: string; status?: string }[] };
    if (!data) return null;
    return data.find(t => t.name === PAYMENT_WA_ALERT.template && t.language === PAYMENT_WA_ALERT.language)?.status ?? 'MISSING';
  } catch { return null; }
}

/**
 * WhatsApp copy of each confirmed payment to the owner's number, sent at most once per payment (claimed in the send
 * log first). While Meta has not approved the message nothing is sent; the payment waits up to 7 days. A refused send
 * is retried at the next run.
 */
export async function sendPaymentWaAlerts(db: Db, staff: StaffMember[], now = Date.now()) {
  const logOwner = staff.find(s => adminScope(s.scopes).global)?.userId;
  if (!logOwner) return { waSent: 0, waFailed: 0 };
  // Start mark set on the first run: payments made before this alert existed are never sent.
  const start = await cursor(db, 'wa_payments', async () => ({ last_seq: 0, last_at: new Date(now).toISOString() }));
  const since = new Date(Math.max(Date.parse(start.at), now - WA_WINDOW_MS)).toISOString();
  const { data, error } = await db.from('payments').select('id, product, amount, currency, provider, businesses(name, is_test)').eq('status', 'PAID').gte('paid_at', since).order('paid_at', { ascending: true }).limit(1000);
  if (error) throw new Error(`wa payments read failed: ${error.code}`);
  // Already sent ones are set aside first, so they never crowd newer payments out of the batch.
  const { data: done, error: doneErr } = await db.from('email_notification_log').select('dedupe_key').eq('status', 'SENT').like('dedupe_key', 'staff:wa:payment:%').gte('created_at', since).limit(1000);
  if (doneErr) throw new Error(`wa payment log read failed: ${doneErr.code}`);
  const sent = new Set(((done ?? []) as Row[]).map(r => String(r.dedupe_key)));
  const todo = ((data ?? []) as Row[]).filter(r => !r.businesses?.is_test && !sent.has(`staff:wa:payment:${r.id}`));
  if (!todo.length) return { waSent: 0, waFailed: 0 };
  const review = await paymentTemplateStatus();
  if (review && review !== 'APPROVED') {
    console.warn('wa payment alert waiting for Meta', review, todo.length);
    return { waSent: 0, waFailed: 0, waWaiting: todo.length };
  }
  const { waPostMessage, waErrorCode } = await import('./whatsappTransport.server');
  let waSent = 0, waFailed = 0;
  for (const r of todo.slice(0, WA_BATCH)) {
    const key = `staff:wa:payment:${r.id}`;
    const { data: ins, error: insErr } = await db.from('email_notification_log').upsert({ user_id: logOwner, kind: 'staff_alert', dedupe_key: key, lang: 'fr' }, { onConflict: 'dedupe_key', ignoreDuplicates: true }).select('id');
    if (insErr) { console.error('wa payment log', insErr.code); waFailed++; continue; }
    if (!ins?.length) {
      const { data: retry, error: retryErr } = await db.from('email_notification_log').update({ status: 'PENDING', last_error: null }).eq('dedupe_key', key).eq('status', 'FAILED').select('id');
      if (retryErr) { console.error('wa payment retry', retryErr.code); waFailed++; continue; }
      if (!retry?.length) continue;
    }
    let code = 'NOT_CONFIGURED';
    try {
      const res = await waPostMessage({ messaging_product: 'whatsapp', recipient_type: 'individual', to: PAYMENT_WA_ALERT.to, type: 'template', template: { name: PAYMENT_WA_ALERT.template, language: { code: PAYMENT_WA_ALERT.language }, components: [{ type: 'body', parameters: paymentWaParams(r.businesses?.name, String(r.product), r.amount, r.currency, r.provider).map(text => ({ type: 'text', text })) }] } });
      if (res) { const text = await res.text(); code = res.ok ? '' : waErrorCode(res.status, text); }
    } catch { code = 'NETWORK'; }
    const { error: saveErr } = await db.from('email_notification_log').update(code ? { status: 'FAILED', last_error: code.slice(0, 200) } : { status: 'SENT', sent_at: new Date().toISOString() }).eq('dedupe_key', key);
    if (saveErr) console.error('wa payment log save', saveErr.code);
    if (code) { waFailed++; console.error('wa payment alert', code); } else waSent++;
  }
  return { waSent, waFailed };
}

/**
 * Sweep job (every 5 min): new audit events, confirmed payments and partner applications since the last run.
 * In-app alerts are deduplicated per event, e-mails per event and admin, so overlapping runs never double-send.
 */
export async function runStaffAlertSweep(db: Db, opts: { limit?: number } = {}) {
  const limit = opts.limit ?? 200;
  const staff = await loadStaff(db);
  const items: Pending[] = [];
  // Cursors move only once the alerts are durably recorded (deduplicated in-app notices), so a crash never drops events.
  const cursorSaves: Array<() => Promise<unknown>> = [];

  const a = await cursor(db, 'audit', async () => {
    const { data, error } = await db.from('audit').select('seq').order('seq', { ascending: false }).limit(1).maybeSingle();
    // Unreadable journal: never start from 0 (that would re-alert the whole history).
    if (error) throw new Error(`staff alert audit start ${error.code}`);
    return { last_seq: Number(data?.seq ?? 0), last_at: new Date().toISOString() };
  });
  if (!a.fresh) {
    const { data, error } = await db.from('audit').select('id, seq, action, actor, businesses(name, country, is_test)').gt('seq', a.seq).order('seq', { ascending: true }).limit(limit);
    if (error) throw new Error(`audit read failed: ${error.code}`);
    const rows = (data ?? []) as Row[];
    // The audit keeps the author's display name only: skip events written under a team member's name.
    const { data: profiles } = staff.length ? await db.from('profiles').select('name').in('id', staff.map(m => m.userId)) : { data: [] };
    const staffNames = new Set(((profiles ?? []) as Row[]).map(r => String(r.name ?? '')).filter(Boolean));
    items.push(...auditItems(rows.filter(r => !staffNames.has(String(r.actor ?? '')))));
    if (rows.length) cursorSaves.push(() => saveCursor(db, 'audit', { last_seq: Number(rows[rows.length - 1].seq) }));
  }

  const p = await cursor(db, 'payments', async () => ({ last_seq: 0, last_at: new Date().toISOString() }));
  if (!p.fresh) {
    const { data, error } = await db.from('payments').select('id, product, amount, currency, provider, paid_at, businesses(name, country, is_test)').eq('status', 'PAID').gte('paid_at', p.at).order('paid_at', { ascending: true }).limit(limit);
    if (error) throw new Error(`payments read failed: ${error.code}`);
    const rows = (data ?? []) as Row[];
    for (const r of rows) if (!r.businesses?.is_test) items.push({ key: paymentAlertKey(String(r.id)), alert: paymentAlert(String(r.product)), body: paymentAlertBody(r.businesses?.name, r.businesses?.country, r.amount, r.currency, r.provider), country: r.businesses?.country ?? null });
    if (rows.length) cursorSaves.push(() => saveCursor(db, 'payments', { last_at: String(rows[rows.length - 1].paid_at) }));
  }

  const pa = await cursor(db, 'partners', async () => ({ last_seq: 0, last_at: new Date().toISOString() }));
  if (!pa.fresh) {
    const { data, error } = await db.from('partner_applications').select('id, organization, country, created_at').gte('created_at', pa.at).order('created_at', { ascending: true }).limit(limit);
    if (error) throw new Error(`partner applications read failed: ${error.code}`);
    const rows = (data ?? []) as Row[];
    for (const r of rows) items.push({ key: partnerAlertKey(String(r.id)), alert: partnerAlert(), body: staffAlertBody(r.organization, r.country), country: r.country ?? null });
    if (rows.length) cursorSaves.push(() => saveCursor(db, 'partners', { last_at: String(rows[rows.length - 1].created_at) }));
  }

  // Carte Jeunes (Olivier, 20 nov. 2026) : un paiement remisé en attente depuis plus d'une heure est annulé.
  const { error: cancelErr } = await db.rpc('cancel_stale_youth_payments', {});
  if (cancelErr) console.error('youth payment cancel', cancelErr.code);
  const rf = await cursor(db, 'refunds', async () => ({ last_seq: 0, last_at: new Date().toISOString() }));
  if (!rf.fresh) {
    const { data, error } = await db.from('payments').select('id, updated_at, businesses(name, country, is_test)').eq('status', 'REFUND_DUE').gte('updated_at', rf.at).order('updated_at', { ascending: true }).limit(limit);
    if (error) throw new Error(`refunds read failed: ${error.code}`);
    const rows = (data ?? []) as Row[];
    for (const r of rows) if (!r.businesses?.is_test) items.push({ key: refundAlertKey(String(r.id)), alert: refundDueAlert(), body: staffAlertBody(r.businesses?.name, r.businesses?.country), country: r.businesses?.country ?? null });
    if (rows.length) cursorSaves.push(() => saveCursor(db, 'refunds', { last_at: String(rows[rows.length - 1].updated_at) }));
  }

  const y = await cursor(db, 'youth', async () => ({ last_seq: 0, last_at: new Date().toISOString() }));
  if (!y.fresh) {
    const { data, error } = await db.from('youth_card_links').select('id, requested_at').or('status.eq.pending,recheck.eq.PENDING').gte('requested_at', y.at).order('requested_at', { ascending: true }).limit(limit);
    if (error) throw new Error(`youth card read failed: ${error.code}`);
    const rows = (data ?? []) as Row[];
    for (const r of rows) items.push({ key: youthAlertKey(String(r.id), String(r.requested_at)), alert: youthCardAlert(), body: 'Demande de vérification · CI', country: 'CI' });
    if (rows.length) cursorSaves.push(() => saveCursor(db, 'youth', { last_at: String(rows[rows.length - 1].requested_at) }));
  }

  await notifyStaff(db, staff, items);
  for (const save of cursorSaves) await save();
  const email = await emailStaff(db, staff, items);
  // A WhatsApp failure never blocks the e-mail and in-app alerts above.
  const wa = await sendPaymentWaAlerts(db, staff).catch(e => { console.error('wa payment alerts', (e as Error).message); return { waSent: 0, waFailed: -1 }; });
  return { alerts: items.length, ...email, ...wa };
}

/** Alerts the team at once (in-app + e-mail) for one item, deduplicated by key. Never throws. */
export async function alertStaffNow(db: Db, item: { key: string; title: string; body: string; country: string | null }) {
  try {
    const staff = await loadStaff(db);
    const it: Pending = { key: item.key, alert: { title: item.title, priority: 'NORMAL' as StaffAlert['priority'] }, body: item.body, country: item.country };
    await notifyStaff(db, staff, [it]);
    await emailStaff(db, staff, [it]);
  } catch (e) { console.error('staff alert now', (e as Error).message); }
}
