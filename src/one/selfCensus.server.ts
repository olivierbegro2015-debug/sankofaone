// Server-only: stores PNRI self-census rows (admin client, after the caller was checked) and runs the reminders.
import type { SupabaseClient } from '@supabase/supabase-js';
import { SELF_CENSUS_INFO_VERSION, orientSelfCensus, reminderDue, type SelfCensusInput } from './selfCensus';

type Db = SupabaseClient<any>;

export async function saveSelfCensus(db: Db, owner: { userId: string | null; waId: string | null }, v: SelfCensusInput, channel: 'WEB' | 'WHATSAPP') {
  const row = {
    user_id: owner.userId, wa_id: owner.userId ? null : owner.waId, country: 'CI', channel, commune: v.commune,
    answers: { firstName: v.firstName, activity: v.activity, since: v.since, income: v.income, helpers: v.helpers, hasIdCard: v.hasIdCard },
    orientation: orientSelfCensus(v), consent_info: v.consentInfo, consent_reminders: v.consentReminders, consent_share: v.consentShare,
    info_version: SELF_CENSUS_INFO_VERSION, updated_at: new Date().toISOString(),
  };
  const existing = owner.userId
    ? await db.from('informal_self_census').select('id').eq('user_id', owner.userId).maybeSingle()
    : await db.from('informal_self_census').select('id').eq('wa_id', owner.waId!).is('user_id', null).maybeSingle();
  if (existing.error) throw new Error(`self census read: ${existing.error.code}`);
  const res = existing.data
    ? await db.from('informal_self_census').update(row).eq('id', existing.data.id)
    : await db.from('informal_self_census').insert(row);
  if (res.error) throw new Error(`self census save: ${res.error.code}`);
}

/** Daily: in-app reminders for consenting web census owners still at SELF_DECLARED (max 3, deduplicated). */
export async function runSelfCensusReminders(db: Db, now = new Date()) {
  const { data, error } = await db.from('informal_self_census').select('id,user_id,status,created_at,reminders_sent,consent_reminders,orientation')
    .eq('consent_reminders', true).eq('status', 'SELF_DECLARED').not('user_id', 'is', null).lt('reminders_sent', 3).limit(500);
  if (error) throw new Error(`self census reminders: ${error.code}`);
  const { notifyUsers } = await import('./notify.server');
  let sent = 0;
  for (const r of data ?? []) {
    if (!reminderDue({ consentReminders: r.consent_reminders, status: r.status, createdAt: r.created_at, remindersSent: r.reminders_sent }, now)) continue;
    const label = (r.orientation as { labels?: string[] })?.labels?.[0] ?? 'Passer à l’étape suivante';
    await notifyUsers(db, [r.user_id], { title: 'Ton activité recensée : prochaine étape', body: `Chemin proposé : ${label}. Reprends ton parcours PNRI quand tu veux.`, dedupeKey: `selfcensus:${r.id}:${r.reminders_sent}` });
    const u = await db.from('informal_self_census').update({ reminders_sent: r.reminders_sent + 1, last_reminder_at: now.toISOString() }).eq('id', r.id);
    if (u.error) throw new Error(`self census reminder mark: ${u.error.code}`);
    sent++;
  }
  return { sent };
}
