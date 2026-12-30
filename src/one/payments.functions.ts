import { paymentBaseUrl } from './publicUrl';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { PAYABLE } from './payments';

export const startPayment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ product: z.enum(['FORMALISATION', 'TPE', 'PME', 'TPE_AN', 'PME_AN', 'UPGRADE']), businessId: z.string().uuid(), requestId: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => (await import('./paymentStart.server')).startSankofaPayment(context.supabase as never, context.userId, data));

// Re-checks the caller's own pending payments for this business with the payment provider (missed webhook).
export const refreshMyPayments = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ businessId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => (await import('./paymentRefresh.server')).refreshOwnPendingPayments(context.userId, data.businessId));

// Frais de réservation (rendez-vous expert, commande de prestation) : montant calculé en base, jamais par le navigateur.
export const startBookingPayment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ kind: z.enum(['APPOINTMENT', 'SERVICE']), targetId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { checkoutReadiness, anyProvider, openCheckout, NO_PROVIDER_MESSAGE } = await import('./checkout.server');
    const { supabaseAdmin: adminDb } = await import('@/integrations/supabase/client.server');
    const ready = await checkoutReadiness(adminDb as never, context.supabase as never, context.userId);
    if (!anyProvider(ready)) return { ok: false as const, message: NO_PROVIDER_MESSAGE };
    const base = paymentBaseUrl();
    if (!base) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès la configuration de l’adresse publique du site.' };
    const transactionId = `SNK${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: reserved, error } = await supabaseAdmin.rpc('prepare_booking_payment', { p_user: context.userId, p_kind: data.kind, p_target: data.targetId, p_transaction: transactionId });
    if (error) { console.error('booking payment', error.message); return { ok: false as const, message: /nothing to pay|invalid kind/.test(error.message) ? 'Rien à payer pour cette demande, ou elle n’est plus disponible.' : 'Paiement impossible pour le moment. Rien n’a été payé. Réessaie.' }; }
    const amount = Number((reserved as { amount?: number } | null)?.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0) return { ok: false as const, message: 'Paiement impossible pour le moment.' };
    const label = data.kind === 'APPOINTMENT' ? 'Frais de réservation Sankofa — rendez-vous expert' : 'Frais de réservation Sankofa — prestation partenaire';
    return openCheckout(adminDb as never, ready, { transactionId, amount, label, base, hash: '#support' });
  });

// Lot C1 : honoraires Sankofa d'une demande de modification précise (montant fixé en base, frais du tribunal réglés à part au tribunal).
export const startChangePayment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ changeId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { checkoutReadiness, anyProvider, openCheckout, NO_PROVIDER_MESSAGE } = await import('./checkout.server');
    const { supabaseAdmin: adminDb } = await import('@/integrations/supabase/client.server');
    const ready = await checkoutReadiness(adminDb as never, context.supabase as never, context.userId);
    if (!anyProvider(ready)) return { ok: false as const, message: NO_PROVIDER_MESSAGE };
    const base = paymentBaseUrl();
    if (!base) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès la configuration de l’adresse publique du site.' };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { switchOn } = await import('./switches.server');
    if (!(await switchOn(supabaseAdmin as never, 'corporate_changes'))) return { ok: false as const, message: 'Les modifications d’entreprise en ligne ne sont pas encore ouvertes.' };
    const transactionId = `SNK${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    // Plafond : le prix écrit sur la demande (20 000 ou le devis d'une modification complexe).
    const change = await supabaseAdmin.from('corporate_change_requests').select('sankofa_fee').eq('id', data.changeId).maybeSingle();
    if (change.error || !change.data) return { ok: false as const, message: 'Rien à payer pour cette demande pour le moment.' };
    const fee = Number((change.data as { sankofa_fee: number }).sankofa_fee);
    const { data: reserved, error } = await supabaseAdmin.rpc('prepare_corporate_change_payment', { p_user: context.userId, p_change: data.changeId, p_transaction: transactionId });
    if (error) { console.error('change payment', error.message); return { ok: false as const, message: /not owned/.test(error.message) ? 'Seul le dirigeant, ou le mandataire dont le mandat a été vérifié, peut payer.' : /change not found|change not payable/.test(error.message) ? 'Rien à payer pour cette demande pour le moment.' : 'Paiement impossible pour le moment. Rien n’a été payé. Réessaie.' }; }
    const r = (reserved ?? {}) as { existing?: boolean; transaction?: string; amount?: number; vatRateBp?: number };
    if (r.existing) {
      // Paiement déjà réservé (même resté sans lien) : on reprend la même transaction, jamais une seconde.
      const { reopenCheckout } = await import('./checkout.server');
      return reopenCheckout(adminDb as never, ready, { transactionId: String(r.transaction), label: PAYABLE.MODIFICATION.label, base, hash: '#documents' });
    }
    const amount = Number(r.amount);
    // The reserved amount includes VAT: the ceiling must include it too.
    const { MAX_VAT_BP, withVat } = await import('./vat');
    const vatBp = Number(r.vatRateBp ?? 0);
    if (!Number.isInteger(vatBp) || vatBp < 0 || vatBp > MAX_VAT_BP || !Number.isSafeInteger(amount) || amount <= 0 || amount > withVat(fee, vatBp)) return { ok: false as const, message: 'Paiement impossible pour le moment.' };
    return openCheckout(adminDb as never, ready, { transactionId, amount, label: PAYABLE.MODIFICATION.label, base, hash: '#documents' });
  });

