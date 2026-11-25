import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { PAYABLE } from './payments';

export const startPayment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ product: z.enum(['FORMALISATION', 'TPE', 'PME', 'UPGRADE']), businessId: z.string().uuid(), requestId: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { checkoutReadiness, anyProvider, openCheckout, NO_PROVIDER_MESSAGE } = await import('./checkout.server');
    const { supabaseAdmin: adminDb } = await import('@/integrations/supabase/client.server');
    const ready = await checkoutReadiness(adminDb as never, context.supabase as never, context.userId);
    if (!anyProvider(ready)) return { ok: false as const, message: NO_PROVIDER_MESSAGE };
    const base = process.env['PUBLIC_APP_URL'];
    if (!base || !/^https:\/\/[a-z0-9.-]+$/i.test(base)) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès la configuration de l’adresse publique du site.' };
    // Lot E : le supplément TPE → PME n'a pas de prix fixe ; son plafond est la différence entre PME et TPE.
    const item = data.product === 'UPGRADE' ? { label: 'Sankofa One — passage TPE → PME (supplément au prorata)', amount: PAYABLE.PME.amount - PAYABLE.TPE.amount } : PAYABLE[data.product];
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    // Ownership first: nothing about another business (legal form, coverage) is revealed to a non-owner.
    const { data: owned, error: ownErr } = await supabaseAdmin.from('memberships').select('business_id').eq('user_id', context.userId).eq('business_id', data.businessId).eq('role', 'OWNER').maybeSingle();
    if (ownErr) return { ok: false as const, message: 'Vérification impossible pour le moment. Rien n’a été payé. Réessaie.' };
    if (!owned) return { ok: false as const, message: 'Seul le dirigeant de cette entreprise peut souscrire pour elle.' };
    // Fin de la fermeture : une entreprise radiée ne paie plus rien ; en fermeture, plus de frais de création.
    const stage = (await (await import('./lifeStage.server')).lifeStages(supabaseAdmin as never, [data.businessId]).catch(() => null))?.get(data.businessId);
    if (!stage) return { ok: false as const, message: 'L’état de ton entreprise n’a pas pu être vérifié. Rien n’a été payé. Réessaie.' };
    const { paymentAllowedAt } = await import('./corporateChange');
    const blocked = paymentAllowedAt(stage, data.product);
    if (blocked) return { ok: false as const, message: blocked };
    // V5.1 B2B2C: a partner-billed batch already covers the formalisation fee — never charge it twice.
    // V6.2 : only for the business created from that invitation (LINKED to this business), never for another one.
    if (data.product === 'FORMALISATION') {
      // V5.4 (REC-021) : la déclaration d'entreprenant n'est jamais facturée comme une formalisation.
      const { data: biz, error: bizErr } = await supabaseAdmin.from('businesses').select('legal_form').eq('id', data.businessId).maybeSingle();
      if (bizErr) return { ok: false as const, message: 'Vérification impossible pour le moment. Rien n’a été payé. Réessaie.' };
      const { ENTREPRENANT_FORM } = await import('./entrepreneurStatus');
      if (biz?.legal_form === ENTREPRENANT_FORM) return { ok: false as const, message: 'La préparation de ta déclaration d’entreprenant n’est pas facturée : tu n’as rien à payer.' };
      // V6.3 C-01 : this business only, and only while the partner's agreement is countersigned.
      const { partnerCoversFormalization } = await import('./partnerCoverage.server');
      if (await partnerCoversFormalization(supabaseAdmin as never, context.userId, data.businessId)) return { ok: false as const, message: 'Tes honoraires de formalisation sont pris en charge par ton partenaire : tu n’as rien à payer.' };
    }
    let upgradeAmount = 0;
    if (data.product === 'UPGRADE') {
      // Montant calculé ici, au vu des jours TPE restants lus en base ; jamais envoyé par le navigateur.
      const sub = await (await import('./subscription.server')).loadSubscription(supabaseAdmin as never, data.businessId).catch(() => null);
      if (!sub) return { ok: false as const, message: 'Ton abonnement n’a pas pu être vérifié. Rien n’a été payé. Réessaie.' };
      if (!sub.status.upgrade) return { ok: false as const, message: 'Le passage à PME au prorata est possible seulement pendant un abonnement TPE en cours.' };
      upgradeAmount = sub.status.upgrade.amount;
    }
    // V6.3 F06 : one payment per checkout request. The same request ID gives the same transaction ID,
    // so a double click or a retry after a lost answer reuses the payment already prepared.
    const { REPLAY_MESSAGE, replayDecision, requestTransactionId } = await import('./paymentRequest');
    const transactionId = data.requestId ? await requestTransactionId(context.userId, data.product, data.businessId, data.requestId) : `SNK${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    const replay = async () => {
      const { data: row, error: rowErr } = await supabaseAdmin.from('payments').select('status, provider_payload').eq('transaction_id', transactionId).eq('user_id', context.userId).maybeSingle();
      if (rowErr) return { kind: 'pending' as const };
      return replayDecision(row as never);
    };
    if (data.requestId) {
      const r = await replay();
      if (r.kind === 'link') return { ok: true as const, url: r.url };
      if (r.kind !== 'new') return { ok: false as const, message: REPLAY_MESSAGE[r.kind] };
    }
    // Referral: 10 % off the referred client's first payment only.
    // V5.4 : chaque paiement est rattaché à l'entreprise dont l'utilisateur est dirigeant (vérifié en base).
    const { data: reserved, error } = data.product === 'UPGRADE'
      ? await supabaseAdmin.rpc('prepare_subscription_upgrade', { p_user: context.userId, p_business: data.businessId, p_transaction: transactionId, p_amount: upgradeAmount })
      : await supabaseAdmin.rpc('prepare_sankofa_payment', { p_user: context.userId, p_product: data.product, p_transaction: transactionId, p_business: data.businessId });
    if (error && data.requestId && /duplicate key|unique/i.test(error.message)) {
      // Two tabs sent the same request at once: the first one prepares the payment.
      const r = await replay();
      return r.kind === 'link' ? { ok: true as const, url: r.url } : { ok: false as const, message: REPLAY_MESSAGE[r.kind === 'new' ? 'pending' : r.kind] };
    }
    if (error) { console.error('payment insert', error.message); return { ok: false as const, message: /business not owned/.test(error.message) ? 'Seul le dirigeant de cette entreprise peut souscrire pour elle.' : 'Paiement impossible pour le moment.' }; }
    const amount = Number((reserved as { amount?: number } | null)?.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > item.amount) return { ok: false as const, message: 'Paiement impossible pour le moment.' };
    return openCheckout(adminDb as never, ready, { transactionId, amount, label: item.label, base, hash: '' });
  });

// Frais de réservation (rendez-vous expert, commande de prestation) : montant calculé en base, jamais par le navigateur.
export const startBookingPayment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ kind: z.enum(['APPOINTMENT', 'SERVICE']), targetId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { checkoutReadiness, anyProvider, openCheckout, NO_PROVIDER_MESSAGE } = await import('./checkout.server');
    const { supabaseAdmin: adminDb } = await import('@/integrations/supabase/client.server');
    const ready = await checkoutReadiness(adminDb as never, context.supabase as never, context.userId);
    if (!anyProvider(ready)) return { ok: false as const, message: NO_PROVIDER_MESSAGE };
    const base = process.env['PUBLIC_APP_URL'];
    if (!base || !/^https:\/\/[a-z0-9.-]+$/i.test(base)) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès la configuration de l’adresse publique du site.' };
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
    const base = process.env['PUBLIC_APP_URL'];
    if (!base || !/^https:\/\/[a-z0-9.-]+$/i.test(base)) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès la configuration de l’adresse publique du site.' };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { switchOn } = await import('./switches.server');
    if (!(await switchOn(supabaseAdmin as never, 'corporate_changes'))) return { ok: false as const, message: 'Les modifications d’entreprise en ligne ne sont pas encore ouvertes.' };
    const transactionId = `SNK${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    const { data: reserved, error } = await supabaseAdmin.rpc('prepare_corporate_change_payment', { p_user: context.userId, p_change: data.changeId, p_transaction: transactionId });
    if (error) { console.error('change payment', error.message); return { ok: false as const, message: /not owned/.test(error.message) ? 'Seul le dirigeant, ou le mandataire dont le mandat a été vérifié, peut payer.' : /change not found|change not payable/.test(error.message) ? 'Rien à payer pour cette demande pour le moment.' : 'Paiement impossible pour le moment. Rien n’a été payé. Réessaie.' }; }
    const r = (reserved ?? {}) as { existing?: boolean; transaction?: string; amount?: number };
    const { REPLAY_MESSAGE, replayDecision } = await import('./paymentRequest');
    if (r.existing) {
      const { data: row, error: rowErr } = await supabaseAdmin.from('payments').select('status, provider_payload').eq('transaction_id', String(r.transaction)).eq('user_id', context.userId).maybeSingle();
      // Panne de lecture : on ne prépare pas un second paiement, le client réessaie.
      const d = rowErr ? { kind: 'pending' as const } : replayDecision(row as never);
      return d.kind === 'link' ? { ok: true as const, url: d.url } : { ok: false as const, message: REPLAY_MESSAGE[d.kind === 'new' ? 'pending' : d.kind] };
    }
    const amount = Number(r.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > PAYABLE.MODIFICATION.amount) return { ok: false as const, message: 'Paiement impossible pour le moment.' };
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
    const { checkoutReadiness, anyProvider, openCheckout, NO_PROVIDER_MESSAGE } = await import('./checkout.server');
    const ready = await checkoutReadiness(supabaseAdmin as never, context.supabase as never, context.userId);
    if (!anyProvider(ready)) return { ok: false as const, message: NO_PROVIDER_MESSAGE };
    const base = process.env['PUBLIC_APP_URL'];
    if (!base || !/^https:\/\/[a-z0-9.-]+$/i.test(base)) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès la configuration de l’adresse publique du site.' };
    const { data: profile, error: profileErr } = await context.supabase.from('profiles').select('name').eq('id', context.userId).maybeSingle();
    if (profileErr) return { ok: false as const, message: 'Vérification impossible pour le moment. Rien n’a été payé. Réessaie.' };
    const actor = { id: context.userId, name: profile?.name || 'Utilisateur', email: String((context.claims as { email?: string })?.email ?? '') };
    const { createEngine, ApiError } = await import('./engine.server');
    const transactionId = `SNK${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    let r: { existing?: boolean; transaction?: string; amount?: number; label?: string };
    try { r = await createEngine(supabaseAdmin, actor).handle('POST', `/v2/businesses/${data.businessId}/financial-statements/${data.caseId}/payment`, { transactionId }) as typeof r; }
    catch (e) { return { ok: false as const, message: e instanceof ApiError ? e.message : 'Paiement impossible pour le moment.' }; }
    if (r.existing) {
      const { REPLAY_MESSAGE, replayDecision } = await import('./paymentRequest');
      const { data: row, error: rowErr } = await supabaseAdmin.from('payments').select('status, provider_payload').eq('transaction_id', String(r.transaction)).eq('user_id', context.userId).maybeSingle();
      // Panne de lecture : on ne prépare pas un second paiement, le client réessaie.
      const d = rowErr ? { kind: 'pending' as const } : replayDecision(row as never);
      return d.kind === 'link' ? { ok: true as const, url: d.url } : { ok: false as const, message: REPLAY_MESSAGE[d.kind === 'new' ? 'pending' : d.kind] };
    }
    const { EF_PRICES } = await import('./financialStatements');
    const amount = Number(r.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0 || !Object.values(EF_PRICES).some(p => p.amount === amount)) return { ok: false as const, message: 'Paiement impossible pour le moment.' };
    return openCheckout(supabaseAdmin as never, ready, { transactionId, amount, label: String(r.label ?? 'États financiers'), base, hash: '' });
  });
