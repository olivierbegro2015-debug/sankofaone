import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

/** Taux de TVA des honoraires d'un pays (information publique, 0 % sans réglage). */
export const getVatRate = createServerFn({ method: 'GET' })
  .inputValidator((d: unknown) => z.object({ country: z.string().regex(/^[A-Za-z]{2}$/) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: row } = await supabaseAdmin.from('vat_rates').select('rate_bp').eq('country', data.country.toUpperCase()).maybeSingle();
    return { rateBp: Number((row as { rate_bp?: number } | null)?.rate_bp ?? 0) };
  });
