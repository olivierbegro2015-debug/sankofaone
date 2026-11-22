import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

// Inscription publique à la newsletter : e-mail validé + consentement explicite, aucune donnée renvoyée.
export const subscribeNewsletter = createServerFn({ method: 'POST' })
  .validator((d: unknown) => z.object({ email: z.string().trim().toLowerCase().email().max(254), consent: z.literal(true), hp: z.string().max(500).optional(), elapsedMs: z.number().int().nonnegative().max(604_800_000) }).parse(d))
  .handler(async ({ data }) => {
    // Anti-spam: a robot gets the same answer as a person, but nothing is stored.
    const { looksAutomated } = await import('./antiSpam');
    if (looksAutomated({ honeypot: data.hp, elapsedMs: data.elapsedMs })) return { ok: true as const };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('newsletter_subscribers').upsert({ email: data.email }, { onConflict: 'email', ignoreDuplicates: true });
    if (error) { console.error('newsletter', error); return { ok: false as const }; }
    return { ok: true as const };
  });
