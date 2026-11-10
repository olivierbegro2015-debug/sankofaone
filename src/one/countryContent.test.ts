import { describe, expect, it } from 'vitest';
import { autoTranslationTargets, countryContentStrings, needsAutoTranslation } from './countryContent';

describe('automatic translation of country content', () => {
  it('collects the national documents of a country', () => {
    expect(countryContentStrings('GH')).toContain('Ghana Card');
  });
  it('translates English-sourced Ghana texts for French, Portuguese, Spanish and Arabic readers', () => {
    for (const lang of ['fr', 'pt', 'es', 'ar'] as const) expect(needsAutoTranslation('Proof of registered office address', lang, 'GH')).toBe(true);
  });
  it('keeps Ghana texts as written for English readers', () => {
    expect(autoTranslationTargets('GH', 'en')).not.toContain('Ghana Card');
  });
  it('uses curated translations instead of the machine when they exist', () => {
    expect(needsAutoTranslation('Registre du commerce', 'ar', 'LY')).toBe(false);
  });
});
