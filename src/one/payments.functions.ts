import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { PAYABLE } from './payments';
import { referredPrice } from './referrals';

export const startPayment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ product: z.enum(['FORMALISATION', 'TPE', 'PME']) }).parse(d))
  .handler(async ({ data, context }) => {
    const apikey = process.env['CINETPAY_APIKEY'];
    const siteId = process.env['CINETPAY_SITE_ID'];
    if (!apikey || !siteId) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès l’ouverture du compte marchand CinetPay.' };
    const base = process.env['PUBLIC_APP_URL'];
    if (!base || !/^https:\/\/[a-z0-9.-]+$/i.test(base)) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès la configuration de l’adresse publique du site.' };
    const item = PAYABLE[data.product];
    const transactionId = `SNK${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    // Referral: 10 % off the referred client's first payment only.
    const [{ data: ref }, { count: paidCount }, { count: discounted }] = await Promise.all([
      supabaseAdmin.from('referrals').select('id').eq('referred_id', context.userId).eq('status', 'PENDING').maybeSingle(),
      supabaseAdmin.from('payments').select('id', { count: 'exact', head: true }).eq('user_id', context.userId).eq('status', 'PAID'),
      supabaseAdmin.from('payments').select('id', { count: 'exact', head: true }).eq('user_id', context.userId).gt('discount', 0).eq('status', 'PAID'),
    ]);
    const amount = ref && !paidCount && !discounted ? referredPrice(item.amount) : item.amount;
    const { error } = await supabaseAdmin.from('payments').insert({ user_id: context.userId, product: data.product, amount, discount: item.amount - amount, transaction_id: transactionId });
    if (error) { console.error('payment insert', error); return { ok: false as const, message: 'Paiement impossible pour le moment.' }; }
    const res = await fetch('https://api-checkout.cinetpay.com/v2/payment', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apikey, site_id: siteId, transaction_id: transactionId, amount, currency: 'XOF', description: item.label, channels: 'ALL', notify_url: `${base}/api/public/cinetpay-notify`, return_url: `${base}/?paiement=${transactionId}` }),
    });
    const body = await res.json().catch(() => null) as { code?: string; message?: string; data?: { payment_url?: string } } | null;
    if (!res.ok || body?.code !== '201' || !body.data?.payment_url) { console.error('cinetpay init', res.status, body); return { ok: false as const, message: 'Le service de paiement n’a pas répondu. Réessayez.' }; }
    return { ok: true as const, url: body.data.payment_url };
  });
