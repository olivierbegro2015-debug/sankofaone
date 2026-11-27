import { createFileRoute } from '@tanstack/react-router';

// CinetPay notifications: CinetPay pings with GET (must answer 200) and posts the form with an x-token HMAC.
// The token is checked first, then the transaction is re-checked at CinetPay before any update (body never trusted).
export const Route = createFileRoute('/api/public/cinetpay-webhook')({
  server: {
    handlers: {
      GET: async () => new Response('OK', { status: 200 }),
      POST: async ({ request }) => {
        // v1 sandbox notifications cannot authorize real payment finalization.
        // A v1 notify_token needs a stored per-payment token, not the v2 x-token HMAC.
        if (process.env['CINETPAY_ENVIRONMENT'] === 'sandbox') return new Response('sandbox settlement disabled', { status: 503 });
        const { cinetpayConfig, verifyCinetpayToken, applyCinetpayPayment } = await import('@/one/cinetpay.server');
        const cfg = cinetpayConfig();
        if (!cfg) return new Response('not configured', { status: 503 });
        if (Number(request.headers.get('content-length') ?? '0') > 20_000) return new Response('too large', { status: 413 });
        const raw = await request.text();
        if (raw.length > 20_000) return new Response('too large', { status: 413 });
        const form: Record<string, string> = {};
        const type = request.headers.get('content-type') ?? '';
        try {
          if (type.includes('application/json')) { for (const [k, v] of Object.entries(JSON.parse(raw) as Record<string, unknown>)) if (typeof v === 'string' || typeof v === 'number') form[k] = String(v); }
          else for (const [k, v] of new URLSearchParams(raw)) form[k] = v;
        } catch { return new Response('bad request', { status: 400 }); }
        if (!(await verifyCinetpayToken(form, request.headers.get('x-token'), cfg.secret))) return new Response('invalid signature', { status: 401 });
        if (form['cpm_site_id'] !== cfg.siteId) return new Response('unknown site', { status: 400 });
        const tx = String(form['cpm_trans_id'] ?? '');
        // Only Sankofa transaction ids are re-checked at CinetPay; anything else is acknowledged and ignored.
        if (!/^SNK(?:\d+|[0-9A-F]{28})$/.test(tx)) return new Response('OK', { status: 200 });
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const r = await applyCinetpayPayment(supabaseAdmin as never, cfg, tx);
        // Check or database failure: 500 so CinetPay retries; the daily reconciliation also re-checks pending payments.
        if (r === 'CHECK_FAILED' || r === 'PERSISTENCE_FAILED') return new Response('retry later', { status: 500 });
        return new Response('OK', { status: 200 });
      },
    },
  },
});
