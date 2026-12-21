// Server-only: stores PNRI self-census rows (admin client, after the caller was checked) and runs the reminders.
import type { SupabaseClient } from '@supabase/supabase-js';
import { SELF_CENSUS_INFO_VERSION, normalizeSelfCensus, selfCensusError, orientSelfCensus, reminderDue, callbackTask, callbackContact, CALLBACK_PHONE_ERROR, type SelfCensusInput } from './selfCensus';

type Db = SupabaseClient<any>;

/** Desk role of the caller in an approved Ivorian agency: OWNER for the agency account itself, else the agent's role, else null. */
export async function censusDeskRole(db: Db, userId: string): Promise<string | null> {
  const own = await db.from('partner_applications').select('id').eq('user_id', userId).eq('status', 'APPROVED').eq('country', 'CI').in('profession', ['gude_pme', 'cepici', 'agence_pme']).maybeSingle();
  if (own.error) throw new Error('Vérification du guichet impossible.');
  if (own.data) return 'OWNER';
  const agent = await db.from('desk_agents').select('application_id,role').eq('user_id', userId).eq('active', true).maybeSingle();
  if (agent.error) throw new Error('Vérification du guichet impossible.');
  if (!agent.data) return null;
  const parent = await db.from('partner_applications').select('id').eq('id', agent.data.application_id).eq('status', 'APPROVED').eq('country', 'CI').in('profession', ['gude_pme', 'cepici', 'agence_pme']).maybeSingle();
  if (parent.error) throw new Error('Vérification du guichet impossible.');
  return parent.data ? String(agent.data.role ?? 'INTAKE_AGENT') : null;
}
/** An active agent must still belong to an approved Ivorian agency. */
export async function censusDeskInCI(db: Db, userId: string): Promise<boolean> {
  return (await censusDeskRole(db, userId)) !== null;
}

export async function saveSelfCensus(db: Db, owner: { userId: string | null; waId: string | null }, v: SelfCensusInput, channel: 'WEB' | 'WHATSAPP') {
  v = normalizeSelfCensus(v);
  const invalid = selfCensusError(v);
  if (invalid) throw new Error(invalid);
  if (!owner.userId && !owner.waId) throw new Error('Census owner required');
  const contact = callbackContact(v, channel === 'WHATSAPP' ? owner.waId : null);
  if (v.consentCallback && !contact) throw new Error(CALLBACK_PHONE_ERROR);
  const row = {
    user_id: owner.userId, wa_id: owner.userId ? null : owner.waId, country: 'CI', channel, commune: v.commune,
    answers: { firstName: v.firstName, activity: v.activity, since: v.since, income: v.income, helpers: v.helpers, hasIdCard: v.hasIdCard, ...(contact ? { consentCallback: true, callbackPhone: contact, callbackConsentAt: new Date().toISOString() } : {}) },
    orientation: orientSelfCensus(v), consent_info: v.consentInfo, consent_reminders: v.consentReminders, consent_share: v.consentShare,
    consent_demographics: v.consentDemographics,
    demographics_consented_at: v.consentDemographics ? new Date().toISOString() : null,
    sex: v.consentDemographics && v.sex ? v.sex : null,
    age_band: v.consentDemographics && v.ageBand ? v.ageBand : null,
    info_version: SELF_CENSUS_INFO_VERSION, updated_at: new Date().toISOString(),
  };
  const existing = owner.userId
    ? await db.from('informal_self_census').select('id').eq('user_id', owner.userId).maybeSingle()
    : await db.from('informal_self_census').select('id').eq('wa_id', owner.waId ?? '').is('user_id', null).maybeSingle();
  if (existing.error) throw new Error(`self census read: ${existing.error.code}`);
  let res = existing.data
    ? await db.from('informal_self_census').update(row).eq('id', existing.data.id)
    : await db.from('informal_self_census').insert(row);
  // Web and WhatsApp sent at the same moment: the unique index keeps one row, the later answer updates it.
  if (res.error?.code === '23505') {
    res = owner.userId
      ? await db.from('informal_self_census').update(row).eq('user_id', owner.userId)
      : await db.from('informal_self_census').update(row).eq('wa_id', owner.waId ?? '').is('user_id', null);
  }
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

/** The desk notes that the person was called back: the task leaves the list; new « Je ne sais pas » answers open it again. */
export async function markCensusCallback(db: Db, id: string, actorId: string, now = new Date()): Promise<'OK' | 'NOT_FOUND' | 'NO_TASK' | 'CHANGED'> {
  const { data, error } = await db.from('informal_self_census').select('id,answers,orientation,consent_share,status,updated_at').eq('id', id).eq('country', 'CI').maybeSingle();
  if (error) throw new Error(`self census callback read: ${error.code}`);
  if (!data) return 'NOT_FOUND';
  const orientation = (data.orientation ?? {}) as Record<string, unknown>;
  if (!callbackTask({ answers: (data.answers ?? {}) as Record<string, unknown>, orientation, consentShare: data.consent_share, status: data.status })) return 'NO_TASK';
  // Same updated_at required: answers sent again in the meantime are never marked as called back.
  const res = await db.from('informal_self_census').update({ orientation: { ...orientation, callbackDoneAt: now.toISOString(), callbackBy: actorId } }).eq('id', id).eq('updated_at', data.updated_at).select('id');
  if (res.error) throw new Error(`self census callback save: ${res.error.code}`);
  return (res.data ?? []).length ? 'OK' : 'CHANGED';
}
