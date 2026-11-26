// Anonymous funnel events go through the server: per-origin (hashed IP) hourly cap enforced by the
// service-only record_public_funnel_event function. Never returns data; failures are silent for the visitor.
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

const schema = z.object({
  correlationId: z.string().uuid(),
  event: z.string().regex(/^[a-z0-9_]{3,40}$/),
  channel: z.enum(['web', 'mobile']),
  isTest: z.boolean(),
  country: z.string().regex(/^[A-Z]{2}$/).optional(),
  intent: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/).optional(),
  ruleset: z.string().max(40).regex(/^[A-Za-z0-9._-]+$/).optional(),
});

export const recordPublicFunnelEvent = createServerFn({ method: 'POST' })
  .validator((d: unknown) => schema.parse(d))
  .handler(async ({ data }) => {
    const { getRequestHeader } = await import('@tanstack/react-start/server');
    const ip = getRequestHeader('cf-connecting-ip') ?? getRequestHeader('x-forwarded-for')?.split(',')[0]?.trim() ?? 'none';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`funnel:${ip}`));
    const subject = `ip:${Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('').slice(0, 32)}`;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.rpc('record_public_funnel_event', {
      _subject: subject, _correlation_id: data.correlationId, _event: data.event, _channel: data.channel, _is_test: data.isTest,
      ...(data.country ? { _country: data.country } : {}), ...(data.intent ? { _intent: data.intent } : {}), ...(data.ruleset ? { _ruleset_version: data.ruleset } : {}),
    });
    if (error) console.error('public funnel event', error.message);
    return { ok: true };
  });
