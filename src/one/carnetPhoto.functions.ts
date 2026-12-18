import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

// Reads the photo joined to a carnet operation: says what kind of document it is (receipt, invoice, ID card, passport…)
// and proposes amount, date and name. Nothing is stored here; the owner checks the form before saving.
const schema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png']), contentBase64: z.string().min(100).max(4_200_000).regex(/^[A-Za-z0-9+/]*={0,2}$/),
  businessId: z.string().uuid(),
});


export const readCarnetPhoto = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => schema.parse(d))
  .handler(async ({ data, context }) => {
    const { guardAi } = await import('./aiBudget.server');
    const refused = await guardAi(context, 'receipt_ocr', { businessId: data.businessId }); if (refused) return { ok: false as const, message: refused };
    const { GatewayError } = await import('@lovable.dev/ai-gateway');
    try {
      const { readCarnetPhotoAi } = await import('./documentAi.server');
      return { ok: true as const, result: await readCarnetPhotoAi(data.mimeType, data.contentBase64, new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)) };
    } catch (e) {
      console.error('carnet-photo-ocr', e instanceof GatewayError ? `${e.code} ${e.httpStatus ?? ''}` : e);
      return { ok: false as const, message: e instanceof GatewayError && e.httpStatus === 429 ? 'Beaucoup de demandes, réessaie dans un instant.' : 'Lecture impossible. Prends une photo nette, bien éclairée, sans reflet. Tu peux quand même joindre la photo.' };
    }
  });
