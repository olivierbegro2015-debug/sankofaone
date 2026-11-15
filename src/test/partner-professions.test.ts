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

describe('catégorie Technologique', () => {
  it('accepte les 4 métiers technologiques dans tous les pays', async () => {
    const { TECH_PROFESSIONS } = await import('@/one/partnerProfessions');
    expect(TECH_PROFESSIONS).toEqual(['editeur_logiciel', 'services_numeriques', 'prestataire_confiance', 'fintech']);
    for (const p of TECH_PROFESSIONS) for (const country of ['CI', 'SN', 'NG', 'MA']) expect(partnerDraftErrors({ ...d, profession: p, country }, 'cabinet')).toEqual([]);
  });
  it('montre l’autorité qui agrée les fintechs selon le pays', async () => {
    const { professionTitle, registrationHintFor } = await import('@/one/partnerProfessions');
    expect(professionTitle('fintech', 'SN', 'XOF')).toMatch(/· BCEAO$/);
    expect(professionTitle('fintech', 'CM', 'XAF')).toMatch(/· COBAC$/);
    expect(professionTitle('fintech', 'NG', 'NGN')).toMatch(/· Central Bank of Nigeria$/);
    expect(professionTitle('fintech', 'ZA', 'ZAR')).toBe(PROFESSION_LABELS['fintech']);
    expect(registrationHintFor('fintech', 'CI', true, 'XOF')).toMatch(/\(BCEAO\)$/);
  });
  it('ARTCI seulement pour la signature électronique en Côte d’Ivoire', async () => {
    const { professionTitle } = await import('@/one/partnerProfessions');
    expect(professionTitle('prestataire_confiance', 'CI', 'XOF')).toMatch(/· ARTCI$/);
    expect(professionTitle('prestataire_confiance', 'SN', 'XOF')).not.toMatch(/ARTCI/);
  });
  it('demande le RCCM en pays OHADA et le registre du commerce ailleurs', async () => {
    const { registrationHintFor } = await import('@/one/partnerProfessions');
    expect(registrationHintFor('editeur_logiciel', 'SN', true, 'XOF')).toBe('Numéro RCCM de l’entreprise');
    expect(registrationHintFor('services_numeriques', 'GH', false, 'GHS')).toBe('Numéro d’immatriculation de l’entreprise au registre du commerce');
  });
  it('la convention contient la clause des partenaires technologiques dans chaque langue', async () => {
    const { partnerContract } = await import('@/one/partnerContract');
    const base = { profession: 'fintech', organization: 'Pay SA', registrationNumber: 'EP-1', phone: '+221 70 000 00 00', representative: 'A. Diop', email: 'a@pay.test' };
    const text = (country: string) => partnerContract({ ...base, country }).sections.map(s => s[1]).join(' ');
    expect(text('SN')).toMatch(/n’agit ni comme établissement de paiement/);
    expect(text('GH')).toMatch(/neither as a payment institution/);
    expect(text('AO')).toMatch(/não atua como instituição de pagamento/);
    expect(text('EG')).toMatch(/مؤسسة دفع/);
    expect(text('SN')).not.toMatch(/au bénéfice de ses membres/);
  });
});

describe('cabinet juridique, fiscal et comptable', () => {
  it('est un métier partenaire distinct du conseiller juridique agréé', () => {
    expect(PROFESSION_LABELS['cabinet_juridique_fiscal_comptable']).toBe('Cabinet juridique, fiscal et comptable');
    expect(partnerDraftErrors({ ...d, profession: 'cabinet_juridique_fiscal_comptable', country: 'SN' }, 'cabinet')).toEqual([]);
  });
  it('a les rendez-vous et l’accès à ses clients', async () => {
    const { professionTabs } = await import('@/one/partnerAccess');
    expect(professionTabs('cabinet_juridique_fiscal_comptable')).toEqual(['apports', 'clients', 'rdv']);
  });
  it('demande le RCCM du cabinet en pays OHADA', async () => {
    const { registrationHintFor } = await import('@/one/partnerProfessions');
    expect(registrationHintFor('cabinet_juridique_fiscal_comptable', 'CI', true, 'XOF')).toBe('Numéro RCCM de l’entreprise');
  });
});

describe('administrations publiques hors des partenaires', () => {
  it('les administrations et les agences de formalisation passent seulement par le guichet numérique', async () => {
    const { PUBLIC_DESK_PROFESSIONS } = await import('@/one/partnerProfessions');
    for (const p of ['administration', 'gude_pme', 'cepici', 'agence_pme']) expect(PUBLIC_DESK_PROFESSIONS).toContain(p);
    for (const p of ['fenacci', 'ucci', 'banque', 'cabinet_juridique_fiscal_comptable']) expect(PUBLIC_DESK_PROFESSIONS).not.toContain(p);
  });
});
