import { describe, expect, it } from 'vitest';
import { openTypesFor, answersFor, documentsFor, type ChangeAnswers } from '@/one/corporateChange';
import { actsFor } from '@/one/corporateActs';
import { checklistFor } from '@/one/actChecklist';
import { templateVariants } from '@/one/actTemplates';

const DAY = '2026-11-21';
const seat = { sameCountry: true, rccm: 'C12345', currentAddress: 'Old Road 1', newAddress: 'New Road 2', newCity: 'Port Louis', effectiveDate: '2026-12-15', premises: 'LEASE' };
const director = { rccm: 'C12345', mode: 'REPLACE', outgoingName: 'Old Director', departure: 'REVOCATION', firstName: 'Ana', lastName: 'Silva', birthDate: '1985-05-05', birthPlace: 'Curepipe', nationality: 'MU', address: 'Port Louis', idType: 'PASSPORT', idNumber: 'P1234567', isAssociate: false, inStatutes: 'NO', effectiveDate: '2026-12-15' };
const parsed = (type: 'SIEGE' | 'GERANT', input: Record<string, unknown>) => { const r = answersFor(type, input, DAY, 'SARL'); if ('error' in r) throw new Error(r.error); return r.value as ChangeAnswers; };

// Rule (Olivier, 21 nov.): outside OHADA, only verified national rules are opened; uncertain points stay pending.
describe('lot 2 hors OHADA — siège et dirigeant', () => {
  it('opens the registered office change only where the deciding organ was read', () => {
    for (const c of ['MU', 'LS', 'RW', 'CV']) expect(openTypesFor(c)).toContain('SIEGE');
    for (const c of ['NG', 'KE', 'NA', 'SZ', 'ZA', 'GH', 'MZ']) expect(openTypesFor(c)).not.toContain('SIEGE');
  });
  it('opens the director change only in Mauritius', () => {
    expect(openTypesFor('MU')).toContain('GERANT');
    for (const c of ['NG', 'LS', 'CV', 'SZ', 'NA', 'KE']) expect(openTypesFor(c)).not.toContain('GERANT');
  });
  it('keeps uncertain name changes pending (Ghana, Zambia, Botswana)', () => {
    for (const c of ['GH', 'ZM', 'BW']) expect(openTypesFor(c)).not.toContain('NOM');
  });
  it('Mauritius office change is a board resolution citing sections 187–188, never OHADA', () => {
    const acts = actsFor('SIEGE', parsed('SIEGE', seat), { name: 'ACME LTD', legalForm: 'SARL', country: 'MU', city: 'Port Louis' });
    const text = JSON.stringify(acts);
    expect(acts[0]?.heading).toBe('Resolution of the board of directors — change of registered office');
    expect(text).toContain('sections 187 and 188(1)–(3)');
    expect(text).not.toMatch(/AUSCGIE|OHADA|RCCM/);
  });
  it('Cape Verde office change is written in Portuguese by the gerência', () => {
    const acts = actsFor('SIEGE', parsed('SIEGE', seat), { name: 'ACME LDA', legalForm: 'SARL', country: 'CV', city: 'Praia' });
    expect(acts[0]?.heading).toBe('Deliberação da gerência — deslocação da sede');
    expect(JSON.stringify(acts)).toContain('artigo 15.º');
  });
  it('Mauritius removal is a special resolution and the new director signs a consent', () => {
    const acts = actsFor('GERANT', parsed('GERANT', director), { name: 'ACME LTD', legalForm: 'SARL', country: 'MU', city: 'Port Louis' });
    expect(JSON.stringify(acts)).toContain('as a special resolution');
    expect(acts.map(a => a.key)).toEqual(['decision', 'consent', 'filing']);
  });
  it('national documents never ask for an RCCM extract', () => {
    expect(documentsFor('SIEGE', null, 'SARL', 'MU').join(' ')).not.toContain('RCCM');
    expect(documentsFor('GERANT', null, 'SARL', 'MU').join(' ')).not.toContain('RCCM');
  });
  it('jurist checklist and samples exist for every newly opened model', () => {
    for (const [c, t] of [['MU', 'SIEGE'], ['LS', 'SIEGE'], ['RW', 'SIEGE'], ['CV', 'SIEGE'], ['MU', 'GERANT']] as const) {
      expect(checklistFor(c, t).points.length).toBeGreaterThan(3);
      expect(templateVariants(c, t).length).toBeGreaterThan(0);
    }
  });
});
