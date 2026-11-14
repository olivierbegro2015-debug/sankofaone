// Server-only: daily automatic client reminders (in-app + WhatsApp when allowed + e-mail). Bounded per run,
// single-flight, and idempotent: each reminder milestone has a dedupe key, so a second run sends nothing more.
import type { SupabaseClient } from '@supabase/supabase-js';
import { acquire, release } from './automation.server';
import { notifyUsers } from './notify.server';
import { activePlan } from './payments';
import { documentsToSign } from './signQueue';
import { REMINDER_TEXT, dueMilestone, fillReminder, reminderFor, reminderKey } from './reminders';
import type { DocumentItem } from './types';

type Db = SupabaseClient<any>;
type Row = any;
export const REMINDER_LIMITS = { page: 500, perRun: 150, leaseMs: 300_000, budgetMs: 50_000 };

const sinceOf = (r: Row): string => String(
  r.status === 'DEPOSIT_REPORTED' ? r.data?.depositRecordedAt ?? r.updated_at
  : r.status === 'OFFICIAL_PROOF_RECORDED' ? r.data?.officialRecordedAt ?? r.updated_at
  : r.status === 'APPROVED' ? r.data?.reviewedAt ?? r.updated_at
  : r.updated_at);

export async function runReminders(db: Db, nowMs = Date.now()) {
  const out = { ok: true, checked: 0, sent: 0, errors: 0 };
  const lease = await acquire(db, 'reminders', REMINDER_LIMITS.leaseMs);
  if (!lease.ok) return { ...out, ok: false, ...lease };
  const started = Date.now();
  try {
    const since = new Date(nowMs - 40 * 864e5).toISOString();
    const { data, error } = await db.from('records').select('id, business_id, title, status, data, updated_at, businesses(name, country)').eq('kind', 'formalizations')
      .in('status', ['DRAFT', 'IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED']).gte('updated_at', since).order('updated_at', { ascending: true }).limit(REMINDER_LIMITS.page);
    if (error) throw new Error(`reminder candidates read failed: ${error.code}`);
    const rows = (data ?? []) as Row[];
    const bids = [...new Set(rows.map(r => String(r.business_id)))];
    const docsBy = new Map<string, DocumentItem[]>(), paysBy = new Map<string, Row[]>(), ownersBy = new Map<string, string[]>();
    for (let i = 0; i < bids.length; i += 100) {
      const ids = bids.slice(i, i + 100);
      const [docs, pays, owners] = await Promise.all([
        db.from('documents').select('id, business_id, name, category, mime_type, created_at').in('business_id', ids).eq('category', 'Formalisation'),
        db.from('payments').select('business_id, product, status, created_at').in('business_id', ids).eq('status', 'PAID'),
        db.from('memberships').select('business_id, user_id').in('business_id', ids).eq('role', 'OWNER'),
      ]);
      if (docs.error || pays.error || owners.error) throw new Error('reminder context read failed');
      for (const d of (docs.data ?? []) as Row[]) { const l = docsBy.get(d.business_id) ?? []; l.push({ id: d.id, businessId: d.business_id, name: d.name, category: d.category, mimeType: d.mime_type, size: 0, checksum: '', version: 1, createdAt: d.created_at }); docsBy.set(d.business_id, l); }
      for (const p of (pays.data ?? []) as Row[]) { const l = paysBy.get(p.business_id) ?? []; l.push(p); paysBy.set(p.business_id, l); }
      for (const o of (owners.data ?? []) as Row[]) { const l = ownersBy.get(o.business_id) ?? []; l.push(String(o.user_id)); ownersBy.set(o.business_id, l); }
    }
    const { sendActivityEmail } = await import('./email/activityEmails.server');
    for (const r of rows) {
      if (out.sent >= REMINDER_LIMITS.perRun || Date.now() - started > REMINDER_LIMITS.budgetMs) break;
      out.checked++;
      const toSign = documentsToSign(docsBy.get(r.business_id) ?? []).length;
      const kind = reminderFor({ recordId: r.id, status: r.status, origin: r.data?.origin, since: sinceOf(r), hasCertificate: Boolean(r.data?.certificateDocumentId), hasReceipt: Boolean(r.data?.receiptDocumentId), toSign, hasPlan: Boolean(activePlan(paysBy.get(r.business_id) ?? [], nowMs)) });
      if (!kind) continue;
      // Signatures count from when the documents were produced; the other reminders from the waiting state.
      const start = kind === 'sign_documents' ? (documentsToSign(docsBy.get(r.business_id) ?? []).map(d => d.createdAt).sort()[0] ?? sinceOf(r)) : sinceOf(r);
      const milestone = dueMilestone(kind, start, nowMs);
      if (milestone === null) continue;
      const owners = ownersBy.get(r.business_id) ?? [];
      if (!owners.length) continue;
      const t = REMINDER_TEXT[kind];
      const key = reminderKey(kind, r.id, milestone);
      const body = fillReminder(t.body, { dossier: r.title, count: toSign });
      try {
        const fresh = await notifyUsers(db, owners, { businessId: r.business_id, title: t.title, body, dedupeKey: key, alert: { type: 'dossier_update', params: [r.title, t.action], key } });
        for (const userId of fresh) await sendActivityEmail(db, { userId, businessId: r.business_id, country: r.businesses?.country ?? 'CI', kind: 'action_reminder', key: `${key}:${userId}`.slice(0, 200), vars: { company: r.businesses?.name ?? '', title: t.title, body } });
        if (fresh.length) out.sent++;
      } catch (e) { out.errors++; console.error('reminder', r.id, (e as Error).message); }
    }
  } finally {
    await release(db, 'reminders', out);
  }
  return out;
}
