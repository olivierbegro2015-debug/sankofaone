import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { STATUS_LABELS } from './types';

/** Lien de suivi pour un document que le membre peut déjà lire (RLS). */
export const getTrackingLink = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ documentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: doc, error } = await context.supabase.from('documents').select('id').eq('id', data.documentId).maybeSingle();
    // A read failure is not a missing document.
    if (error) throw new Error('Vérification impossible pour le moment. Réessaie.');
    if (!doc) throw new Error('Document introuvable');
    const { trackingToken, trackingBase } = await import('./trackingToken.server');
    return { url: trackingBase() + await trackingToken(doc.id) };
  });

/** Statut public minimal : aucune donnée personnelle, uniquement avec un jeton signé valide. */
export const getTrackingStatus = createServerFn({ method: 'GET' })
  .validator((d: unknown) => z.object({ token: z.string().max(80) }).parse(d))
  .handler(async ({ data }) => {
    const { verifyTrackingToken } = await import('./trackingToken.server');
    const id = await verifyTrackingToken(data.token);
    if (!id) return { ok: false as const };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: doc, error: docErr } = await supabaseAdmin.from('documents').select('name, category, version, created_at, checksum, business_id').eq('id', id).maybeSingle();
    if (docErr) throw new Error('Lecture impossible pour le moment. Réessaie.');
    if (!doc) return { ok: false as const };
    const [{ data: biz, error: bizErr }, { data: rec, error: recErr }] = await Promise.all([
      supabaseAdmin.from('businesses').select('name').eq('id', doc.business_id).maybeSingle(),
      supabaseAdmin.from('records').select('status, updated_at').eq('business_id', doc.business_id).eq('kind', 'formalizations').order('updated_at', { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (bizErr || recErr) throw new Error('Lecture impossible pour le moment. Réessaie.');
    return {
      ok: true as const,
      document: doc.name, category: doc.category, version: doc.version, createdAt: doc.created_at, checksum: doc.checksum.slice(0, 16),
      business: (biz as { name?: string } | null)?.name ?? '',
      status: rec ? STATUS_LABELS[rec.status] ?? rec.status : null, statusAt: rec?.updated_at ?? null,
    };
  });
