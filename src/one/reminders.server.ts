// Server-only: daily automatic client reminders (in-app + WhatsApp when allowed + e-mail). Bounded per run,
// single-flight, and idempotent: each reminder milestone has a dedupe key, so a second run sends nothing more.
import type { SupabaseClient } from '@supabase/supabase-js';
import { acquire, release } from './automation.server';
import { notifyUsers } from './notify.server';
import { activePlan } from './payments';
import { documentsToSign } from './signQueue';
import { REMINDER_TEXT, STAFF_STEP_TEXT, dueMilestone, dueStaffMilestone, fillReminder, reminderFor, reminderKey, staffStepFor, staffStepKey } from './reminders';
import type { DocumentItem, RecordItem } from './types';
import { recoveryAllowed, recoveryBody } from './recovery';
import { submitBlockers } from './v5/express';

type Db = SupabaseClient<any>;
type Row = any;
export const REMINDER_LIMITS = { page: 500, perRun: 150, leaseMs: 300_000, budgetMs: 50_000 };

const sinceOf = (r: Row): string => String(
  r.status === 'DEPOSIT_REPORTED' ? r.data?.depositRecordedAt ?? r.updated_at
  : r.status === 'OFFICIAL_PROOF_RECORDED' ? r.data?.officialRecordedAt ?? r.updated_at
  : r.status === 'APPROVED' ? r.data?.reviewedAt ?? r.updated_at
  : r.updated_at);

