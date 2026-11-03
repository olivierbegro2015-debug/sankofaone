import { describe, expect, it } from 'vitest';
import { simulate, quote, SANKOFA_FORMALIZATION_FEE, SUBSCRIPTIONS } from '../one/simulator';

describe('pricing', () => {
  it('Sankofa formalization fee is 20 000 FCFA, separate from CEPICI', () => {
    expect(SANKOFA_FORMALIZATION_FEE).toBe(20_000);
    const q = quote('SARL');
    expect(q.lines.find(l => l.kind === 'HONORAIRES')?.amount).toBe(20_000);
    expect(q.lines.find(l => l.kind === 'REGLEMENTAIRE')?.amount).toBe(15_000);
    expect(q.total).toBe(43_000); // bail obligatoire : timbres 8 000 même sans loyer saisi
  });
  it('EI CEPICI base fee is 10 000 FCFA', () => expect(quote('EI').total).toBe(38_000));
  it('subscriptions: TPE 5 000, PME 15 000, large on quote', () => {
    expect(SUBSCRIPTIONS.map(s => s.monthly)).toEqual([5_000, 15_000, null]);
  });
  it('lease registration is 2.5% of annual rents + 500 FCFA x 4 pages x 4 exemplaires', () => {
    const q = quote('EI', { monthlyRent: 100_000, leaseMonths: 12, leasePages: 4 });
    expect(q.lines.find(l => l.label.includes('Enregistrement du bail'))?.amount).toBe(30_000); // 100 000 x 12 x 2,5 %
    expect(q.lines.find(l => l.label.includes('Timbres du bail'))?.amount).toBe(8_000); // 500 x 4 pages x 4 exemplaires
    expect(q.total).toBe(10_000 + 30_000 + 8_000 + 20_000);
  });
});

describe('simulator rules', () => {
  it('existing business goes to legal review', () => expect(simulate({ stage: 'EXISTING' }).handoff).toBe('ESPACE_JURIDIQUE'));
  it('solo + simple + no investors -> EI', () => expect(simulate({ stage: 'NEW', purpose: 'PROFIT', founders: 'ONE', liability: 'SIMPLE', investment: 'NO', regulated: 'NO' }).recommended).toBe('EI'));
  it('investors -> SAS', () => expect(simulate({ stage: 'NEW', purpose: 'PROFIT', founders: 'MANY', liability: 'PROTECTION', investment: 'YES', regulated: 'NO' }).recommended).toBe('SAS'));
  it('regulated activity requires human review', () => expect(simulate({ stage: 'NEW', purpose: 'PROFIT', founders: 'MANY', liability: 'PROTECTION', investment: 'NO', regulated: 'UNSURE' }).requiresHumanReview).toBe(true));
});
describe('bail obligatoire', () => {
  it('loyers annuels sur 12 mois : 100 000/mois → 1 200 000, enregistrement 30 000', () => {
    const q = quote('SARL', { monthlyRent: 100_000 });
    expect(q.lines.find(l => l.label.startsWith('Enregistrement du bail'))?.amount).toBe(30_000);
    expect(q.total).toBe(15_000 + 30_000 + 8_000 + 20_000);
  });
});
