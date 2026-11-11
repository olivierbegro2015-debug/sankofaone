import { describe, expect, it } from 'vitest';
import { authorityShort, journeyDetails, receiveDocs } from './countryJourney';
import './v5/homeStrings';
import './v5/strings';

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
    expect(labels('SN')).toContain('NINEA');
    expect(labels('SN')).toContain('Déclaration d’existence');
    expect(labels('NG')).toContain('Certificate of Incorporation');
    expect(labels('NG')).not.toContain('Mon RCCM');
  });
});

describe('creation steps per country', () => {
  it('names the national filing desk without parentheses', () => {
    expect(authorityShort('NG')).toBe('CAC');
    expect(journeyDetails('CI')[3]!.sub).toBe('dépôt · CEPICI');
    expect(journeyDetails('NG')[4]!.sub).toBe('Certificate of Incorporation et TIN'); // official document name kept
    for (const d of journeyDetails('KE')) expect(d.sub).not.toMatch(/[()]/);
  });
  it('uses the verified national formalities for every country', async () => {
    const { FORMALITIES } = await import('./countryFormalities');
    const { COUNTRIES } = await import('./countries');
    const { L } = await import('./appI18n');
    for (const c of COUNTRIES) {
      const f = FORMALITIES[c.code]!;
      expect(f, c.code).toBeDefined();
      expect(journeyDetails(c.code).map(d => d.sub)).toEqual(['quelques choix', L(f.id), L(f.acts), `dépôt · ${L(f.desk)}`, L(f.result)]);
      expect(receiveDocs(c.code).slice(0, -2)).toEqual(f.docs);
      if (c.code !== 'CI') for (const d of receiveDocs(c.code)) expect(d.label, c.code).not.toMatch(/IDU|CEPICI/);
    }
    // Morocco: OMPIC negative certificate first, filing at the regional investment centre.
    expect(journeyDetails('MA')[2]!.sub).toBe('certificat négatif OMPIC et statuts préparés');
    expect(journeyDetails('MA')[3]!.sub).toBe('dépôt · CRI');
    expect(journeyDetails('SN').map(d => d.sub)).toEqual(['quelques choix', 'CNI ou passeport', 'statuts préparés', 'dépôt · BCE de l’APIX', 'RCCM, NINEA, déclaration d’existence']);
    expect(journeyDetails('BF')[1]!.sub).toBe('CNIB ou passeport');
    expect(journeyDetails('CI').map(d => d.sub)).toEqual(['quelques choix', 'CNI ou passeport', 'statuts et bail préparés', 'dépôt · CEPICI', 'RCCM, IDU, avis de constitution']);
  });
  it('translates every verified country term into English, Portuguese, Spanish and Arabic', async () => {
    const { FORMALITIES } = await import('./countryFormalities');
    const { setAppLang, hasCurated } = await import('./appI18n');
    for (const f of Object.values(FORMALITIES)) for (const t of [f.id, f.acts, f.desk, f.result, ...f.docs.flatMap(d => [d.label, d.sub])]) {
      if (!t) continue;
      for (const l of ['en', 'pt', 'es', 'ar'] as const) expect(hasCurated(t, l), `${t} (${l})`).toBe(true);
    }
    setAppLang('en'); expect(journeyDetails('GH')[4]!.sub).toBe('Certificate of Incorporation and TIN');
    setAppLang('ar'); expect(journeyDetails('SN')[1]!.sub).not.toMatch(/[a-zé]{4}/);
    setAppLang('fr');
  });
});