export async function runReminders(db: Db, nowMs = Date.now()) {
  const out = { ok: true, checked: 0, sent: 0, staffSent: 0, errors: 0 };
  const lease = await acquire(db, 'reminders', REMINDER_LIMITS.leaseMs);
  if (!lease.ok) return { ...out, ...lease };
  const started = Date.now();
  try {
    const since = new Date(nowMs - 40 * 864e5).toISOString();
    // Every dossier of the window, page by page: beyond one page the newest dossiers must still get their reminders and escalations.
    const { readPages } = await import('./pagedRead');
    const rows = await readPages(async (from, to) => {
      const { data, error } = await db.from('records').select('id, business_id, title, status, data, updated_at, businesses(name, country, legal_form)').eq('kind', 'formalizations')
        .in('status', ['DRAFT', 'IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED']).gte('updated_at', since).order('updated_at', { ascending: true }).order('id').range(from, to);
      if (error) throw new Error(`reminder candidates read failed: ${error.code}`);
      return (data ?? []) as Row[];
    }, 10000);
    const bids = [...new Set(rows.map(r => String(r.business_id)))];
    const docsBy = new Map<string, DocumentItem[]>(), piecesBy = new Map<string, DocumentItem[]>(), paysBy = new Map<string, Row[]>(), ownersBy = new Map<string, string[]>();
    for (let i = 0; i < bids.length; i += 100) {
      const ids = bids.slice(i, i + 100);
      const [docs, pays, owners] = await Promise.all([
        db.from('documents').select('id, business_id, name, category, mime_type, created_at').in('business_id', ids).in('category', ['Formalisation', 'Identité', 'Juridique']),
        db.from('payments').select('business_id, product, status, created_at, paid_at').in('business_id', ids).eq('status', 'PAID'),
        db.from('memberships').select('business_id, user_id').in('business_id', ids).eq('role', 'OWNER'),
      ]);
      if (docs.error || pays.error || owners.error) throw new Error('reminder context read failed');
      for (const d of (docs.data ?? []) as Row[]) { const l = (d.category === 'Formalisation' ? docsBy : piecesBy).get(d.business_id) ?? []; l.push({ id: d.id, businessId: d.business_id, name: d.name, category: d.category, mimeType: d.mime_type, size: 0, checksum: '', version: 1, createdAt: d.created_at }); (d.category === 'Formalisation' ? docsBy : piecesBy).set(d.business_id, l); }
      for (const p of (pays.data ?? []) as Row[]) { const l = paysBy.get(p.business_id) ?? []; l.push(p); paysBy.set(p.business_id, l); }
      for (const o of (owners.data ?? []) as Row[]) { const l = ownersBy.get(o.business_id) ?? []; l.push(String(o.user_id)); ownersBy.set(o.business_id, l); }
    }
    // F12 Recovery: « finish your dossier » reminders follow each owner's choice (all channels) and a global
    // per-person frequency cap, whatever the number of dossiers.
    const allOwners = [...new Set([...ownersBy.values()].flat())];
    const recoveryOff = new Set<string>(), lastRecovery = new Map<string, string>();
    for (let i = 0; i < allOwners.length; i += 100) {
      const ids = allOwners.slice(i, i + 100);
      const [prefs, sent] = await Promise.all([
        db.from('recovery_preferences').select('user_id, reminders_enabled').in('user_id', ids),
        db.from('notifications').select('user_id, created_at').in('user_id', ids).like('dedupe_key', 'remind:finish_dossier:%').order('created_at', { ascending: false }).limit(1000),
      ]);
      if (prefs.error || sent.error) throw new Error('recovery context read failed');
      for (const p of (prefs.data ?? []) as Row[]) if (p.reminders_enabled === false) recoveryOff.add(String(p.user_id));
      for (const n of (sent.data ?? []) as Row[]) if (!lastRecovery.has(String(n.user_id))) lastRecovery.set(String(n.user_id), String(n.created_at));
    }
    const { sendActivityEmail } = await import('./email/activityEmails.server');
    // Steps waiting on the team: escalate at fixed milestones to the staff of the dossier's country (in-app, once each).
    try {
      const { loadStaff } = await import('./staffAlerts.server');
      const { staffRecipients } = await import('./staffAlerts');
      const staff = await loadStaff(db);
      for (const r of rows) {
        const step = staffStepFor({ status: r.status, origin: r.data?.origin, proofAutoPending: r.data?.proofSpotCheck === 'PENDING' });
        if (!step) continue;
        const since = step === 'proof_check' ? String(r.data?.officialRecordedAt ?? r.updated_at) : sinceOf(r);
        const m = dueStaffMilestone(step, since, nowMs);
        if (m === null) continue;
        const to = staffRecipients(staff, r.businesses?.country);
        if (!to.length) continue;
        const fresh = await notifyUsers(db, to, { title: STAFF_STEP_TEXT[step].replace('{days}', String(m)), body: `${r.businesses?.name ?? r.title ?? ''} (${r.businesses?.country ?? ''}) — action humaine requise dans le back-office.`, dedupeKey: staffStepKey(step, r.id, m) });
        if (fresh.length) out.staffSent++;
      }
    } catch (e) { out.errors++; console.error('staff step reminders', (e as Error).message); }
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
      const recovery = kind === 'finish_dossier';
      const owners = (ownersBy.get(r.business_id) ?? []).filter(u => !recovery || recoveryAllowed({ enabled: !recoveryOff.has(u), lastSentAt: lastRecovery.get(u), nowMs }));
      if (!owners.length) continue;
      const t = REMINDER_TEXT[kind];
      const key = reminderKey(kind, r.id, milestone);
      const pieces = [...(piecesBy.get(r.business_id) ?? []), ...(docsBy.get(r.business_id) ?? [])];
      const body = recovery
        ? recoveryBody(String(r.title ?? ''), submitBlockers({ status: r.status, data: r.data ?? {} } as RecordItem, String(r.businesses?.legal_form ?? r.data?.legalForm ?? ''), pieces))
        : fillReminder(t.body, { dossier: r.title, count: toSign });
      try {
        const fresh = await notifyUsers(db, owners, { businessId: r.business_id, title: t.title, body, dedupeKey: key, alert: { type: 'dossier_update', params: [r.title, t.action], key } });
        // E-mail for every owner (its own dedupe key): a failed e-mail is retried even when the in-app notice already exists.
        for (const userId of owners) if (await sendActivityEmail(db, { userId, businessId: r.business_id, country: r.businesses?.country ?? 'CI', kind: 'action_reminder', key: `${key}:${userId}`.slice(0, 200), vars: { company: r.businesses?.name ?? '', title: t.title, body } }) === 'FAILED') out.errors++;
        if (recovery) for (const u of fresh) lastRecovery.set(u, new Date(nowMs).toISOString());
        if (fresh.length) out.sent++;
      } catch (e) { out.errors++; console.error('reminder', r.id, (e as Error).message); }
    }
  } finally {
    await release(db, 'reminders', out);
  }
  return out;
}
