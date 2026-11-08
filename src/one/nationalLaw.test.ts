import { describe, expect, it } from 'vitest';
import PizZip from 'pizzip';
import { NATIONAL_LAW, WITHHELD, autoActsCountry, contractAvailable, localizeLegalText, residualIvorian } from './nationalLaw';
import { localizeDocx, localizeXml } from './nationalLaw.server';
import { LIBRARY_TEMPLATES } from './libraryTemplates.server';
import { OSC_TEMPLATES } from './oscTemplates.server';
import { CONTRACT_BODIES } from './contractTemplates.server';
import { CONTRACT_CATALOG } from './contractCatalog.data';
import { buildContractDocx } from './contractLibrary.server';
import { fromBase64 } from './libraryPack.server';
import { oscCategoryOffered, oscErrors } from './osc';
import { COUNTRIES } from './countries';

const docText = (bytes: Uint8Array) => { const z = new PizZip(bytes); return Object.keys(z.files).filter(f => /^word\/(document|header\d*|footer\d*)\.xml$/.test(f)).map(f => z.file(f)!.asText()).join('').replace(/<[^>]+>/g, ''); };

describe('automatic legal acts in every OHADA country', () => {
  it('covers exactly the 17 OHADA member states', () => {
    expect(COUNTRIES.filter(c => autoActsCountry(c.code)).length).toBe(17);
    expect(autoActsCountry('GH')).toBe(false);
  });
  it('rewrites national references without touching OHADA', () => {
    expect(localizeLegalText('AUDCG OHADA 2010 et droit ivoirien des obligations', 'SN')).toBe('AUDCG OHADA 2010 et droit sénégalais des obligations');
    expect(localizeLegalText('établir en Côte d’Ivoire un succursale', 'SN')).toBe('établir au Sénégal un succursale');
    expect(localizeLegalText('juridictions ivoiriennes', 'BF')).toBe('juridictions burkinabè');
    expect(localizeLegalText('formalités RCCM/CEPICI', 'SN')).toBe('formalités RCCM/APIX');
    expect(localizeLegalText('Capital : 1 000 000 FCFA', 'GN')).toBe('Capital : 1 000 000 GNF');
    expect(localizeLegalText('Loi ivoirienne n° 2015-532, ordonnance n° 2021-902, conventions collectives', 'CM')).toBe('Code du travail camerounais, conventions collectives');
    expect(localizeLegalText('droit ivoirien', 'CI')).toBe('droit ivoirien');
  });
  it('withholds the models resting on Ivorian-only rules', () => {
    expect(contractAvailable('RH02', 'SN')).toBe(false);
    expect(contractAvailable('RH01', 'SN')).toBe(true);
    expect(contractAvailable('DIG08', 'CD')).toBe(false);
    expect(contractAvailable('DIG08', 'SN')).toBe(true);
    expect(contractAvailable('COM01', 'GH')).toBe(false);
    expect(() => buildContractDocx(CONTRACT_CATALOG.find(c => c.id === 'RH02')!, { values: {}, features: {} }, 'SN')).toThrow(/NATIONAL_ADAPTATION_UNAVAILABLE/);
  });
  it('the withheld lists match what really stays Ivorian in the Word models', () => {
    for (const code of ['SN', 'CD']) {
      const ctr = Object.entries(CONTRACT_BODIES).filter(([, x]) => residualIvorian(localizeXml(x, code).text, code).length).map(([k]) => k).sort();
      expect(ctr).toEqual(CONTRACT_CATALOG.map(c => c.id).filter(id => !contractAvailable(id, code)).sort());
      const lib = Object.entries(LIBRARY_TEMPLATES).filter(([, b]) => localizeDocx(fromBase64(b), code).residual.length).map(([k]) => k);
      expect(lib).toEqual([...WITHHELD.library]);
      const osc = Object.entries(OSC_TEMPLATES).filter(([, t]) => localizeDocx(fromBase64(t.b64), code).residual.length).map(([k]) => k).sort();
      expect(osc).toEqual([...WITHHELD.osc].sort());
    }
  }, 120_000);
  it('a generated Senegalese contract cites Senegalese law and no Ivorian law', () => {
    const { content } = buildContractDocx(CONTRACT_CATALOG.find(c => c.id === 'COM01')!, { values: {}, features: {} }, 'SN');
    const t = docText(content);
    expect(t).toMatch(/droit sénégalais/);
    expect(t).toMatch(/OHADA/);
    expect(t).not.toMatch(/ivoir|Côte d.Ivoire|CÔTE D.IVOIRE/i);
  });
  it('every OHADA country has its one-stop shop and currency', () => {
    for (const c of COUNTRIES.filter(x => x.ohada)) expect(NATIONAL_LAW[c.code]?.authority).toBeTruthy();
    expect(NATIONAL_LAW['KM']!.currency).toBe('KMF');
  });
});

describe('association rules outside Côte d’Ivoire', () => {
  it('foundations stay Ivorian; Ivorian numeric thresholds do not apply elsewhere', () => {
    expect(oscCategoryOffered('fondation_rup', 'SN')).toBe(false);
    expect(oscCategoryOffered('association', 'SN')).toBe(true);
    const base = { categorie_osc: 'association' as const, denomination: 'A', objet: 'B', adresse_siege: 'C', adresse_postale: 'D', telephone: '1', email: 'a@b.sn', date_agc: '2026-11-01', fondateurs: [{ nom: 'X' }], dirigeants: [{ nom: 'Y' }] };
    expect(oscErrors({ ...base, pays: 'SN' })).toEqual([]);
    expect(oscErrors({ ...base, pays: 'CI' }).length).toBeGreaterThan(0);
  });
});
