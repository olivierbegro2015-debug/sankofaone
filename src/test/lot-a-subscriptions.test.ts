// Lot A (audit F13–F22, 15 nov. 2026) : paiements et abonnements fiables. Règles fixées par Olivier :
// abonnements de 30 jours, TPE 5 000 (Gérer), PME 15 000 (Gérer, Sécuriser, Développer), renouvellement anticipé sans perte de jours.
import { FORMALIZATION_FEES } from '@/one/payments';
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { activePlan, moduleAccess, moduleAllowed, PAYABLE, PLANS, subscriptionStatus } from '@/one/payments';
import { applyJoonapayPayment, isSankofaTransaction } from '@/one/joonapay.server';
import { requestTransactionId } from '@/one/paymentRequest';
import { switchState } from '@/one/switches';

const DAY = 864e5;
const t0 = Date.parse('2026-11-01T08:00:00Z');
const at = (d: number) => new Date(t0 + d * DAY).toISOString();
const paid = (product: string, day: number, paidDay = day) => ({ product, status: 'PAID', created_at: at(day), paid_at: at(paidDay) });

describe('P0 — confirmation JoonaPay des références par tentative', () => {
  it('reconnaît la référence produite pour une tentative de paiement', async () => {
    const tx = await requestTransactionId('u1', 'TPE', 'b1', '11111111-1111-4111-8111-111111111111');
    expect(tx).toMatch(/[A-F]/);
    expect(isSankofaTransaction(tx)).toBe(true);
    expect(isSankofaTransaction('SNK1731234567890123456')).toBe(true);
    expect(isSankofaTransaction('SNKabc')).toBe(false);
    expect(isSankofaTransaction('REF123')).toBe(false);
  });
  it('confirme le paiement chez Sankofa quand JoonaPay répond « payé » pour cette référence', async () => {
    const tx = await requestTransactionId('u1', 'TPE', 'b1', '22222222-2222-4222-8222-222222222222');
    const finalized: Record<string, unknown>[] = [];
    const db = {
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { amount: 5000 }, error: null }) }) }) }),
      rpc: async (_: string, args: Record<string, unknown>) => { finalized.push(args); return { error: null }; },
    };
    const fetcher = (async () => new Response(JSON.stringify({ data: { merchant_transaction_id: tx, payment_status: 'PAID', paid_amount: 5000, currency: 'XOF' } }), { status: 200 })) as unknown as typeof fetch;
    expect(await applyJoonapayPayment(db, { base: 'https://joonapay.test', headers: {} } as never, '33333333-3333-4333-8333-333333333333', fetcher)).toBe('PAID');
    expect(finalized).toEqual([expect.objectContaining({ p_transaction: tx, p_status: 'PAID', p_amount: 5000 })]);
  });
});

describe('REC-01 à REC-03 — droits selon la formule payée', () => {
  it('REC-01 : TPE payé ouvre Gérer seulement', () => {
    const plan = activePlan([paid('TPE', 0)], t0 + DAY);
    expect([moduleAllowed(plan, 'manage'), moduleAllowed(plan, 'secure'), moduleAllowed(plan, 'grow')]).toEqual([true, false, false]);
  });
  it('REC-02 : PME payé ouvre Gérer, Sécuriser et Développer', () => {
    const plan = activePlan([paid('PME', 0)], t0 + DAY);
    expect([moduleAllowed(plan, 'manage'), moduleAllowed(plan, 'secure'), moduleAllowed(plan, 'grow')]).toEqual([true, true, true]);
  });
  it('REC-03 : un paiement en attente ou non abouti ne donne aucun droit', () => {
    expect(activePlan([{ product: 'PME', status: 'PENDING', created_at: at(0) }], t0 + DAY)).toBeNull();
    expect(activePlan([{ product: 'PME', status: 'FAILED', created_at: at(0) }], t0 + DAY)).toBeNull();
  });
});

