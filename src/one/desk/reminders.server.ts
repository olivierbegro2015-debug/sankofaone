// Daily job: reminds the agent who holds each desk dossier of its fixed-rule risk alerts and due 12-month
// follow-up check-ins (src/one/desk/followup.ts). In-app notification + activity e-mail, each at most once per
// dossier, reason and step (dedupe keys), bounded per run. WhatsApp reminders wait for the connected channel.
import type { SupabaseClient } from '@supabase/supabase-js';
import { notifyUsers } from '../notify.server';
import { sendActivityEmail } from '../email/activityEmails.server';
import { followupAttempt, followupPlan, followupReminderKey, riskAlerts, FOLLOWUP_STEPS, RISKS, type FollowupStepId } from './followup';

type Row = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const PAGE = 500, MAX_SENDS = 300;

export async function runDeskReminders(db: SupabaseClient, now = Date.now()) {
  let sent = 0, scanned = 0, errors = 0;
  for (let after = '00000000-0000-0000-0000-000000000000'; sent < MAX_SENDS;) {
    const { data, error } = await db.from('desk_census').select('id, reference, country, first_name, last_name, usual_name, phone, status, status_at, created_at, abandoned_at, complement_requested_at, orientation_path, followup_started_at, agent_user_id, application_id')
      .is('abandoned_at', null).is('duplicate_of', null).not('status', 'in', '(DOCUMENTS_REMIS,REFUS_OFFICIEL)').gt('id', after).order('id').limit(PAGE);
    if (error) throw new Error(`desk reminders read failed: ${error.code}`);
    const rows = (data ?? []) as Row[];
    if (!rows.length) break;
    after = rows[rows.length - 1].id;
    scanned += rows.length;
    const ids = rows.map(r => r.id);
    const apps = [...new Set(rows.map(r => r.application_id).filter(Boolean))];
    const [{ data: charges, error: cErr }, { data: checks, error: eErr }, { data: heads, error: hErr }] = await Promise.all([
      db.from('desk_charges').select('census_id, amount').in('census_id', ids).eq('payer', 'ENTREPRENEUR').eq('status', 'DUE'),
      db.from('desk_dossier_events').select('census_id, note, created_at').in('census_id', ids).eq('action', 'FOLLOWUP_DONE'),
      // Référent du guichet (SV-02, J+21) : le titulaire de la candidature partenaire du même guichet.
      apps.length ? db.from('partner_applications').select('id, user_id').in('id', apps).eq('status', 'APPROVED') : Promise.resolve({ data: [], error: null }),
    ]);
    if (cErr || eErr || hErr) throw new Error('desk reminders extras read failed');
    const due = new Map<string, number>(); for (const c of (charges ?? []) as Row[]) due.set(c.census_id, (due.get(c.census_id) ?? 0) + c.amount);
    const done = new Map<string, Partial<Record<FollowupStepId, string>>>();
    for (const e of (checks ?? []) as Row[]) { const s = String(e.note ?? '').split(':')[0] as FollowupStepId; if (FOLLOWUP_STEPS.some(f => f.id === s)) done.set(e.census_id, { ...done.get(e.census_id), [s]: e.created_at }); }
    const referents = (r: Row): string[] => { const ids = ((heads ?? []) as Row[]).filter(h => h.id === r.application_id).map(h => h.user_id as string); return ids.length ? ids : [r.agent_user_id]; };
    for (const r of rows) {
      if (sent >= MAX_SENDS) break;
      const plan = followupPlan(r.followup_started_at, done.get(r.id) ?? {}, now);
      const risks = riskAlerts({ status: r.status, statusAt: r.status_at, createdAt: r.created_at, abandonedAt: r.abandoned_at, phone: r.phone, complementRequestedAt: r.complement_requested_at, entrepreneurDue: due.get(r.id) ?? 0, path: r.orientation_path, followupLate: 0 }, now);
      const name = String(r.usual_name || `${r.first_name ?? ''} ${r.last_name ?? ''}`).trim();
      const items = [
        ...risks.map(k => ({ key: `desk-risk:${r.id}:${k}:${r.status}`, title: `À surveiller : ${name} (${r.reference})`, body: `${RISKS[k]}. Ouvre le dossier dans ton guichet numérique.` })),
        // SV-02 : rappel à l'échéance, puis à J+7 et J+14 sans réponse ; à J+21, la tâche va au référent du guichet.
        ...plan.flatMap(p => {
          const attempt = followupAttempt(p, now);
          if (!attempt) return [];
          const key = followupReminderKey(r.id, p.id, attempt);
          if (attempt === 'REFERENT') return [{ key, to: referents(r), title: `Suivi sans réponse depuis 21 jours : ${name} (${r.reference})`, body: `${p.label}. L’agent n’a pas noté ce rendez-vous. À reprendre ou à confier à un autre agent.` }];
          return [{ key, to: [r.agent_user_id], title: `${attempt === 'R0' ? 'Rendez-vous de suivi' : attempt === 'R7' ? 'Rappel (7 jours)' : 'Dernier rappel (14 jours)'} : ${name} (${r.reference})`, body: `${p.label}. ${p.hint}` }];
        }),
      ] as { key: string; title: string; body: string; to?: string[] }[];
      for (const it of items) {
        const to = [...new Set(it.to ?? [r.agent_user_id])].filter(Boolean) as string[];
        const notified = await notifyUsers(db as never, to, { title: it.title, body: it.body, dedupeKey: it.key }).catch(e => { errors++; console.error('desk reminder notify', e instanceof Error ? e.message : ''); return null; });
        if (notified === null) continue;
        // The e-mail has its own log per person: a failed send is retried on the next run, a sent one never repeats.
        const keys = to.map(userId => `${it.key}:${userId}`);
        const { data: logged, error: lErr } = await db.from('email_notification_log').select('dedupe_key').in('dedupe_key', keys).in('status', ['SENT', 'SUPPRESSED']);
        if (lErr) { errors++; continue; }
        const done = new Set(((logged ?? []) as Row[]).map(l => l.dedupe_key));
        let delivered = notified.length > 0;
        for (const userId of to) {
          const key = `${it.key}:${userId}`;
          if (done.has(key)) continue;
          const outcome = await sendActivityEmail(db as never, { userId, businessId: null, country: r.country, kind: 'action_reminder', key, vars: { company: name, title: it.title, body: it.body } });
          if (outcome === 'FAILED') errors++;
          if (outcome === 'SENT') delivered = true;
        }
        if (delivered) sent++;
      }
    }
    if (rows.length < PAGE) break;
  }
  // A reminder that could not be written makes the run report a failure (-1) instead of looking healthy.
  return { deskReminders: errors > 0 ? -1 : sent, deskScanned: scanned, deskErrors: errors };
}
