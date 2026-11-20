// Olivier, 20 nov. 2026 : hors OHADA, la forme de société du pays remplace SARLU / SAS / SASU.
import { describe, expect, it } from 'vitest';
import { defaultCompanyForm, formAllowed, formName, nationalFormOptions } from '@/one/countryForms';
import { recommendedForms, orientationError } from '@/one/desk/census';
import { countryLocal } from '@/one/countryLocal';

describe('formes de société par pays', () => {
  it('les pays OHADA gardent SAS et SASU', () => {
    expect(formAllowed('SAS', 'CI')).toBe(true);
    expect(formAllowed('SASU', 'SN')).toBe(true);
    expect(nationalFormOptions('CI')).toBeNull();
    expect(defaultCompanyForm('CI')).toBe('SARLU');
  });
  it('hors OHADA, SAS, SASU, SARLU et SA sont refusées', () => {
    for (const c of ['NG', 'MA', 'AO', 'EG', 'KE']) for (const f of ['SAS', 'SASU', 'SARLU', 'SA']) expect(formAllowed(f, c)).toBe(false);
  });
  it('hors OHADA, la forme proposée est celle du droit du pays', () => {
    expect(nationalFormOptions('NG')?.[0]).toEqual({ code: 'SARL', label: 'Private company limited by shares' });
    expect(nationalFormOptions('AO')?.[0]?.label).toBe('Sociedade por quotas (Lda.)');
    expect(formName('SAS', 'ZA')).toBe('Private company (Pty) Ltd');
    expect(defaultCompanyForm('KE')).toBe('SARL');
  });
  it('l’entreprise individuelle hors OHADA seulement si son régime national est vérifié', () => {
    expect(formAllowed('EI', 'NG')).toBe(true);
    expect(formAllowed('EI', 'MA')).toBe(false);
  });
  it('le guichet ne conseille ni SAS ni SASU hors OHADA', () => {
    const forms = recommendedForms({ partners: 'SEVERAL' } as never, 'GH').map(f => f.form);
    expect(forms).not.toContain('SAS');
    expect(orientationError('INFORMAL' as never, 'FORMALIZE', 'SASU', 'GH')).not.toBe('');
  });
  it('la page pays hors OHADA sans fiche affiche la forme nationale', () => {
    expect(countryLocal('RW', 'fr').forms).toContain('Private Company limited by shares');
    expect(countryLocal('RW', 'fr').forms.join(' ')).not.toMatch(/SASU?/);
  });
});
