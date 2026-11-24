import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './countries';
import { NATIONAL_FEES, feeAmount, feesForPrompt, verifiedFees } from './nationalFees';

describe('frais officiels des organismes par pays', () => {
  it.each(COUNTRIES.map(c => c.code))('%s a une fiche, avec une source officielle si des montants sont donnés', code => {
    const entry = NATIONAL_FEES[code];
    expect(entry).toBeDefined();
    // Niger: verified official documents, but no fee published by the authority (none shown).
    if (entry!.status === 'VERIFIED') { expect(entry!.fees.length + (entry!.documents?.length ?? 0)).toBeGreaterThan(0); expect(entry!.url).toMatch(/^https:\/\//); }
    else expect(verifiedFees(code)).toEqual([]);
  });
  it('reprend les montants publiés (Bénin SARL 22 000 FCFA, Côte d’Ivoire EI 10 000 FCFA)', () => {
    expect(NATIONAL_FEES['BJ']!.fees.find(f => f.label.startsWith('Création SARL'))?.amount).toBe(22000);
    expect(NATIONAL_FEES['CI']!.fees.find(f => f.appliesTo === 'EI')?.amount).toBe(10000);
  });
  it('affiche FCFA pour XOF/XAF et « Gratuit » pour 0', () => {
    expect(feeAmount({ label: 'x', appliesTo: 'EI', amount: 41500, currency: 'XAF' })).toBe('41 500 FCFA');
    expect(feeAmount({ label: 'x', appliesTo: 'EI', amount: 0, currency: 'RWF' })).toBe('Gratuit');
  });
  it('Djeli ne cite des frais que s’ils sont vérifiés', () => {
    expect(feesForPrompt('SN')).toContain('30 000 FCFA');
    expect(feesForPrompt('ML')).toContain('à confirmer');
  });
});
