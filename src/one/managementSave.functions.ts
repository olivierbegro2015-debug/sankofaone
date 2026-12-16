import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { sessionOf } from './sessionClaims';
import { MANAGEMENT_TOOLS, managementDataSchema, type ManagementData } from './managementTools';

// The entrepreneur's own saved management tools; writes only after the second step check (same rule as Transition).
const toolSchema = z.enum(MANAGEMENT_TOOLS);

export const loadManagement = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ tool: toolSchema }).parse(d))
  .handler(async ({ data, context }): Promise<{ data: ManagementData | null; updatedAt: string | null }> => {
    const { data: row, error } = await context.supabase.from('management_saves').select('data, updated_at').eq('user_id', context.userId).eq('tool', data.tool).maybeSingle();
    // A failed read must never look like « nothing saved yet »: the next save would overwrite the stored copy.
    if (error) throw new Error('management read failed');
    const parsed = row ? managementDataSchema.safeParse(row.data) : null;
    return { data: parsed?.success ? parsed.data : null, updatedAt: row?.updated_at ?? null };
  });

export const saveManagement = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ tool: toolSchema, data: managementDataSchema }).strict().parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean; message?: string }> => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { secondStepMissing } = await import('./authOtp.server');
    if (await secondStepMissing(supabaseAdmin, context.userId, sessionOf(context.claims))) return { ok: false, message: 'Confirme d’abord ton code de connexion.' };
    const { error } = await supabaseAdmin.from('management_saves').upsert({ user_id: context.userId, tool: data.tool, data: data.data, updated_at: new Date().toISOString() });
    return error ? { ok: false, message: 'Enregistrement impossible. Réessaie.' } : { ok: true };
  });
