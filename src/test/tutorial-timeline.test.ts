import { describe, expect, it } from 'vitest';
import { tutorialStart } from '@/one/tutorialTimeline';
describe('raccourcis du tutoriel narré', () => {
  it('ouvre la bonne présentation pour chaque espace français', () => {
    expect(tutorialStart('create', 'fr')).toBe(60.3);
    expect(tutorialStart('stock', 'fr')).toBe(110.3);
    expect(tutorialStart('contracts', 'fr')).toBe(137.3);
    expect(tutorialStart('financing', 'fr')).toBe(159.3);
    expect(tutorialStart('djeli', 'fr')).toBe(181.3);
    expect(tutorialStart('whatsapp', 'fr')).toBe(206.3);
    expect(tutorialStart('account-start', 'fr')).toBe(32.3);
  });
  it('conserve les chapitres individuels pour les quatre autres langues', () => {
    for (const lang of ['en', 'pt', 'es', 'ar'] as const) {
      expect(tutorialStart('create', lang)).toBe(27);
      expect(tutorialStart('stock', lang)).toBe(245.5);
    }
  });
});