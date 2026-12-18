import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

// Says what kind of document a photo or PDF is (ID card, passport, birth extract, lease, invoice…) and whose it is.
// A proposal only: nothing is stored here, and the person confirms the type before the document is filed.
const schema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'application/pdf']), contentBase64: z.string().min(100).max(7_000_000).regex(/^[A-Za-z0-9+/]*={0,2}$/),
  businessId: z.string().uuid(), purpose: z.enum(['vault', 'dossier']),
});


export const recognizeDocument = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => schema.parse(d))
  .handler(async ({ data, context }) => {
    const { guardAi } = await import('./aiBudget.server');
    // A paper of the creation dossier is counted on the dossier's own readings; the vault uses the receipt readings.
    const refused = await guardAi(context, data.purpose === 'dossier' ? 'utility_bill' : 'receipt_ocr', { businessId: data.businessId });
    if (refused) return { ok: false as const, message: refused };
    const { GatewayError } = await import('@lovable.dev/ai-gateway');
    try {
      const { recognizeDocumentAi } = await import('./documentAi.server');
      return { ok: true as const, result: await recognizeDocumentAi(data.mimeType, data.contentBase64) };
    } catch (e) {
      console.error('document-recognition', e instanceof GatewayError ? `${e.code} ${e.httpStatus ?? ''}` : e);
      return { ok: false as const, message: e instanceof GatewayError && e.httpStatus === 429 ? 'Beaucoup de demandes, réessaie dans un instant.' : 'Le document n’a pas pu être reconnu. Tu peux le classer toi-même.' };
    }
  });
