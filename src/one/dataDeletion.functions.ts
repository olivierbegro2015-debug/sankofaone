// Public data-deletion request (Meta / loi ivoirienne n° 2013-450). Stores a traceable request only;
// nothing is deleted until the team has verified the requester's identity through the given channel.
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255).optional().or(z.literal('')),
  whatsapp: z.string().trim().regex(/^\+?[0-9 ]{8,20}$/).optional().or(z.literal('')),
  channels: z.array(z.enum(['account', 'whatsapp', 'djeli', 'newsletter'])).min(1).max(4),
  details: z.string().trim().max(1000).optional(),
  lang: z.enum(['fr', 'en']),
  hp: z.string().max(200).optional(),
  elapsedMs: z.number().optional(),
}).refine(d => !!d.email || !!d.whatsapp, { message: 'contact' });

function ref() {
  const b = crypto.getRandomValues(new Uint8Array(5));
  return 'DEL-' + Array.from(b, x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export const requestDataDeletion = createServerFn({ method: 'POST' })
  .inputValidator((i: unknown) => schema.parse(i))
  .handler(async ({ data }) => {
    const { looksAutomated } = await import('./antiSpam');
    const reference = ref();
    if (looksAutomated({ honeypot: data.hp, elapsedMs: data.elapsedMs })) return { ok: true as const, reference };
    const { getRequest } = await import('@tanstack/react-start/server');
    const ip = getRequest()?.headers.get('cf-connecting-ip') ?? '';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sk-del:' + ip));
    const ipHash = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('').slice(0, 32);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await supabaseAdmin.from('data_deletion_requests').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', since);
    if ((count ?? 0) >= 5) return { ok: false as const, reason: 'rate' as const };
    const { error } = await supabaseAdmin.from('data_deletion_requests').insert({
      reference, full_name: data.fullName, email: data.email || null, whatsapp: data.whatsapp ? data.whatsapp.replace(/\s/g, '') : null,
      channels: data.channels, details: data.details || null, lang: data.lang, ip_hash: ipHash,
    });
    if (error) { console.error('data-deletion', error.message); return { ok: false as const, reason: 'error' as const }; }
    return { ok: true as const, reference };
  });
