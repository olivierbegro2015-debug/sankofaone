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
    expect(journeyDetails('NG')[4]!.sub).toBe('Certificat de constitution · TIN'); // national term translated for French readers
    for (const d of journeyDetails('KE')) expect(d.sub).not.toMatch(/[()]/);
  });
  it('follows each national procedure (V5.1 lot 2)', () => {
    // Morocco: companies are created through the regional investment centres; OMPIC only issues the name certificate, first.
    expect(journeyDetails('MA')[3]!.sub).toBe('dépôt · CRI');
    expect(journeyDetails('MA')[2]!.sub).toBe('préparation : Certificat négatif OMPIC · Statuts');
    // Post-registration publication stays at the end (Tunisia JORT), with the national tax identifier.
    expect(journeyDetails('TN')[4]!.sub).toBe('Extrait du Registre national des entreprises · Publication au JORT · Matricule fiscal');
    // OHADA outside Côte d'Ivoire: AUDCG identity piece, statutes and proof of seat, RCCM and the national tax id.
    expect(journeyDetails('SN').map(d => d.sub)).toEqual(['quelques choix', 'CNI ou passeport', 'statuts et justificatif du siège', 'dépôt · APIX', 'RCCM et NINEA']);
    expect(journeyDetails('TG')[3]!.sub).toBe('dépôt · CFE');
    // Côte d'Ivoire is unchanged.
    expect(journeyDetails('CI').map(d => d.sub)).toEqual(['quelques choix', 'CNI ou passeport', 'statuts et bail préparés', 'dépôt · CEPICI', 'RCCM, IDU, avis de constitution']);
  });
});
