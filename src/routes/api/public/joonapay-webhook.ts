import { createFileRoute } from '@tanstack/react-router';
import { joonapayConfig, joonapayStatus, verifyJoonapaySignature, type JoonaPayment } from '@/one/joonapay.server';

// JoonaPay webhook: verify signature first, then re-fetch the payment from JoonaPay before any update.
export const Route = createFileRoute('/api/public/joonapay-webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env['JOONAPAY_WEBHOOK_SECRET'];
        const cfg = joonapayConfig();
        if (!secret || !cfg) return new Response('not configured', { status: 503 });
        const raw = await request.text();
        if (raw.length > 100_000 || !(await verifyJoonapaySignature(raw, request.headers.get('x-webhook-signature'), secret))) return new Response('invalid signature', { status: 401 });
        let body: { data?: JoonaPayment & { payment_request?: JoonaPayment } } & JoonaPayment;
        try { body = JSON.parse(raw); } catch { return new Response('bad request', { status: 400 }); }
        const ev = body.data?.payment_request ?? body.data ?? body;
        const uuid = String(ev.uuid ?? '');
        if (!/^[0-9a-f-]{36}$/i.test(uuid)) return new Response('ok'); // not a payment event
        const check = await fetch(`${cfg.base}/payments/${uuid}`, { headers: cfg.headers, signal: AbortSignal.timeout(8000) }).catch(() => null);
        if (!check) return new Response('check failed', { status: 502 });
        const fresh = await check.json().catch(() => null) as { data?: JoonaPayment & { payment_request?: JoonaPayment } } | null;
        const p = fresh?.data?.payment_request ?? fresh?.data;
        if (!check.ok || !p) { console.error('joonapay check', check.status); return new Response('check failed', { status: 502 }); }
        const tx = String(p.merchant_transaction_id ?? '');
        if (!/^SNK\d+$/.test(tx)) return new Response('ok');
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { data: payment, error: readError } = await supabaseAdmin.from('payments').select('amount').eq('transaction_id', tx).maybeSingle();
        if (readError) return new Response('persistence failed', { status: 500 });
        if (!payment) return new Response('ok');
        const status = joonapayStatus(p, payment.amount);
        const { error } = await supabaseAdmin.rpc('finalize_sankofa_payment', { p_transaction: tx, p_status: status, p_amount: Number(p.paid_amount ?? p.amount) || 0, p_currency: p.currency ?? '', p_payload: p as never });
        if (error) { console.error('payment finalization failed', error.code); return new Response('persistence failed', { status: 500 }); }
        return new Response('ok');
      },
    },
  },
});
