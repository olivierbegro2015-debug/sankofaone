// V6.3 C-01 / F06 : partner coverage limited to the right business and agreement; one payment per checkout request.
import { describe, expect, it } from 'vitest';
import { coveringItem, isCoveredBy, type CoverageItem } from '@/one/partnerCoverage';
import { isRequestId, replayDecision, requestTransactionId } from '@/one/paymentRequest';

const item: CoverageItem = { userId: 'u1', businessId: 'bizA', status: 'LINKED', billing: 'PARTNER', partnerUserId: 'p1' };
const signed = new Set(['p1']);

describe('prise en charge par un partenaire (C-01)', () => {
  it('couvre seulement l’entreprise créée depuis l’invitation', () => {
    expect(isCoveredBy(item, 'u1', 'bizA', signed)).toBe(true);
    expect(isCoveredBy(item, 'u1', 'bizB', signed)).toBe(false); // deuxième entreprise du même compte : payante
  });
  it('ne couvre pas un autre compte', () => expect(isCoveredBy(item, 'u2', 'bizA', signed)).toBe(false));
  it('exige une convention contresignée', () => expect(isCoveredBy(item, 'u1', 'bizA', new Set())).toBe(false));
  it('exige un lot payé par le partenaire et une invitation rattachée', () => {
    expect(isCoveredBy({ ...item, billing: 'CLIENT' }, 'u1', 'bizA', signed)).toBe(false);
    expect(isCoveredBy({ ...item, status: 'INVITED' }, 'u1', 'bizA', signed)).toBe(false);
  });
  it('trouve la bonne ligne parmi plusieurs', () => {
    expect(coveringItem([{ ...item, businessId: 'bizB', partnerUserId: 'p2' }, item], 'u1', 'bizA', signed)).toBe(item);
    expect(coveringItem([{ ...item, businessId: 'bizB' }], 'u1', 'bizA', signed)).toBeNull();
  });
});

describe('un seul paiement par demande (F06)', () => {
  const rid = '3f2b8c1e-4d5a-4b6c-9d7e-1a2b3c4d5e6f';
  it('même demande, même transaction ; autre demande, autre transaction', async () => {
    const a = await requestTransactionId('u1', 'TPE', 'bizA', rid);
    expect(await requestTransactionId('u1', 'TPE', 'bizA', rid.toUpperCase())).toBe(a);
    expect(await requestTransactionId('u1', 'TPE', 'bizA', '9f2b8c1e-4d5a-4b6c-9d7e-1a2b3c4d5e6f')).not.toBe(a);
    expect(await requestTransactionId('u1', 'PME', 'bizA', rid)).not.toBe(a);
    expect(await requestTransactionId('u1', 'TPE', 'bizB', rid)).not.toBe(a);
    expect(await requestTransactionId('u2', 'TPE', 'bizA', rid)).not.toBe(a);
    expect(a).toMatch(/^SNK[0-9A-F]{28}$/);
  });
  it('une demande répétée reprend le paiement existant', () => {
    expect(replayDecision(null)).toEqual({ kind: 'new' });
    expect(replayDecision({ status: 'PENDING', provider_payload: { payment_link: 'https://pay.example/x' } })).toEqual({ kind: 'link', url: 'https://pay.example/x' });
    expect(replayDecision({ status: 'PENDING', provider_payload: { payment_link: 'http://pay.example/x' } })).toEqual({ kind: 'pending' });
    expect(replayDecision({ status: 'PAID' })).toEqual({ kind: 'paid' });
    expect(replayDecision({ status: 'FAILED' })).toEqual({ kind: 'closed' });
  });
  it('valide l’identifiant de demande', () => {
    expect(isRequestId(rid)).toBe(true);
    expect(isRequestId('abc')).toBe(false);
  });
});
