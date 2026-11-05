import { describe, expect, it } from 'vitest';
import { normalizeReview, REVIEW_DISCLAIMER } from './contractReview';
describe('revue de contrat Djeli', () => {
  it('ajoute toujours l’avertissement : pas un avis juridique', () => { expect(normalizeReview({}).disclaimer).toBe(REVIEW_DISCLAIMER); });
  it('supprime toute phrase qui déclare le contrat conforme ou sans risque', () => {
    const r = normalizeReview({ summary: 'Le contrat est conforme.', findings: [{ severity: 'FAIBLE', issue: 'Aucun risque ici' }, { severity: 'ELEVE', issue: 'Pénalité illimitée' }] });
    expect(r.summary).toBe(''); expect(r.findings.map(f => f.issue)).toEqual(['Pénalité illimitée']);
  });
  it('classe les points du plus grave au moins grave et limite à 15', () => {
    const r = normalizeReview({ findings: [...Array.from({ length: 20 }, () => ({ severity: 'faible', issue: 'x' })), { severity: 'élevé', issue: 'grave' }] });
    expect(r.findings[0]?.severity).toBe('ELEVE'); expect(r.findings).toHaveLength(15);
  });
});
