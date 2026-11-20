// Lot 2 (20 nov. 2026) : modifications d'entreprise ouvertes dans chaque État OHADA, comme en Côte d'Ivoire.
import { describe, expect, it } from 'vitest';
import { diagnose, openTypesFor, OPEN_TYPES } from '@/one/corporateChange';
import { templatesFor, templateVariants } from '@/one/actTemplates';
import { NATIONAL_LAW, residualIvorian } from '@/one/nationalLaw';

describe('modifications d’entreprise dans tous les pays OHADA', () => {
  it('Sénégal, Cameroun et Gabon : les 9 modifications sont ouvertes aux SARL / SARLU', () => {
    for (const c of ['SN', 'CM', 'GA']) {
      expect(openTypesFor(c)).toEqual(OPEN_TYPES);
      expect(diagnose('GERANT', { country: c, legalForm: 'SARL' }, {}).ok).toBe(true);
      expect(diagnose('CAPITAL', { country: c, legalForm: 'SARLU' }, {}).ok).toBe(true);
    }
  });
  it('hors zone FCFA (Guinée, Comores, RD Congo) : pas de modification avec montants', () => {
    for (const c of ['GN', 'KM', 'CD']) {
      expect(diagnose('SIEGE', { country: c, legalForm: 'SARL' }, { sameCountry: true }).ok).toBe(true);
      expect(diagnose('CAPITAL', { country: c, legalForm: 'SARL' }, {}).ok).toBe(false);
      expect(diagnose('CESSION', { country: c, legalForm: 'SARL' }, {}).ok).toBe(false);
    }
  });
  it('hors OHADA : pas d’acte OHADA transposé', () => {
    expect(diagnose('GERANT', { country: 'NG', legalForm: 'SARL' }, {}).ok).toBe(false);
    expect(openTypesFor('MA')).toEqual([]);
  });
  it('les modèles à valider couvrent les 17 pays OHADA', () => {
    expect(new Set(templatesFor(Object.keys(NATIONAL_LAW)).map(t => t.country)).size).toBe(17);
  });
  it('aucune référence ivoirienne dans les actes produits pour un autre pays OHADA', () => {
    for (const c of Object.keys(NATIONAL_LAW).filter(k => k !== 'CI')) for (const t of openTypesFor(c)) {
      const text = templateVariants(c, t).flatMap(v => v.acts.flatMap(a => [a.heading, a.title, ...a.sections.flat()])).join('\n');
      expect(residualIvorian(text, c), `${c} ${t}`).toEqual([]);
    }
  });
});
