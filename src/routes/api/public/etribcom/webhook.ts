import { createFileRoute } from '@tanstack/react-router';

// Inbound e-TribCom API: signed events (accusé, complément, refus, inscription annoncée) from the Abidjan commercial
// court platform. HMAC-SHA256 over "<timestamp>.<raw body>" with ETRIBCOM_WEBHOOK_SECRET; dormant without agreement.
export const Route = createFileRoute('/api/public/etribcom/webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const len = Number(request.headers.get('content-length') ?? '0');
        if (len > 64 * 1024) return Response.json({ error: 'TOO_LARGE' }, { status: 413 });
        const raw = await request.text();
        if (raw.length > 64 * 1024) return Response.json({ error: 'TOO_LARGE' }, { status: 413 });
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { inboundEvent } = await import('@/one/etribcom.server');
        const r = await inboundEvent(supabaseAdmin, raw, request.headers);
        return Response.json(r.body, { status: r.status });
      },
    },
  },
});
