import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { sha256Hex as sha256 } from './hash';


/** Public preview of a partner-batch invitation: only what the link holder needs to decide; no account data. */
export const getBatchInvite = createServerFn({ method: 'GET' })
  .validator((d: unknown) => z.object({ token: z.string().min(20).max(80).regex(/^[A-Za-z0-9_-]+$/) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: item, error: itemErr } = await supabaseAdmin.from('partner_batch_items').select('first_name, activity, city, status, expires_at, partner_batches(partner_user_id, country, billing)').eq('token_hash', await sha256(data.token)).maybeSingle();
    if (itemErr) throw new Error('Lecture impossible. Réessaie.');
    const batch = (item as { partner_batches?: { partner_user_id: string; country: string; billing: string } } | null)?.partner_batches;
    if (!item || !batch || item.status === 'CANCELLED') return { ok: false as const };
    const { data: partner, error: partnerErr } = await supabaseAdmin.from('partner_applications').select('organization, profession, status').eq('user_id', batch.partner_user_id).maybeSingle();
    if (partnerErr) throw new Error('Lecture impossible. Réessaie.');
    if (partner?.status !== 'APPROVED') return { ok: false as const };
    const expired = item.status === 'INVITED' && Date.parse(item.expires_at) < Date.now(), used = item.status !== 'INVITED';
    // Lien expiré ou déjà utilisé : on le dit, sans plus rien révéler de la personne ni du partenaire.
    if (expired || used) return { ok: true as const, firstName: '', activity: '', city: '', country: '', organization: '', profession: '', partnerBilled: false, expired, used };
    return {
      ok: true as const, firstName: item.first_name, activity: item.activity, city: item.city, country: batch.country,
      organization: partner.organization, profession: partner.profession, partnerBilled: batch.billing === 'PARTNER',
      expired: item.status === 'INVITED' && Date.parse(item.expires_at) < Date.now(), used: item.status !== 'INVITED',
    };
  });
