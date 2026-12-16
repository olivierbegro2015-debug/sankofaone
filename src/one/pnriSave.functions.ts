import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { sessionOf } from './sessionClaims';

// PNRI (CI only): the entrepreneur's own Transition inputs, saved server-side after the second step check.
const num = z.number().finite().min(0).max(1e12);
export const transitionSaveSchema = z.object({
  itf: z.record(z.string().max(20), z.number().min(0).max(1)),
  groups: z.record(z.string().max(20), z.record(z.string().max(20), z.union([num, z.string().max(30)]))),
}).strict();
export type TransitionSave = z.infer<typeof transitionSaveSchema>;

export const loadTransition = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ data: TransitionSave | null; updatedAt: string | null }> => {
    const { data, error } = await context.supabase.from('pnri_transition_saves').select('data, updated_at').eq('user_id', context.userId).maybeSingle();
    // A failed read must never look like « nothing saved yet »: the next save would overwrite the stored copy.
    if (error) throw new Error('transition read failed');
    const parsed = data ? transitionSaveSchema.safeParse(data.data) : null;
    return { data: parsed?.success ? parsed.data : null, updatedAt: data?.updated_at ?? null };
  });

export const saveTransition = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => transitionSaveSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean; message?: string }> => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { secondStepMissing } = await import('./authOtp.server');
    if (await secondStepMissing(supabaseAdmin, context.userId, sessionOf(context.claims))) return { ok: false, message: 'Confirme d’abord ton code de connexion.' };
    const { error } = await supabaseAdmin.from('pnri_transition_saves').upsert({ user_id: context.userId, country: 'CI', data, updated_at: new Date().toISOString() });
    return error ? { ok: false, message: 'Enregistrement impossible. Réessaie.' } : { ok: true };
  });
