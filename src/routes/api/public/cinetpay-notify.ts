import { createFileRoute } from '@tanstack/react-router';

// CinetPay notification: never trust the body; re-check status with CinetPay before updating.
export const Route = createFileRoute('/api/public/cinetpay-notify')({
  server: {
    handlers: {
      GET: async () => new Response('ok'),
      POST: async ({ request }) => {
        const apikey = process.env['CINETPAY_APIKEY'];
        const siteId = process.env['CINETPAY_SITE_ID'];
        if (!apikey || !siteId) return new Response('not configured', { status: 503 });
        const form = await request.formData().catch(() => null);
        const tx = String(form?.get('cpm_trans_id') ?? '').slice(0, 64);
        if (!/^SNK\d+$/.test(tx)) return new Response('bad request', { status: 400 });
        const check = await fetch('https://api-checkout.cinetpay.com/v2/payment/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apikey, site_id: siteId, transaction_id: tx }) });
        const body = await check.json().catch(() => null) as { code?: string; data?: { status?: string; amount?: string; currency?: string } } | null;
        if (!check.ok || !body) { console.error('cinetpay check', check.status, body); return new Response('check failed', { status: 502 }); }
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { data: payment, error: readError } = await supabaseAdmin.from('payments').select('id,amount,status,user_id,discount').eq('transaction_id', tx).maybeSingle();
        if (readError) return new Response('persistence failed', { status: 500 });
        if (!payment) return new Response('unknown', { status: 404 });
        const paid = body.code === '00' && body.data?.status === 'ACCEPTED' && Number(body.data.amount) === payment.amount && body.data.currency === 'XOF';
        const status = paid ? 'PAID' : body.data?.status === 'REFUSED' ? 'FAILED' : 'PENDING';
        const { error } = await supabaseAdmin.rpc('finalize_sankofa_payment', { p_transaction: tx, p_status: status, p_amount: Number(body.data?.amount) || 0, p_currency: body.data?.currency ?? '', p_payload: body as never });
        if (error) { console.error('payment finalization failed', error.code); return new Response('persistence failed', { status: 500 }); }
        return new Response('ok');
      },
    },
  },
});
