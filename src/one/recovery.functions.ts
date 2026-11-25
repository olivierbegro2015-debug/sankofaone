import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { sessionOf } from './sessionClaims';

// F12 Recovery: the signed-in person's choice about « finish your dossier » reminders (in the app, WhatsApp and
// e-mail). Reading uses the person's own session (RLS); changing it requires the second factor, like e-mail choices.

export const getRecoveryPref = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ enabled: boolean }> => {
    const { data, error } = await context.supabase.from('recovery_preferences').select('reminders_enabled').eq('user_id', context.userId).maybeSingle();
    // Unreadable choice: show an error, never « on » by default.
    if (error) throw new Error(`recovery pref ${error.code}`);
    return { enabled: data?.reminders_enabled !== false };
  });

export const setRecoveryPref = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; message: string }> => {
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const { secondStepMissing } = await import('./authOtp.server');
    if (await secondStepMissing(db, context.userId, sessionOf(context.claims))) return { ok: false, message: 'Confirme d’abord ton code de connexion.' };
    const { error } = await db.from('recovery_preferences').upsert({ user_id: context.userId, reminders_enabled: data.enabled, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) return { ok: false, message: 'Enregistrement impossible. Réessaie.' };
    return { ok: true };
  });