// États financiers, lot 4 : paiement unique d'un dossier (prix fixé en base selon le système, sans remise ni abonnement).
// Le moteur vérifie le dirigeant, les contrôles et les états produits avant de réserver le paiement.
export const startEfPayment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ businessId: z.string().uuid(), caseId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { secondStepMissing } = await import('./authOtp.server');
    const sessionId = (context.claims as { session_id?: string } | undefined)?.session_id;
    if (await secondStepMissing(supabaseAdmin, context.userId, sessionId)) return { ok: false as const, message: 'Confirme d’abord ton code de connexion.' };
    const { checkoutReadiness, anyProvider, openCheckout, reopenCheckout, NO_PROVIDER_MESSAGE } = await import('./checkout.server');
    const ready = await checkoutReadiness(supabaseAdmin as never, context.supabase as never, context.userId);
    if (!anyProvider(ready)) return { ok: false as const, message: NO_PROVIDER_MESSAGE };
    const base = paymentBaseUrl();
    if (!base) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès la configuration de l’adresse publique du site.' };
    const { data: profile, error: profileErr } = await context.supabase.from('profiles').select('name').eq('id', context.userId).maybeSingle();
    if (profileErr) return { ok: false as const, message: 'Vérification impossible pour le moment. Rien n’a été payé. Réessaie.' };
    const actor = { id: context.userId, name: profile?.name || 'Utilisateur', email: String((context.claims as { email?: string })?.email ?? '') };
    const { createEngine, ApiError } = await import('./engine.server');
    const transactionId = `SNK${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    let r: { existing?: boolean; transaction?: string; amount?: number; label?: string };
    try { r = await createEngine(supabaseAdmin, actor).handle('POST', `/v2/businesses/${data.businessId}/financial-statements/${data.caseId}/payment`, { transactionId }) as typeof r; }
    catch (e) { return { ok: false as const, message: e instanceof ApiError ? e.message : 'Paiement impossible pour le moment.' }; }
    if (r.existing) {
      // Un paiement resté sans lien est rouvert sur la MÊME transaction, seulement s'il appartient à ce client.
      const { data: mine, error: mineErr } = await supabaseAdmin.from('payments').select('transaction_id').eq('transaction_id', String(r.transaction)).eq('user_id', context.userId).maybeSingle();
      if (mineErr || !mine) return { ok: false as const, message: (await import('./paymentRequest')).REPLAY_MESSAGE.pending };
      return reopenCheckout(supabaseAdmin as never, ready, { transactionId: String(r.transaction), label: String(r.label ?? 'États financiers'), base, hash: '' });
    }
    const { EF_PRICES } = await import('./financialStatements');
    const amount = Number(r.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0 || !Object.values(EF_PRICES).some(p => p.amount === amount)) return { ok: false as const, message: 'Paiement impossible pour le moment.' };
    return openCheckout(supabaseAdmin as never, ready, { transactionId, amount, label: String(r.label ?? 'États financiers'), base, hash: '' });
  });