describe('REC-05 — renouvellement anticipé sans perte de jours', () => {
  it('8 jours restants + 30 jours achetés = 38 jours, la fin s’ajoute après l’échéance actuelle', () => {
    const s = subscriptionStatus([paid('TPE', 0), paid('TPE', 22)], t0 + 22 * DAY);
    expect(s.plan).toBe('TPE');
    expect(s.expiresAt).toBe(at(60));
    expect(s.daysLeft).toBe(38);
    expect(s.startedAt).toBe(at(0));
  });
  it('les jours ajoutés restent actifs après la première échéance, puis l’accès s’arrête', () => {
    const rows = [paid('TPE', 0), paid('TPE', 22)];
    expect(activePlan(rows, t0 + 45 * DAY)).toBe('TPE');
    // Lot E : grâce de 3 jours après la fin (jour 60), puis arrêt.
    expect(activePlan(rows, t0 + 61 * DAY)).toBe('TPE');
    expect(activePlan(rows, t0 + 64 * DAY)).toBeNull();
  });
  it('la période commence à la confirmation du paiement, pas à la demande', () => {
    expect(subscriptionStatus([paid('PME', 0, 2)], t0 + 3 * DAY).expiresAt).toBe(at(32));
  });
  it('interrupteur coupé : la nouvelle période commence à sa confirmation (ancienne règle)', () => {
    expect(subscriptionStatus([paid('TPE', 0), paid('TPE', 22)], t0 + 22 * DAY, false).expiresAt).toBe(at(52));
  });
  it('le mois offert au parrain s’ajoute après sa période en cours', () => {
    const rows = [paid('TPE', 0), { product: 'TPE', status: 'PAID', created_at: at(30), paid_at: at(30) }];
    expect(subscriptionStatus(rows, t0 + 10 * DAY).expiresAt).toBe(at(60));
  });
});

describe('REC-06 — une confirmation en double ne compte qu’une fois', () => {
  it('la confirmation en base ne retraite pas un paiement déjà payé et ne crée qu’une commission', () => {
    const files = readdirSync('drizzle/migrations').filter(f => f.endsWith('.sql')).sort();
    const last = files.filter(f => /FUNCTION public\.finalize_sankofa_payment/.test(readFileSync(`drizzle/migrations/${f}`, 'utf8'))).pop()!;
    const sql = readFileSync(`drizzle/migrations/${last}`, 'utf8');
    expect(sql).toMatch(/FOR UPDATE;[\s\S]*IF pay\.status <> 'PAID' THEN/);
    expect(sql).toContain('ON CONFLICT (payment_id) DO NOTHING');
    expect(sql).toContain('partner_commissions');
  });
});

describe('REC-07 / REC-08 — échec et expiration', () => {
  it('REC-08 : après 30 jours et la grâce de 3 jours, les nouvelles actions payantes demandent un abonnement', () => {
    const plan = activePlan([paid('PME', 0)], t0 + 34 * DAY);
    expect(plan).toBeNull();
    expect(moduleAccess(true, plan, 'manage')).toBe('plan');
  });
  it('REC-07 : un échec après un paiement réussi ne retire pas les jours payés', () => {
    const s = subscriptionStatus([paid('TPE', 0), { product: 'TPE', status: 'FAILED', created_at: at(20) }], t0 + 21 * DAY);
    expect(s.plan).toBe('TPE');
    expect(s.expiresAt).toBe(at(30));
  });
});

describe('Un seul endroit pour les prix', () => {
  it('les offres affichées reprennent les montants encaissés', () => {
    expect(PAYABLE.FORMALISATION.amount).toBe(20_000);
    expect(PLANS.map(p => [p.id, p.amount])).toEqual([['TPE', 5_000], ['PME', 15_000]]);
  });
  it('la base prépare les paiements avec les mêmes montants', () => {
    const files = readdirSync('drizzle/migrations').filter(f => f.endsWith('.sql')).sort();
    const last = files.filter(f => /FUNCTION public\.prepare_sankofa_payment/.test(readFileSync(`drizzle/migrations/${f}`, 'utf8'))).pop()!;
    const sql = readFileSync(`drizzle/migrations/${last}`, 'utf8');
    for (const [product, item] of Object.entries(PAYABLE)) if (product !== 'FORMALISATION') expect(sql).toContain(`WHEN '${product}' THEN ${item.amount}`);
    // Création : un montant par forme juridique, identique à formalizationFee().
    for (const [form, amount] of Object.entries(FORMALIZATION_FEES)) expect(sql).toContain(`WHEN '${form}' THEN ${amount}`);
    expect(sql).toContain(`WHEN 'EI' THEN ${PAYABLE.FORMALISATION.amount}`);
    // Cahier du 30 déc. : plus aucun prix par défaut ; une forme sans prix passe par un devis.
    expect(sql).toContain('ELSE -1 END FROM public.businesses');
    expect(sql).toContain("RAISE EXCEPTION 'quote required'");
  });
});

describe('Interrupteurs', () => {
  it('ouvert par défaut, coupé quand l’administrateur le coupe', () => {
    expect(switchState([], 'subscription_stacking')).toBe(true);
    expect(switchState([{ key: 'subscription_stacking', enabled: false }], 'subscription_stacking')).toBe(false);
  });
});
