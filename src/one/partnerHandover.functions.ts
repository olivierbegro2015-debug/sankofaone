import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { sha256Hex as sha256 } from './hash';

/** Public preview of a partner hand-over link: only what the client needs to recognise the company and the partner. */
export const getPartnerHandover = createServerFn({ method: 'GET' })
  .validator((d: unknown) => z.object({ token: z.string().min(20).max(80).regex(/^[A-Za-z0-9_-]+$/) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: row, error: rowErr } = await supabaseAdmin.from('partner_handovers').select('business_id, partner_user_id, expires_at, claimed_at').eq('token_hash', await sha256(data.token)).maybeSingle();
    if (rowErr) throw new Error('Lecture impossible pour le moment. Réessaie.');
    if (!row || row.claimed_at) return { ok: false as const };
    if (!row.expires_at || Date.parse(row.expires_at) < Date.now()) return { ok: true as const, businessName: '', country: '', organization: '', profession: '', expired: true };
    const [{ data: app, error: appErr }, { data: business, error: bizErr }] = await Promise.all([
      supabaseAdmin.from('partner_applications').select('organization, profession, status').eq('user_id', row.partner_user_id).maybeSingle(),
      supabaseAdmin.from('businesses').select('name, country').eq('id', row.business_id).maybeSingle(),
    ]);
    if (appErr || bizErr) throw new Error('Lecture impossible pour le moment. Réessaie.');
    if (app?.status !== 'APPROVED' || !business) return { ok: false as const };
    return { ok: true as const, businessName: business.name as string, country: business.country as string, organization: app.organization as string, profession: app.profession as string, expired: Date.parse(row.expires_at) < Date.now() };
  });
