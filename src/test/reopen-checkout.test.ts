import { describe, expect, it } from 'vitest';
import { reopenCheckout, type Readiness } from '@/one/checkout.server';

const ready = { joonapayReady: false, cinetpayReady: false, cinetpaySwitch: false, waveReady: false, waveSwitch: false, isAdmin: false } as unknown as Readiness;
const db = (row: unknown, error: unknown = null) => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row, error }) }) }) }), rpc: () => null });
const p = { transactionId: 'SNK1', label: 'x', base: 'https://sankofaone.com', hash: '#settings' as const };

describe('reprendre un paiement réservé, sans seconde réservation', () => {
  it('rend le lien déjà ouvert', async () => {
    expect(await reopenCheckout(db({ status: 'PENDING', amount: 250_000, provider_payload: { payment_link: 'https://pay.wave.com/c/1' } }), ready, p)).toEqual({ ok: true, url: 'https://pay.wave.com/c/1' });
  });
  it('sans lien, rouvre la même transaction (ici aucun moyen de paiement : message clair, rien de créé)', async () => {
    const r = await reopenCheckout(db({ status: 'PENDING', amount: 250_000, provider_payload: null }), ready, p);
    expect(r).toMatchObject({ ok: false, message: expect.stringContaining('Mobile Money') });
  });
  it('un paiement confirmé ou une lecture en échec n’ouvre rien', async () => {
    expect((await reopenCheckout(db({ status: 'PAID', amount: 1 }), ready, p)).ok).toBe(false);
    expect((await reopenCheckout(db(null, { message: 'down' }), ready, p)).ok).toBe(false);
  });
});
