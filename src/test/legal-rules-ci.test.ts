import { describe, expect, it } from 'vitest';
import { ciDaysAfter, ciPendingRules, ordinaryMajority, provisionalStamp, radiationDeadlines, reductionMayComplete, tcaFees } from '@/one/legalRulesCI';
describe('réponses juridiques CI du 29 novembre', () => {
  it('radiation : deux mois calendaires distincts et la première échéance applicable', () => {
    expect(radiationDeadlines('2026-01-31', '2026-02-05')).toEqual({ operations: '2026-02-28', publication: '2026-03-05', earliest: '2026-02-28', complete: true });
    expect(radiationDeadlines(null, '2026-02-05').complete).toBe(false);
  });
  it('TCA seul : modification 17 000, radiation 27 000, jamais toute la CI', () => {
    expect(tcaFees('CI-TCA', 'modification')?.total).toBe(17000);
    expect(tcaFees('CI-TCA', 'radiation')?.total).toBe(27000);
    expect(tcaFees('CI', 'radiation')).toBeNull();
  });
  it('501 parts sur 1000 suffisent à la majorité ordinaire, 500 non', () => {
    expect(ordinaryMajority(1000, 501)).toBe(true);
    expect(ordinaryMajority(1000, 500)).toBe(false);
    expect(ciPendingRules('Q21').map(r => r.id)).toContain('closing-majority');
  });
  it('DGI : 10 jours depuis cessation effective', () => {
    expect(ciDaysAfter('2026-11-29', 10)).toBe('2026-12-09');
    expect(ciDaysAfter('2026-02-30', 10)).toBeNull();
  });
  it('SARL CI hors pertes : 30 jours depuis publication et opposition satisfaite', () => {
    expect(reductionMayComplete('CI', 'SARL', false, '2026-11-29', '2026-12-28', true)).toBe(false);
    expect(reductionMayComplete('CI', 'SARL', false, '2026-11-29', '2026-12-29', true)).toBe(true);
    expect(reductionMayComplete('CI', 'SARL', false, '2026-11-29', '2026-12-29', false)).toBe(false);
    expect(reductionMayComplete('SN', 'SARL', false, '2026-11-29', '2026-12-29', true)).toBe(false);
  });
  it('timbre provisoire : compte uniquement les feuilles imposables, jamais un tarif définitif', () => {
    expect(provisionalStamp([{ kind: 'normal', count: 2, taxable: true }, { kind: 'register', count: 1, taxable: true }, { kind: 'half', count: 1, taxable: true }, { kind: 'normal', count: 10, taxable: false }])).toEqual({ amount: 9000, final: false, status: 'LEGAL_REVIEW_REQUIRED' });
  });
  it('conserve une réserve essentielle pour chacune des 10 questions', () => {
    for (const q of ['Q2','Q4','Q5','Q7','Q11','Q17','Q18','Q20','Q21','Q22']) expect(ciPendingRules(q).length).toBeGreaterThan(0);
  });
});