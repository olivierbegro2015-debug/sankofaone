import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

// In-app account deletion. Personal account data is erased; business dossiers, immutable documents,
// audit evidence and payment records are kept for legal retention and are no longer reachable by the user.

const sessionOf = (claims: unknown) => { const s = (claims as { session_id?: unknown } | undefined)?.session_id; return typeof s === 'string' ? s : undefined; };
export const DELETE_CONFIRMATION = 'SUPPRIMER';

export const deleteMyAccount = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ confirm: z.literal(DELETE_CONFIRMATION) }).parse(d))
  .handler(async ({ context }): Promise<{ ok: true } | { ok: false; message: string }> => {
    const userId = context.userId;
    const { data: isAdmin, error: roleError } = await context.supabase.rpc('has_role', { _user_id: userId, _role: 'admin' });
    if (roleError) return { ok: false, message: 'Vérification impossible pour le moment.' };
    if (isAdmin) return { ok: false, message: 'Un compte administrateur ne peut pas être supprimé depuis l’application. Retire d’abord ses droits.' };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { secondStepMissing } = await import('./authOtp.server');
    if (await secondStepMissing(supabaseAdmin, userId, sessionOf(context.claims))) return { ok: false, message: 'Confirme d’abord ton code de connexion.' };
    const steps: [string, string][] = [
      ['whatsapp_link_codes', 'user_id'], ['whatsapp_contacts', 'user_id'], ['notifications', 'user_id'],
      ['sms_codes', 'user_id'], ['sms_verified_sessions', 'user_id'], ['sms_second_factors', 'user_id'],
      ['auth_challenges', 'user_id'], ['auth_factors', 'user_id'], ['user_consents', 'user_id'], ['wa_identities', 'user_id'], ['consent_events', 'user_id'], ['memberships', 'user_id'],
    ];
    const email = String((context.claims as { email?: unknown } | undefined)?.email ?? '').toLowerCase();
    if (email && !email.endsWith('@whatsapp.sankofa-one.invalid')) await supabaseAdmin.from('newsletter_subscribers').delete().eq('email', email);
    // The pseudonymised security journal is kept but detached from the deleted account.
    await supabaseAdmin.from('auth_security_events').update({ user_id: null }).eq('user_id', userId);
    for (const [table, column] of steps) {
      const { error } = await supabaseAdmin.from(table as 'notifications').delete().eq(column, userId);
      if (error) { console.error(`account deletion failed on ${table}: ${error.code}`); return { ok: false, message: 'La suppression n’a pas pu aboutir. Réessaie ou écris à Legalis Africa.' }; }
    }
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) { console.error(`account deletion failed on auth user: ${error.status ?? ''}`); return { ok: false, message: 'La suppression n’a pas pu aboutir. Réessaie ou écris à Legalis Africa.' }; }
    return { ok: true };
  });
