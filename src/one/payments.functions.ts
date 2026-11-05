import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { PAYABLE } from './payments';

export const startPayment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ product: z.enum(['FORMALISATION', 'TPE', 'PME']) }).parse(d))
  .handler(async ({ data, context }) => {
    const { joonapayConfig } = await import('./joonapay.server');
    const cfg = joonapayConfig();
    if (!cfg) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès la configuration du compte JoonaPay.' };
    const base = process.env['PUBLIC_APP_URL'];
    if (!base || !/^https:\/\/[a-z0-9.-]+$/i.test(base)) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès la configuration de l’adresse publique du site.' };
    const item = PAYABLE[data.product];
    const transactionId = `SNK${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    // Referral: 10 % off the referred client's first payment only.
    const { data: reserved, error } = await supabaseAdmin.rpc('prepare_sankofa_payment', { p_user: context.userId, p_product: data.product, p_transaction: transactionId });
    if (error) { console.error('payment insert', error); return { ok: false as const, message: 'Paiement impossible pour le moment.' }; }
    const amount = Number((reserved as { amount?: number } | null)?.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > item.amount) return { ok: false as const, message: 'Paiement impossible pour le moment.' };
    const due = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const country = process.env['JOONAPAY_COUNTRY_UUID'];
    const res = await fetch(`${cfg.base}/payments`, {
      method: 'POST', headers: cfg.headers,
      body: JSON.stringify({ amount, currency: 'XOF', ...(country ? { country_uuid: country } : {}), due_date: due, description: item.label, merchant_transaction_id: transactionId, webhook_url: `${base}/api/public/joonapay-webhook`, success_url: `${base}/?paiement=${transactionId}`, cancel_url: `${base}/?paiement=annule`, failure_url: `${base}/?paiement=echec` }),
    });
    const body = await res.json().catch(() => null) as { success?: boolean; data?: { payment_link?: string; payment_request?: { payment_link?: string } } } | null;
    const url = body?.data?.payment_link ?? body?.data?.payment_request?.payment_link;
    if (!res.ok || !url || !url.startsWith('https://')) { console.error('joonapay init', res.status); return { ok: false as const, message: 'Le service de paiement n’a pas répondu. Réessaie.' }; }
    return { ok: true as const, url };
  });
