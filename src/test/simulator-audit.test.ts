import { describe, it, expect } from 'vitest';
import { simulate } from '@/one/simulator';
describe('simulateur — audit 27 nov.', () => {
  it('seul mais veut grandir avec des associés : pas de SARL pluripersonnelle', () => {
    expect(simulate({ team: 'ONE', goal: 'PARTNERS' }).recommended).toBe('SASU');
  });
  it('ne sait pas encore pour les associés : propose aussi une forme à plusieurs', () => {
    const r = simulate({ team: 'UNSURE', goal: 'SIMPLE' });
    expect(r.recommended).toBe('EI');
    expect(r.alternative).toBe('SARL');
  });
});
