import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

// Public, token-scoped: the link holder (the person) previews or refuses a proposal sent by a partner application.
// The 256-bit token is only compared by hash; the preview shows a masked contact and no partner internals.
const tokenSchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });

export const getSubmissionInvite = createServerFn({ method: 'GET' })
  .inputValidator((d: unknown) => tokenSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { previewSubmission } = await import('./apiSubmissions.server');
    try { return await previewSubmission(supabaseAdmin, data.token); } catch { return { ok: false as const }; }
  });

export const refuseSubmissionInvite = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => tokenSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { refuseSubmission } = await import('./apiSubmissions.server');
    try { return await refuseSubmission(supabaseAdmin, data.token); } catch { return { ok: false }; }
  });
