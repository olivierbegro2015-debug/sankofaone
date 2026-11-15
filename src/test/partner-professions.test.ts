import { describe, expect, it } from 'vitest';
import { PROFESSION_LABELS, partnerDraftErrors } from '@/one/partnerProfessions';

const d = { profession: 'banque', organization: 'Banque Test', country: 'CI', registrationNumber: 'A-123', phone: '+225 07 00 00 00', message: '' };
describe('professions partenaires', () => {
  it('accueille les banques, les agences de voyages, la FENACCI et l’UCCI', () => {
    for (const k of ['banque', 'agence_voyage', 'fenacci', 'ucci']) expect(PROFESSION_LABELS[k]).toBeTruthy();
  });
  it('la FENACCI et l’UCCI candidatent pour la Côte d’Ivoire seulement', () => {
    expect(partnerDraftErrors({ ...d, profession: 'fenacci' }, 'cabinet')).toEqual([]);
    expect(partnerDraftErrors({ ...d, profession: 'ucci', country: 'SN' }, 'cabinet')).toEqual([expect.stringMatching(/Côte d’Ivoire/)]);
    expect(partnerDraftErrors({ ...d, profession: 'agence_voyage', country: 'SN' }, 'cabinet')).toEqual([]);
  });
  it('le GUDE-PME est un partenaire, pour la Côte d’Ivoire seulement', () => {
    expect(PROFESSION_LABELS['gude_pme']).toMatch(/GUDE-PME/);
    expect(partnerDraftErrors({ ...d, profession: 'gude_pme' }, 'cabinet')).toEqual([]);
    expect(partnerDraftErrors({ ...d, profession: 'gude_pme', country: 'BF' }, 'cabinet')).toEqual([expect.stringMatching(/GUDE-PME.*Côte d’Ivoire/)]);
  });
});
