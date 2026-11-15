import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

const sha256 = async (v: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))), b => b.toString(16).padStart(2, '0')).join('');

/** Public preview of a desk handover link: only what the entrepreneur needs to recognise the company. */
export const getDeskHandover = createServerFn({ method: 'GET' })
  .inputValidator((d: unknown) => z.object({ token: z.string().min(20).max(80).regex(/^[A-Za-z0-9_-]+$/) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: row } = await supabaseAdmin.from('desk_dossiers').select('first_name, handover_expires_at, claimed_at, application_id, businesses(name)').eq('handover_token_hash', await sha256(data.token)).maybeSingle();
    if (!row || row.claimed_at) return { ok: false as const };
    const { data: app } = await supabaseAdmin.from('partner_applications').select('organization, status').eq('id', row.application_id).maybeSingle();
    const business = (row as { businesses?: { name?: string } | null }).businesses;
    return {
      ok: true as const, firstName: row.first_name, businessName: business?.name ?? '', organization: app?.organization ?? '',
      expired: !row.handover_expires_at || Date.parse(row.handover_expires_at) < Date.now(),
    };
  });
