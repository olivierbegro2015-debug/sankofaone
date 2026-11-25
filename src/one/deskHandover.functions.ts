import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { sha256Hex as sha256 } from './hash';


/** Public preview of a desk handover link: only what the entrepreneur needs to recognise the company. */
export const getDeskHandover = createServerFn({ method: 'GET' })
  .validator((d: unknown) => z.object({ token: z.string().min(20).max(80).regex(/^[A-Za-z0-9_-]+$/) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: row, error: rowErr } = await supabaseAdmin.from('desk_dossiers').select('first_name, handover_expires_at, claimed_at, application_id, businesses(name)').eq('handover_token_hash', await sha256(data.token)).maybeSingle();
    if (rowErr) throw new Error('Lecture impossible. Réessaie.');
    if (!row || row.claimed_at) return { ok: false as const };
    // Lien expiré : aucune donnée de la personne ni de l'entreprise.
    if (!row.handover_expires_at || Date.parse(row.handover_expires_at) < Date.now()) return { ok: true as const, firstName: '', businessName: '', organization: '', expired: true };
    const { data: app, error: appErr } = await supabaseAdmin.from('partner_applications').select('organization, status').eq('id', row.application_id).maybeSingle();
    if (appErr) throw new Error('Lecture impossible. Réessaie.');
    const business = (row as { businesses?: { name?: string } | null }).businesses;
    return {
      ok: true as const, firstName: row.first_name, businessName: business?.name ?? '', organization: app?.organization ?? '',
      expired: !row.handover_expires_at || Date.parse(row.handover_expires_at) < Date.now(),
    };
  });
