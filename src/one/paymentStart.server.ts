import { paymentBaseUrl } from './publicUrl';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PAYABLE, formalizationFee } from './payments';

export type StartPaymentInput = { product: 'FORMALISATION' | 'TPE' | 'PME' | 'TPE_AN' | 'PME_AN' | 'UPGRADE'; businessId: string; requestId?: string | undefined };
/** Longest time an attempt takes to open its checkout and store its reference (Wave answers within 10 s). */
const OPENING_MS = 60_000;

/**
 * Called once this attempt's row is committed. Two simultaneous attempts cannot both see no other one, so at
 * most one goes on to open a checkout; the database reservation itself is the claim (no extra table).
 */
export async function soleOpening(db: { from: (t: string) => any }, businessId: string, products: string[], transactionId: string, nowMs = Date.now()): Promise<boolean> {
  const { data, error } = await db.from('payments').select('transaction_id').eq('business_id', businessId).eq('status', 'PENDING')
    .in('product', products).neq('transaction_id', transactionId).gte('created_at', new Date(nowMs - OPENING_MS).toISOString()).limit(1);
  return !error && !(data as unknown[] | null)?.length;
}

/** Shared by the web checkout and WhatsApp: ownership, amount and idempotency are decided here, never by the caller. */
export async function startSankofaPayment(user: SupabaseClient<any>, userId: string, data: StartPaymentInput) {
    const { checkoutReadiness, anyProvider, openCheckout, NO_PROVIDER_MESSAGE } = await import('./checkout.server');
    const { supabaseAdmin: adminDb } = await import('@/integrations/supabase/client.server');
    const ready = await checkoutReadiness(adminDb as never, user as never, userId);
    if (!anyProvider(ready)) return { ok: false as const, message: NO_PROVIDER_MESSAGE };
    const base = paymentBaseUrl();
    if (!base) return { ok: false as const, message: 'Le paiement Mobile Money sera activé dès la configuration de l’adresse publique du site.' };
    // Lot E : le supplément TPE → PME n'a pas de prix fixe ; son plafond est la différence entre PME et TPE.
    const item = data.product === 'UPGRADE' ? { label: 'SANKOFA ONE — passage TPE → PME (supplément au prorata)', amount: PAYABLE.PME.amount - PAYABLE.TPE.amount } : PAYABLE[data.product];
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    // Ownership first: nothing about another business (legal form, coverage) is revealed to a non-owner.
    const { data: owned, error: ownErr } = await supabaseAdmin.from('memberships').select('business_id').eq('user_id', userId).eq('business_id', data.businessId).eq('role', 'OWNER').maybeSingle();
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
      if (await partnerCoversFormalization(supabaseAdmin as never, userId, data.businessId)) return { ok: false as const, message: 'Tes honoraires de formalisation sont pris en charge par ton partenaire : tu n’as rien à payer.' };
    }
    // Cahier du 30 déc. : association, OSC, SCI et formes sans prix se paient seulement depuis un devis accepté.
    if (data.product === 'FORMALISATION') {
      const { data: q, error: formErr } = await supabaseAdmin.from('businesses').select('legal_form').eq('id', data.businessId).maybeSingle();
      if (formErr) return { ok: false as const, message: 'Vérification impossible pour le moment. Rien n’a été payé. Réessaie.' };
      const { quoteRequiredForm } = await import('./quotes');
      if (quoteRequiredForm((q as { legal_form?: string } | null)?.legal_form)) return { ok: false as const, message: 'Ce type d’organisation se paie sur devis : demande ton devis dans « Mon abonnement ».' };
    }
    let cap: number = item.amount;
    if (data.product === 'FORMALISATION') {
      const { data: f } = await supabaseAdmin.from('businesses').select('legal_form').eq('id', data.businessId).maybeSingle();
      cap = formalizationFee((f as { legal_form?: string } | null)?.legal_form);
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
    const transactionId = data.requestId ? await requestTransactionId(userId, data.product, data.businessId, data.requestId) : `SNK${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    const replay = async () => {
      const { data: row, error: rowErr } = await supabaseAdmin.from('payments').select('status, provider_payload').eq('transaction_id', transactionId).eq('user_id', userId).maybeSingle();
      if (rowErr) return { kind: 'pending' as const };
      return replayDecision(row as never);
    };
    if (data.requestId) {
      const r = await replay();
      if (r.kind === 'link') return { ok: true as const, url: r.url };
      if (r.kind !== 'new') return { ok: false as const, message: REPLAY_MESSAGE[r.kind] };
    }
    // Cahier Performance et cybersécurité, FIN-01 : jamais deux sessions Wave ouvertes pour la même dette.
    const { waveConfig, closeOpenWaveSessions } = await import('./wave.server');
    const waveCfg = waveConfig();
    const debt = data.product === 'FORMALISATION' ? ['FORMALISATION'] : ['TPE', 'PME', 'TPE_AN', 'PME_AN', 'UPGRADE'];
    if (waveCfg) {
      const prior = await closeOpenWaveSessions(supabaseAdmin as never, waveCfg, data.businessId, debt);
      if (prior === 'PAID') return { ok: false as const, message: 'Ton paiement précédent vient d’être confirmé. Actualise la page avant de payer autre chose.' };
      if (prior === 'UNKNOWN') return { ok: false as const, message: 'Ton paiement précédent est encore en cours de vérification chez Wave. Aucun nouveau paiement n’a été ouvert. Réessaie dans quelques minutes.' };
    }
    // Referral: 10 % off the referred client's first payment only.
    // V5.4 : chaque paiement est rattaché à l'entreprise dont l'utilisateur est dirigeant (vérifié en base).
    const { data: reserved, error } = data.product === 'UPGRADE'
      ? await supabaseAdmin.rpc('prepare_subscription_upgrade', { p_user: userId, p_business: data.businessId, p_transaction: transactionId, p_amount: upgradeAmount })
      : await supabaseAdmin.rpc('prepare_sankofa_payment', { p_user: userId, p_product: data.product, p_transaction: transactionId, p_business: data.businessId });
    if (error && data.requestId && /duplicate key|unique/i.test(error.message)) {
      // Two tabs sent the same request at once: the first one prepares the payment.
      const r = await replay();
      return r.kind === 'link' ? { ok: true as const, url: r.url } : { ok: false as const, message: REPLAY_MESSAGE[r.kind === 'new' ? 'pending' : r.kind] };
    }
    if (error) { console.error('payment insert', error.message); return { ok: false as const, message: /business not owned/.test(error.message) ? 'Seul le dirigeant de cette entreprise peut souscrire pour elle.' : 'Paiement impossible pour le moment.' }; }
    // Another attempt for the same debt is opening right now (second tab, WhatsApp): this one stops before any checkout.
    if (!await soleOpening(supabaseAdmin as never, data.businessId, debt, transactionId)) {
      const dropped = await supabaseAdmin.from('payments').update({ status: 'FAILED' }).eq('transaction_id', transactionId).eq('status', 'PENDING');
      if (dropped.error) console.error('payment duplicate', dropped.error.code);
      return { ok: false as const, message: 'Un paiement est déjà en cours d’ouverture pour cette entreprise. Attends une minute, puis réessaie.' };
    }
    const amount = Number((reserved as { amount?: number } | null)?.amount);
    // TVA du pays (réglée au back-office, 0 % par défaut) : le plafond suit le taux appliqué par la base.
    const vatBp = Number((reserved as { vatRateBp?: number } | null)?.vatRateBp ?? 0);
    const { MAX_VAT_BP, withVat } = await import('./vat');
    if (!Number.isInteger(vatBp) || vatBp < 0 || vatBp > MAX_VAT_BP) return { ok: false as const, message: 'Paiement impossible pour le moment.' };
    cap = withVat(data.product === 'UPGRADE' ? upgradeAmount : cap, vatBp);
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > cap) return { ok: false as const, message: 'Paiement impossible pour le moment.' };
    return openCheckout(adminDb as never, ready, { transactionId, amount, label: data.product === 'FORMALISATION' ? `Honoraires de création Sankofa (${cap.toLocaleString('fr-FR')} FCFA, hors frais officiels)` : item.label, base, hash: data.product === 'FORMALISATION' ? '' : '#settings' });
  }
