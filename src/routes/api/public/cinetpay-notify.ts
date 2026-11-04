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
        const { data: payment } = await supabaseAdmin.from('payments').select('id,amount,status,user_id,discount').eq('transaction_id', tx).maybeSingle();
        if (!payment) return new Response('unknown', { status: 404 });
        if (payment.status === 'PAID') return new Response('ok');
        const paid = body.code === '00' && body.data?.status === 'ACCEPTED' && Number(body.data.amount) === payment.amount && body.data.currency === 'XOF';
        const status = paid ? 'PAID' : body.data?.status === 'REFUSED' ? 'FAILED' : 'PENDING';
        await supabaseAdmin.from('payments').update({ status, provider_payload: body as never, updated_at: new Date().toISOString() }).eq('id', payment.id);
        if (paid) await supabaseAdmin.from('notifications').insert({ user_id: payment.user_id, title: 'Paiement reçu', body: `Votre paiement de ${payment.amount.toLocaleString('fr-FR')} FCFA est confirmé.` });
        if (paid && payment.discount > 0) {
          const { rewardReferrer } = await import('@/one/referrals.server');
          await rewardReferrer(supabaseAdmin, payment.user_id);
        }
        return new Response('ok');
      },
    },
  },
});
