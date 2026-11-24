import { describe, it, expect } from 'vitest';
import { sarlStatuteParagraphs, STATUTE_LEGAL_STATUS } from '@/one/sarlStatutes.server';
describe('statuts GA/CG/NE', () => {
  for (const c of ['GA', 'CG', 'NE']) it(`${c} porte la mention de statut juridique`, () => {
    const p = sarlStatuteParagraphs(c, { formCode: 'SARL', denomination: 'X' })!;
    expect(p[1]!.text).toBe(STATUTE_LEGAL_STATUS);
    expect(STATUTE_LEGAL_STATUS).toContain('PROJET NON OFFICIEL');
  });
  it('Congo cite la valeur nominale minimale de 5 000 FCFA', () => {
    expect(sarlStatuteParagraphs('CG', { formCode: 'SARLU' })!.some(x => x.text.includes('5 000 FCFA'))).toBe(true);
  });
  it('pas de SA ni de pays non prévu', () => {
    expect(sarlStatuteParagraphs('GA', { formCode: 'SA' })).toBeNull();
    expect(sarlStatuteParagraphs('BF', { formCode: 'SARL' })).toBeNull();
  });
});
