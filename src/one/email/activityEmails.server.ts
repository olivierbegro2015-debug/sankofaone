// Server-only: sends the activity e-mails after the caller checked the action. Admin client only.
// One log row per logical e-mail (unique dedupe key) so a retried request or an overlapping job never sends twice;
// the same key is the provider idempotency key. A failed send is retried by the next run with the same key.
import type { SupabaseClient } from '@supabase/supabase-js';
import { officialUiLang } from '../i18n';
import { publicBaseUrl } from '../publicUrl';
import { WA_EMAIL_DOMAIN } from '../authOtp';
import { deliverableEmail, emailEnabled, formatWhen, modeLabel, receivedKey, reminderDue, reminderKey, type EmailKind, type EmailVars } from './activityEmails';

type Db = SupabaseClient<any>;
type Row = any;
const TEMPLATE: Record<EmailKind, string> = { dossier_received: 'dossier-received', appointment_reminder: 'appointment-reminder', action_reminder: 'action-reminder', security_alert: 'security-alert' };

export async function emailPrefs(db: Db, userId: string): Promise<Partial<Record<EmailKind, boolean>>> {
  const { data, error } = await db.from('email_notification_prefs').select('kind, enabled').eq('user_id', userId);
  if (error) throw new Error(`email prefs read failed: ${error.code}`);
  return Object.fromEntries(((data ?? []) as Row[]).map(r => [r.kind, Boolean(r.enabled)]));
}

export type SendOutcome = 'SENT' | 'SUPPRESSED' | 'FAILED' | 'DISABLED' | 'NO_ADDRESS' | 'ALREADY_SENT';

/** Sends one activity e-mail to one user, at most once per key. Never throws: e-mail must not break the action. */
export async function sendActivityEmail(db: Db, input: { userId: string; businessId: string | null; country: string; kind: EmailKind; key: string; vars: EmailVars }): Promise<SendOutcome> {
  try {
    if (!emailEnabled(await emailPrefs(db, input.userId), input.kind)) return 'DISABLED';
    const { data: u, error: uErr } = await db.auth.admin.getUserById(input.userId);
    if (uErr) throw new Error(`user read failed: ${uErr.status ?? ''}`);
    const email = u?.user?.email;
    if (!deliverableEmail(email, WA_EMAIL_DOMAIN)) return 'NO_ADDRESS';
    const lang = officialUiLang(input.country);
    const { data: inserted, error: insErr } = await db.from('email_notification_log').upsert({ user_id: input.userId, business_id: input.businessId, kind: input.kind, dedupe_key: input.key, lang }, { onConflict: 'dedupe_key', ignoreDuplicates: true }).select('id');
    if (insErr) throw new Error(`email log insert failed: ${insErr.code}`);
    if (!inserted?.length) {
      // Already logged: a FAILED row, or a PENDING one abandoned for 30 min (the provider idempotency key prevents a double send), is taken back (compare-and-set, so concurrent runs do not both send).
      const { data: retry, error: rErr } = await db.from('email_notification_log').update({ status: 'PENDING', last_error: null }).eq('dedupe_key', input.key).or(`status.eq.FAILED,and(status.eq.PENDING,created_at.lt.${new Date(Date.now() - 30 * 60_000).toISOString()})`).select('id');
      if (rErr) throw new Error(`email log retry failed: ${rErr.code}`);
      if (!retry?.length) return 'ALREADY_SENT';
    }
    const { sendTemplateEmail } = await import('@/lib/email-templates/send-email');
    try {
      const r = await sendTemplateEmail(TEMPLATE[input.kind], email!, { templateData: { ...input.vars, lang, url: `${publicBaseUrl()}/` }, idempotencyKey: input.key });
      const status = r.sent ? 'SENT' : 'SUPPRESSED';
      await db.from('email_notification_log').update({ status, sent_at: r.sent ? new Date().toISOString() : null }).eq('dedupe_key', input.key);
      return status;
    } catch (e) {
      const code = (e as { code?: string }).code ?? (e as Error).message;
      await db.from('email_notification_log').update({ status: 'FAILED', last_error: String(code).slice(0, 200) }).eq('dedupe_key', input.key);
      console.error('activity email', input.kind, code);
      return 'FAILED';
    }
  } catch (e) {
    console.error('activity email', input.kind, (e as Error).message);
    return 'FAILED';
  }
}

/** « Dossier reçu » to every owner of the company, once per submission (record + revision). */
export async function sendDossierReceived(db: Db, business: { id: string; name: string; country: string }, record: { id: string; title: string; revision: number | string }) {
  const { data: owners, error } = await db.from('memberships').select('user_id').eq('business_id', business.id).eq('role', 'OWNER');
  // The dossier is already recorded: report the missed e-mail instead of failing the submission.
  if (error) { console.error('dossier received owners', error.code); return; }
  for (const o of (owners ?? []) as Row[]) {
    await sendActivityEmail(db, { userId: String(o.user_id), businessId: business.id, country: business.country, kind: 'dossier_received', key: `${receivedKey(record.id, record.revision)}:${o.user_id}`, vars: { company: business.name, dossier: record.title } });
  }
}

/** Hourly job: reminds the client who booked each confirmed appointment starting within 24 h (bounded run). */
export async function runAppointmentReminders(db: Db, opts: { limit?: number; nowMs?: number } = {}) {
  const nowMs = opts.nowMs ?? Date.now();
  const from = new Date(nowMs).toISOString();
  const to = new Date(nowMs + 24 * 3600_000).toISOString();
  // Every appointment of the next 24 h, page by page (already reminded ones are skipped by the e-mail log).
  const page = opts.limit ?? 100, all: Row[] = [];
  for (let offset = 0; offset < 5000; offset += page) {
    const { data, error } = await db.from('expert_appointments').select('id, business_id, requested_by, status, scheduled_at, mode, topic, country, businesses(name, country)').eq('status', 'CONFIRMED').gt('scheduled_at', from).lte('scheduled_at', to).order('scheduled_at').order('id').range(offset, offset + page - 1);
    if (error) throw new Error(`appointments read failed: ${error.code}`);
    all.push(...((data ?? []) as Row[]));
    if ((data ?? []).length < page) break;
  }
  const counts: Record<string, number> = {};
  for (const a of all) {
    if (!reminderDue(a, nowMs)) continue;
    const country = String(a.businesses?.country ?? a.country ?? 'CI');
    const lang = officialUiLang(country);
    const outcome = await sendActivityEmail(db, { userId: String(a.requested_by), businessId: a.business_id, country, kind: 'appointment_reminder', key: reminderKey(a.id, a.scheduled_at), vars: { company: String(a.businesses?.name ?? ''), when: formatWhen(a.scheduled_at, lang), mode: modeLabel(String(a.mode), lang), topic: String(a.topic ?? '').slice(0, 160) } });
    counts[outcome] = (counts[outcome] ?? 0) + 1;
  }
  return counts;
}

/** Send log kept 12 months (anti-duplicate and support), then deleted. Choices are kept until changed or account deletion. */
export const EMAIL_LOG_RETENTION_DAYS = 365;
export async function purgeEmailLog(db: Db, nowMs = Date.now()) {
  const { error } = await db.from('email_notification_log').delete().lt('created_at', new Date(nowMs - EMAIL_LOG_RETENTION_DAYS * 86400_000).toISOString());
  if (error) throw new Error(`email log purge failed: ${error.code}`);
}
