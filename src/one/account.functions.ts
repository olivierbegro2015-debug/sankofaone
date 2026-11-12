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
    const email = String((context.claims as { email?: unknown } | undefined)?.email ?? '').toLowerCase();
    const { runAccountDeletion } = await import('./accountDeletion.server');
    const failedStep = await runAccountDeletion(supabaseAdmin, userId, email || null);
    if (failedStep) { console.error(`account deletion failed on ${failedStep}`); return { ok: false, message: 'La suppression a commencé mais n’est pas terminée ; elle sera achevée automatiquement. Tu peux aussi réessayer ou écrire à Legalis Africa.' }; }
    return { ok: true };
  });
