import { describe, it, expect } from 'vitest';
import { whenLangReady } from '@/one/appI18n';

describe('premier changement de langue', () => {
  it('la langue de la page résolue en arrière-plan ne remplace pas le choix du visiteur', () => {
    const shown: string[] = [];
    whenLangReady('fr', () => shown.push('fr'), true);
    whenLangReady('pt', () => shown.push('pt'));
    expect(shown).toEqual(['fr']);
  });
});
