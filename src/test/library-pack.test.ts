import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import PizZip from 'pizzip';
import { fillDocx, libraryData, resolvePath } from '../one/libraryPack.server';
import { resolveRoute, LIBRARY_ROUTES, CEPICI_OFFICIAL } from '../one/cepiciLibrary';

const business = { id: 'b', name: 'Chanan Optique', legalForm: 'SARLU', country: 'CI', activity: 'Optique', city: 'Abidjan', status: 'ACTIVE', role: 'OWNER' as const };
const record = { id: 'r', businessId: 'b', kind: 'formalizations', title: 'Création', status: 'DRAFT', data: { manager: 'Awa Koné', address: 'Cocody', legalForm: 'SARLU' } } as never;

describe('bibliothèque de création', () => {
  it('route selon forme, circuit et apports', () => {
    expect(resolveRoute('SARLU', 'ssp', 'nature')).toBe('SARLU_SSP_NATURE');
    expect(resolveRoute('SARL', 'notarie')).toBe('SARL_NOTARIEE');
    expect(resolveRoute('EI')).toBe('EI');
    for (const r of Object.values(LIBRARY_ROUTES)) for (const id of r.official) expect(CEPICI_OFFICIAL[id]?.url).toMatch(/^https:\/\//);
  });
  it('remplit le pouvoir spécial sans inventer les champs absents', () => {
    const bytes = new Uint8Array(readFileSync('src/one/library/01_POUVOIR_SPECIAL_CREATION.docx'));
    const { content, missing } = fillDocx(bytes, libraryData(business, record, 'Staff'));
    const xml = new PizZip(content).file('word/document.xml')!.asText();
    expect(xml).toContain('Awa Koné');
    expect(xml).not.toContain('{{');
    expect(missing).toContain('mandataire.nom_complet');
    expect(resolvePath({ a: [{ b: 1 }] }, 'a[0].b')).toBe(1);
  });
});
