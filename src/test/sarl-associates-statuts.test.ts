import { describe, it, expect } from 'vitest';
import PizZip from 'pizzip';
import { fillCepiciForm, formValues } from '@/one/cepiciForms.server';
const text = async (assoc: unknown[]) => {
  const v = formValues({ name: 'TEST SARL', legalForm: 'SARL', country: 'CI', city: 'Abidjan', activity: 'Commerce' } as never, { data: { legalForm: 'SARL', capital: '1000000', shareValue: '10000', associates: JSON.stringify(assoc) } } as never);
  const r = await fillCepiciForm('STATUTS_SARL_NUMERAIRE', v);
  return new PizZip(r.docx!).file('word/document.xml')!.asText().replace(/<[^>]+>/g, ' ');
};
describe('statuts SARL à plusieurs associés', () => {
  it('reprend chaque associé, son apport et ses parts numérotées', async () => {
    const t = await text([{ name: 'Awa Koné', address: 'Cocody', contribution: 600000 }, { name: 'Yao Kouassi', address: 'Yopougon', contribution: 400000 }]);
    expect(t).toContain('M./Mme Awa Koné : 600 000 F CFA');
    expect(t).toContain('M./Mme Yao Kouassi : 400 000 F CFA');
    expect(t).toMatch(/de 1 à 60 inclus/);
    expect(t).toMatch(/40 parts sociales numérotées\s+de 61 à 100 inclus/);
    expect(t).toMatch(/divisé en\s+100 parts sociales de\s+F CFA 10 000/);
  });
  it('répartition incohérente : rien n’est inventé', async () => {
    const t = await text([{ name: 'Awa Koné', address: 'Cocody', contribution: 600000 }, { name: 'Yao Kouassi', address: 'Yopougon', contribution: 100000 }]);
    expect(t).not.toContain('Awa Koné');
  });
});
describe('statuts SARL à apports mixtes', () => {
  it('reprend argent, bien, récapitulatif et parts sur l’apport total', async () => {
    const v = formValues({ name: 'TEST SARL', legalForm: 'SARL', country: 'CI', city: 'Abidjan', activity: 'Commerce' } as never, { data: { legalForm: 'SARL', capital: '1000000', shareValue: '10000', associates: JSON.stringify([{ name: 'Awa Koné', address: 'Cocody', contribution: 400000, inKind: 200000, inKindDescription: 'un ordinateur' }, { name: 'Yao Kouassi', address: 'Yopougon', contribution: 400000 }]) } } as never);
    const t = new PizZip((await fillCepiciForm('STATUTS_SARL_MIXTE', v)).docx!).file('word/document.xml')!.asText().replace(/<[^>]+>/g, ' ');
    expect(t).toContain('Total des apports en numéraire : 800 000 F CFA');
    expect(t).toContain('fait apport à la société de un ordinateur, évalué à 200 000 F CFA');
    expect(t).toContain('- Apports en nature : 200 000 F CFA');
    expect(t).toContain('Awa Koné : 60 parts sociales numérotées de 1 à 60 inclus');
    expect(t).toContain('100 PARTS');
  });
});
describe('statuts SARL à apports mixtes avec plus de quatre associés', () => {
  it('aucun associé ni bien apporté n’est perdu', async () => {
    const associates = ['Awa', 'Yao', 'Koffi', 'Mariam', 'Serge'].map((name, i) => ({ name: `${name} Test`, address: 'Cocody', contribution: 100000, ...(i === 4 || i === 3 || i === 0 ? { inKind: 100000, inKindDescription: `bien ${name}` } : {}) }));
    const v = formValues({ name: 'TEST SARL', legalForm: 'SARL', country: 'CI', city: 'Abidjan', activity: 'Commerce' } as never, { data: { legalForm: 'SARL', capital: '800000', shareValue: '10000', associates: JSON.stringify(associates) } } as never);
    const t = new PizZip((await fillCepiciForm('STATUTS_SARL_MIXTE', v)).docx!).file('word/document.xml')!.asText().replace(/<[^>]+>/g, ' ');
    for (const a of associates) expect(t).toContain(a.name);
    for (const name of ['Awa', 'Mariam', 'Serge']) expect(t).toContain(`bien ${name}`);
  });
});
