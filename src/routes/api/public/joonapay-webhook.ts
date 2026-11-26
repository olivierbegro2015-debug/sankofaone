import { createFileRoute } from '@tanstack/react-router';
import { applyJoonapayPayment, joonapayConfig, verifyJoonapaySignature, type JoonaPayment } from '@/one/joonapay.server';

// JoonaPay webhook: verify signature first, then re-fetch the payment from JoonaPay before any update.
export const Route = createFileRoute('/api/public/joonapay-webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env['JOONAPAY_WEBHOOK_SECRET'];
        const cfg = joonapayConfig();
        if (!secret || !cfg) return new Response('not configured', { status: 503 });
        if (Number(request.headers.get('content-length') ?? '0') > 100_000) return new Response('too large', { status: 413 });
        const raw = await request.text();
        if (raw.length > 100_000 || !(await verifyJoonapaySignature(raw, request.headers.get('x-webhook-signature'), secret))) return new Response('invalid signature', { status: 401 });
        let body: { data?: JoonaPayment & { payment_request?: JoonaPayment } } & JoonaPayment;
        try { body = JSON.parse(raw); } catch { return new Response('bad request', { status: 400 }); }
        const ev = body.data?.payment_request ?? body.data ?? body;
        const uuid = String(ev.uuid ?? '');
        if (!/^[0-9a-f-]{36}$/i.test(uuid)) return new Response('ok'); // not a payment event
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const result = await applyJoonapayPayment(supabaseAdmin as never, cfg, uuid);
        if (result === 'CHECK_FAILED') return new Response('check failed', { status: 502 });
        if (result === 'PERSISTENCE_FAILED') return new Response('persistence failed', { status: 500 });
        return new Response('ok');
      },
    },
  },
});
