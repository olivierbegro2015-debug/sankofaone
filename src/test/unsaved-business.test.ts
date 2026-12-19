import { afterEach, expect, it } from 'vitest';
import { confirmLeave, hasUnsavedWork, setUnsaved } from '../one/unsavedWork';
afterEach(() => setUnsaved('carnet:test', false));
it('rester refuse le changement d’entreprise et conserve la saisie en cours', () => {
  setUnsaved('carnet:test', true);
  expect(confirmLeave(() => false)).toBe(false);
  expect(hasUnsavedWork()).toBe(true);
});
it('seule une confirmation autorise à quitter une saisie non enregistrée', () => {
  setUnsaved('carnet:test', true);
  expect(confirmLeave(() => true)).toBe(true);
  setUnsaved('carnet:test', false);
  expect(confirmLeave(() => { throw new Error('Pas de question sans saisie'); })).toBe(true);
});
