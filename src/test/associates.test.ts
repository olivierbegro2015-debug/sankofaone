import { describe, it, expect } from 'vitest';
import { associatesError, parseAssociates, shareAllocation } from '@/one/associates';
const two = [{ name: 'Awa Koné', address: 'Cocody', contribution: 600_000 }, { name: 'Yao Kouassi', address: 'Yopougon', contribution: 400_000 }];
describe('associés et parts', () => {
  it('apports égaux au capital : accepté', () => expect(associatesError(two, 1_000_000, 10_000, 'SARL')).toBeNull());
  it('apports différents du capital : refusé', () => expect(associatesError(two, 900_000, 10_000, 'SARL')).not.toBeNull());
  it('un seul associé : refusé', () => expect(associatesError([two[0]!], 600_000, 10_000, 'SARL')).not.toBeNull());
  it('part de SARL sous 5 000 FCFA : refusée', () => expect(associatesError(two, 1_000_000, 1_000, 'SARL')).not.toBeNull());
  it('apport non divisible en parts : refusé', () => expect(associatesError([{ ...two[0]!, contribution: 605_000 }, { ...two[1]!, contribution: 395_000 }], 1_000_000, 10_000, 'SARL')).not.toBeNull());
  it('parts numérotées à la suite', () => {
    const s = shareAllocation(two, 10_000);
    expect(s.map(a => [a.parts, a.from, a.to])).toEqual([[60, 1, 60], [40, 61, 100]]);
  });
  it('lecture sûre', () => { expect(parseAssociates(JSON.stringify(two))).toHaveLength(2); expect(parseAssociates('{')).toBeNull(); });
});
import { contributionKind, needsContributionAuditor, contributionText } from '@/one/associates';
describe('apports mixtes', () => {
  const mixed = [{ name: 'Awa Koné', address: 'Cocody', contribution: 400_000, inKind: 200_000, inKindDescription: 'Un ordinateur' }, { name: 'Yao Kouassi', address: 'Yopougon', contribution: 400_000 }];
  it('numéraire + nature égaux au capital : accepté', () => expect(associatesError(mixed, 1_000_000, 10_000, 'SARL')).toBeNull());
  it('parts calculées sur l’apport total', () => expect(shareAllocation(mixed, 10_000)[0]!.parts).toBe(60));
  it('bien sans description : refusé', () => expect(associatesError([{ ...mixed[0]!, inKindDescription: '' }, mixed[1]!], 1_000_000, 10_000, 'SARL')).toMatch(/Décris/));
  it('nature du dossier déduite', () => { expect(contributionKind(mixed)).toBe('mixte'); expect(contributionKind([mixed[1]!])).toBe('numeraire'); expect(contributionKind([{ ...mixed[0]!, contribution: 0 }])).toBe('nature'); });
  it('SARL : exemptée de commissaire si petit apport en nature', () => expect(needsContributionAuditor(mixed, 1_000_000, 'SARL')).toBe(false));
  it('SARL : commissaire si nature > moitié du capital', () => expect(needsContributionAuditor([{ ...mixed[0]!, contribution: 0, inKind: 600_000 }, mixed[1]!], 1_000_000, 'SARL')).toBe(true));
  it('SARL : commissaire si un apport > 5 000 000', () => expect(needsContributionAuditor([{ ...mixed[0]!, inKind: 5_000_001 }], 20_000_000, 'SARL')).toBe(true));
  it('SA : commissaire dès un apport en nature', () => expect(needsContributionAuditor(mixed, 1_000_000, 'SA')).toBe(true));
  it('texte des actes', () => expect(contributionText(mixed[0]!, n => String(n))).toBe('400000 F CFA en numéraire et Un ordinateur évalué à 200000 F CFA en nature'));
  it('lecture sûre du bien', () => expect(parseAssociates(JSON.stringify(mixed))![0]!.inKindDescription).toBe('Un ordinateur'));
});
