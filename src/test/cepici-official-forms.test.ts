import { describe, expect, it } from 'vitest';
import { officialFormsForRoute, privateStemsForRoute } from '@/one/cepiciForms';
import { frenchNumber } from '@/one/frenchNumber';
import { documentStatus } from '@/one/documentStatus';
import { OSC_CATEGORY_BY_FORM } from '@/one/osc';

describe('formulaires officiels CEPICI par type d’entreprise', () => {
  it('entreprise individuelle : formulaire personne physique + déclaration sur l’honneur', () => {
    expect(officialFormsForRoute('EI')).toEqual(['FU_PP', 'DSH']);
  });
  it('SARLU en numéraire : formulaire personne morale, DSH, liste des dirigeants, DSV et statuts types', () => {
    expect(officialFormsForRoute('SARLU_SSP_NUMERAIRE')).toEqual(['FU_PM', 'DSH', 'LISTE_DIRIGEANT', 'DSV', 'STATUTS_SARLU_NUMERAIRE', 'PV_DEPOT_SSP']);
  });
  it('les modèles Sankofa remplacés par un formulaire officiel ne sont plus produits', () => {
    const stems = privateStemsForRoute('SARLU_SSP_NUMERAIRE', officialFormsForRoute('SARLU_SSP_NUMERAIRE'));
    expect(stems).not.toContain('05_LISTE_DIRIGEANTS');
    expect(stems).not.toContain('09_DSV_PROJET_NON_NOTARIE');
  });
  it('associations et ONG : aucun formulaire CEPICI, kit OSC à la place', () => {
    expect(officialFormsForRoute('ASSOCIATION')).toEqual([]);
    expect(OSC_CATEGORY_BY_FORM['ASSOCIATION']).toBe('association');
    expect(OSC_CATEGORY_BY_FORM['ONG']).toBe('ong_nationale');
  });
});

describe('montants en lettres (statuts)', () => {
  it.each([[1_000_000, 'un million'], [1_500_000, 'un million cinq cent mille'], [80_000, 'quatre-vingt mille'], [21_000, 'vingt et un mille'], [200, 'deux cents']])('%i → %s', (n, w) => {
    expect(frenchNumber(n)).toBe(w);
  });
});

describe('statut des documents de formalisation', () => {
  const none = new Set<string>();
  it('un formulaire officiel rempli est reconnu comme tel, sans valoir preuve officielle', () => {
    expect(documentStatus({ id: 'a', category: 'Formalisation', name: 'Formulaire officiel CEPICI — Déclaration sur l’honneur — X.pdf' }, none)).toBe('OFFICIAL_FORM');
    expect(documentStatus({ id: 'a', category: 'Formalisation', name: 'Formulaire officiel CEPICI — X.pdf' }, new Set(['a']))).toBe('OFFICIAL_VERIFIED');
  });
  it('un acte SANKOFA ONE reste distinct d’un formulaire officiel', () => {
    expect(documentStatus({ id: 'b', category: 'Formalisation', name: 'Acte SANKOFA ONE — Pouvoir — X.docx' }, none)).toBe('PREPARED_ACT');
    expect(documentStatus({ id: 'c', category: 'Formalisation', name: 'Projet non officiel — X.docx' }, none)).toBe('SANKOFA_DRAFT');
  });
});

describe('logo du CEPICI retiré (23 nov. 2026)', () => {
  it('les en-têtes ne contiennent plus le logo du CEPICI, la place reste vide', async () => {
    const { CEPICI_FORM_FILES } = await import('@/one/cepiciForms.data.server');
    const PizZipMod = (await import('pizzip')).default;
    for (const key of ['PV_DEPOT_SSP', 'PV_DEPOT_NOTARIE']) {
      const zip = new PizZipMod(Buffer.from(CEPICI_FORM_FILES[key]!, 'base64'));
      const png = zip.file('word/media/image1.png')!.asUint8Array();
      // Image remplacée par une image entièrement transparente : bien plus petite que le logo d'origine (≈ 30 ko).
      expect(png.length).toBeLessThan(8_000);
    }
  });
});
