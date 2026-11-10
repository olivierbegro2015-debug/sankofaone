import { describe, expect, it } from 'vitest';
import { authorityShort, journeyDetails, receiveDocs } from './countryJourney';

const labels = (c: string) => receiveDocs(c).map(d => d.label);

describe('« À la fin, je reçois » per country', () => {
  it('lists the Ivorian documents, with DFE/NCC and import-export as options', () => {
    const ci = receiveDocs('CI');
    for (const l of ['Mon RCCM', 'Mes statuts', 'Mon contrat de bail enregistré', 'Mon avis de constitution', 'Mon certificat IDU']) expect(ci.map(d => d.label)).toContain(l);
    expect(ci.find(d => d.label === 'Ma DFE et mon NCC')?.option).toBe(true);
    expect(ci.find(d => d.label === 'Mon code import-export')?.option).toBe(true);
  });
  it('keeps Ivorian-only documents out of other countries', () => {
    expect(labels('SN')).not.toContain('Mon certificat IDU');
    expect(labels('SN')).toContain('Mon NINEA');
    expect(labels('NG')).toContain('Certificate of Incorporation');
    expect(labels('NG')).not.toContain('Mon RCCM');
  });
});

describe('creation steps per country', () => {
  it('names the national filing desk without parentheses', () => {
    expect(authorityShort('NG')).toBe('CAC');
    expect(journeyDetails('CI')[3]!.sub).toBe('dépôt · CEPICI');
    expect(journeyDetails('NG')[4]!.sub).toBe('Certificat de constitution'); // national term translated for French readers
    for (const d of journeyDetails('KE')) expect(d.sub).not.toMatch(/[()]/);
  });
});
