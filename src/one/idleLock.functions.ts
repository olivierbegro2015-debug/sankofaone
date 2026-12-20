import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { sessionOf } from './sessionClaims';

/**
 * Verrou d'inactivité (C01.02) : retire la preuve du second code de CETTE session. Tant qu'un nouveau code n'est
 * pas validé, sankofaApi et les lectures de la base refusent la session (secondStepMissing / second_step_ok).
 * Sans second code activé, rien ne peut être retiré ici : l'écran déconnecte alors le compte.
 */
export const lockIdleSession = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ supabaseAdmin: db }, { securityEvent }] = await Promise.all([import('@/integrations/supabase/client.server'), import('./authOtp.server')]);
    const session = sessionOf(context.claims);
    const { data: factor, error: factorError } = await db.from('auth_factors').select('id').eq('user_id', context.userId).eq('kind', 'whatsapp').eq('status', 'active').maybeSingle();
    if (factorError) return { ok: false as const, secondCode: false };
    let removed = false;
    if (session) {
      const { error } = await db.from('sms_verified_sessions').delete().eq('session_id', session).eq('user_id', context.userId);
      if (error) { await securityEvent(db, { userId: context.userId, event: 'idle_lock', result: 'failed', error: error.code }); return { ok: false as const, secondCode: Boolean(factor) }; }
      removed = true;
    }
    await securityEvent(db, { userId: context.userId, event: 'idle_lock', result: 'ok', flags: { secondCode: Boolean(factor) } });
    return { ok: true as const, secondCode: Boolean(factor) && removed };
  });
