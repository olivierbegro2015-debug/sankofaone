import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { STATUS_LABELS } from './types';

/** Lien de suivi pour un document que le membre peut déjà lire (RLS). */
export const getTrackingLink = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ documentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: doc } = await context.supabase.from('documents').select('id').eq('id', data.documentId).maybeSingle();
    if (!doc) throw new Error('Document introuvable');
    const { trackingToken, trackingBase } = await import('./trackingToken.server');
    return { url: trackingBase() + await trackingToken(doc.id) };
  });

/** Statut public minimal : aucune donnée personnelle, uniquement avec un jeton signé valide. */
export const getTrackingStatus = createServerFn({ method: 'GET' })
  .inputValidator((d: unknown) => z.object({ token: z.string().max(80) }).parse(d))
  .handler(async ({ data }) => {
    const { verifyTrackingToken } = await import('./trackingToken.server');
    const id = await verifyTrackingToken(data.token);
    if (!id) return { ok: false as const };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: doc } = await supabaseAdmin.from('documents').select('name, category, version, created_at, checksum, business_id').eq('id', id).maybeSingle();
    if (!doc) return { ok: false as const };
    const [{ data: biz }, { data: rec }] = await Promise.all([
      supabaseAdmin.from('businesses').select('name').eq('id', doc.business_id).maybeSingle(),
      supabaseAdmin.from('records').select('status, updated_at').eq('business_id', doc.business_id).eq('kind', 'formalizations').order('updated_at', { ascending: false }).limit(1).maybeSingle(),
    ]);
    return {
      ok: true as const,
      document: doc.name, category: doc.category, version: doc.version, createdAt: doc.created_at, checksum: doc.checksum.slice(0, 16),
      business: (biz as { name?: string } | null)?.name ?? '',
      status: rec ? STATUS_LABELS[rec.status] ?? rec.status : null, statusAt: rec?.updated_at ?? null,
    };
  });
