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
