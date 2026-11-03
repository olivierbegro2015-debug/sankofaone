import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

// Inscription publique à la newsletter : e-mail validé + consentement explicite, aucune donnée renvoyée.
export const subscribeNewsletter = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => z.object({ email: z.string().trim().toLowerCase().email().max(254), consent: z.literal(true) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('newsletter_subscribers').upsert({ email: data.email }, { onConflict: 'email', ignoreDuplicates: true });
    if (error) { console.error('newsletter', error); return { ok: false as const }; }
    return { ok: true as const };
  });
