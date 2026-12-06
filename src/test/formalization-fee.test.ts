import { describe, it, expect } from 'vitest';
import { formalizationFee } from '@/one/payments';
import { quote } from '@/one/simulator';

describe('Honoraires de création selon la forme (grille 2027)', () => {
  it.each([['EI', 20_000], ['SARL', 35_000], ['SARLU', 35_000], ['SAS', 50_000], ['SASU', 50_000], ['GIE', 40_000], ['SCOOPS', 50_000], ['SA', 150_000], [null, 20_000]])('%s → %d', (f, n) => expect(formalizationFee(f as string | null)).toBe(n));
  it('le devis sépare honoraires et frais officiels CEPICI', () => {
    const q = quote('SARL');
    expect(q.lines.find(l => l.label.startsWith('Honoraires Sankofa'))?.amount).toBe(35_000);
    expect(q.lines.find(l => l.label.startsWith('Frais CEPICI'))).toMatchObject({ amount: 15_000, kind: 'REGLEMENTAIRE' });
  });
});
