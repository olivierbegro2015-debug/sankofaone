import { describe, expect, it } from 'vitest';
import { amendmentTotal, custodyNext, isRegional, missionDoneError, missionError, missionsAllowed, quoteError, quoteTotals, sendEligibility } from './regionalDeposit';
import { REGIONAL_EXTRA_TRIP_FCFA, REGIONAL_PACKS } from './payments';
import { SWITCHES } from './switches';

describe('dépôt physique en région (Côte d’Ivoire)', () => {
  it('prix validés : P1 20 000, P2 35 000, P3 55 000, déplacement en plus 7 000', () => {
    expect([REGIONAL_PACKS.P1.supplement, REGIONAL_PACKS.P2.supplement, REGIONAL_PACKS.P3.supplement]).toEqual([20_000, 35_000, 55_000]);
    expect(REGIONAL_EXTRA_TRIP_FCFA).toBe(7_000);
    expect(amendmentTotal(2)).toBe(14_000);
  });
  it('la vente est ouverte par défaut', () => {
    expect(SWITCHES.regional_deposit_sales.default).toBe(true); // ouverte à la demande d'Olivier (30 déc. 2026)
  });
  it('devis : base 20 000 + supplément ; débours et frais officiels à part', () => {
    const t = quoteTotals({ pack: 'P2', disbursements: [{ label: 'Transport Daloa', amount: 12_000 }], officialFees: [{ label: 'Frais du greffe', amount: null }] });
    expect(t.sankofaTotal).toBe(55_000);
    expect(t.disbursementsTotal).toBe(12_000);
    expect(t.officialUnknown).toBe(1);
  });
  it('un frais officiel inconnu reste vide, un débours doit être estimé', () => {
    expect(quoteError({ pack: 'P1', disbursements: [], officialFees: [{ label: 'Frais du greffe', amount: null }] })).toBeNull();
    expect(quoteError({ pack: 'P1', disbursements: [{ label: 'Transport', amount: null }], officialFees: [] })).toMatch(/débours/);
    expect(quoteError({ pack: 'P4' as never, disbursements: [], officialFees: [] })).toMatch(/P1, P2 ou P3/);
  });
  it('région = hors district d’Abidjan, jamais un entreprenant', () => {
    expect(isRegional('CI', 'Daloa', false)).toBe(true);
    expect(isRegional('CI', 'Yopougon', false)).toBe(false);
    expect(isRegional('CI', 'Daloa', true)).toBe(false);
    expect(isRegional('SN', 'Thiès', false)).toBe(false);
  });
  it('envoi seulement avec vente ouverte, voie visée et correspondant validé', () => {
    expect(sendEligibility({ salesOpen: false, regional: true, circuitValidated: true, correspondentValidated: true }).ok).toBe(false);
    expect(sendEligibility({ salesOpen: true, regional: true, circuitValidated: false, correspondentValidated: true }).ok).toBe(false);
    expect(sendEligibility({ salesOpen: true, regional: true, circuitValidated: true, correspondentValidated: false }).ok).toBe(false);
    expect(sendEligibility({ salesOpen: true, regional: true, circuitValidated: true, correspondentValidated: true }).ok).toBe(true);
  });
  it('missions : celles du pack, plus les déplacements acceptés par avenant', () => {
    expect(missionsAllowed('P1', 0)).toBe(2);
    expect(missionsAllowed('P3', 1)).toBe(7);
    expect(missionError({ quoteStatus: 'ACCEPTED', planned: 2, allowed: 2, capFcfa: 5_000, correspondentValidated: true })).toMatch(/avenant/);
    expect(missionError({ quoteStatus: 'SENT', planned: 0, allowed: 2, capFcfa: 5_000, correspondentValidated: true })).toMatch(/accepter/);
  });
  it('mission de dépôt close avec le reçu, sans dépasser le plafond', () => {
    expect(missionDoneError('DEPOT', '', 3_000, 5_000)).toMatch(/reçu/);
    expect(missionDoneError('DEPOT', 'REC-123', 6_000, 5_000)).toMatch(/plafond/);
    expect(missionDoneError('RETRAIT', 'REC-124', 5_000, 5_000)).toBeNull();
  });
  it('garde des originaux dans l’ordre', () => {
    expect(custodyNext(null)).toEqual(['RECEIVED_FROM_CLIENT']);
    expect(custodyNext('DEPOSITED_AT_AUTHORITY')).toEqual(['COLLECTED_FROM_AUTHORITY']);
    expect(custodyNext('RECEIVED_FROM_CLIENT')).not.toContain('DEPOSITED_AT_AUTHORITY');
  });
});
