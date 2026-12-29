// Server-only: account deletion that can be resumed. The request is recorded first; every step is
// idempotent, and the daily job finishes any deletion interrupted by an error.
import type { SupabaseClient } from '@supabase/supabase-js';

type Db = SupabaseClient<any>;
const STEPS: [string, string][] = [
  ['whatsapp_link_codes', 'user_id'], ['whatsapp_contacts', 'user_id'], ['whatsapp_alert_prefs', 'user_id'], ['whatsapp_alert_outbox', 'user_id'], ['email_notification_prefs', 'user_id'], ['recovery_preferences', 'user_id'], ['email_notification_log', 'user_id'], ['notifications', 'user_id'],
  ['sms_codes', 'user_id'], ['sms_verified_sessions', 'user_id'], ['sms_second_factors', 'user_id'],
  ['auth_challenges', 'user_id'], ['auth_factors', 'user_id'], ['passkey_challenges', 'user_id'], ['passkey_credentials', 'user_id'], ['user_consents', 'user_id'], ['wa_identities', 'user_id'], ['consent_events', 'user_id'], ['ai_interactions', 'user_id'],
  ['whatsapp_pins', 'user_id'], ['whatsapp_advisors', 'user_id'], ['login_devices', 'user_id'], ['email_login_challenges', 'user_id'],
  // Calculs enregistrés et recensement personnel ; le carnet et les dossiers restent archivés (obligation comptable).
  ['management_saves', 'user_id'], ['pnri_transition_saves', 'user_id'], ['informal_self_census', 'user_id'], ['youth_card_links', 'user_id'],
  ['memberships', 'user_id'],
];

/** Runs (or resumes) the deletion of one account. Returns null on success, else the failed step. */
export async function runAccountDeletion(db: Db, userId: string, email: string | null): Promise<string | null> {
  const { data: row, error: rowErr } = await db.from('account_deletions').select('attempts, auth_deleted_at').eq('user_id', userId).maybeSingle();
  // Unreadable request: do not reset the attempt counter; the daily job retries.
  if (rowErr) return 'request';
  const { error: reqErr } = await db.from('account_deletions').upsert({ user_id: userId, email: email || null, attempts: Number(row?.attempts ?? 0) + 1, last_error: null }, { onConflict: 'user_id' });
  if (reqErr) return 'request';
  const failed = async (step: string) => { await db.from('account_deletions').update({ last_error: step.slice(0, 200) }).eq('user_id', userId); return step; };
  if (email && !email.endsWith('@whatsapp.sankofa-one.invalid')) {
    const { error } = await db.from('newsletter_subscribers').delete().eq('email', email);
    if (error) return failed('newsletter_subscribers');
  }
  // The pseudonymised security journal is kept but detached from the deleted account.
  { const { error } = await db.from('auth_security_events').update({ user_id: null }).eq('user_id', userId); if (error) return failed('auth_security_events'); }
  // Fiche de recensement envoyée depuis le numéro relié, avant que le lien avec ce numéro ne soit effacé.
  {
    const { data: contact, error } = await db.from('whatsapp_contacts').select('wa_id').eq('user_id', userId).maybeSingle();
    if (error) return failed('whatsapp_contacts');
    if (contact?.wa_id) { const { error: censusErr } = await db.from('informal_self_census').delete().eq('wa_id', contact.wa_id); if (censusErr) return failed('informal_self_census'); }
  }
  // La photo de la Carte Jeunes part avant sa fiche : aucune image ne reste sans propriétaire.
  {
    const { data: card, error } = await db.from('youth_card_links').select('card_image_path').eq('user_id', userId).maybeSingle();
    if (error) return failed('youth_card_links');
    if (card?.card_image_path) { const { error: rmErr } = await db.storage.from('youth-cards').remove([card.card_image_path]); if (rmErr) return failed('youth_card_image'); }
  }
  for (const [table, column] of STEPS) {
    const { error } = await db.from(table as 'notifications').delete().eq(column, userId);
    if (error) return failed(table);
  }
  if (!row?.auth_deleted_at) {
    const { error } = await db.auth.admin.deleteUser(userId);
    if (error && error.status !== 404) return failed('auth_user');
    const { error: markErr } = await db.from('account_deletions').update({ auth_deleted_at: new Date().toISOString() }).eq('user_id', userId);
    if (markErr) return failed('auth_deleted_mark');
  }
  // Completion is only reported once it is recorded; otherwise the daily job retries.
  const { error: doneErr } = await db.from('account_deletions').update({ completed_at: new Date().toISOString(), last_error: null, email: null }).eq('user_id', userId);
  if (doneErr) return failed('completed_mark');
  return null;
}

/** Daily job: finish interrupted deletions (bounded). */
export async function resumeAccountDeletions(db: Db) {
  const { data, error } = await db.from('account_deletions').select('user_id, email').is('completed_at', null).lt('attempts', 20).order('requested_at').limit(50);
  if (error) throw new Error(error.message);
  let done = 0, failed = 0;
  for (const r of data ?? []) { if (await runAccountDeletion(db, r.user_id, r.email)) failed++; else done++; }
  return { resumed: done, stillFailing: failed };
}
