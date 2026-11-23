// Documents de création au format CEPICI hors Côte d'Ivoire (lot A, Sénégal d'abord).
import { describe, expect, it } from 'vitest';
import PizZip from 'pizzip';
import type { Business, RecordItem } from '@/one/types';
import { CEPICI_FORMAT_COUNTRIES, cepiciFormatCountry, formatFormsForRoute, localizeFormParagraph } from '@/one/cepiciFormat';
import { NATIONAL_LAW } from '@/one/nationalLaw';
import { buildFormatDocument } from '@/one/cepiciFormat.server';
import { formValues } from '@/one/cepiciForms.server';

const business = (form: string): Business => ({ id: 'b', name: 'Teranga Conseil', legalForm: form, country: 'SN', activity: 'Conseil', city: 'Thiès', status: 'ACTIVE', role: 'OWNER' });
const record = (form: string, data: Record<string, string> = {}): RecordItem => ({
  id: 'r', businessId: 'b', kind: 'formalizations', title: 'Création', status: 'DRAFT', createdAt: '', updatedAt: '',
  data: { legalForm: form, companyName: 'Teranga Conseil', activity: 'Conseil en gestion', city: 'Thiès', address: 'Quartier Escale, Thiès', capital: '1000000', contributionType: 'numeraire', circuit: 'ssp', idSurname: 'DIOP', idGivenNames: 'Awa', ...data },
});
const text = (docx: Uint8Array) => {
  const zip = new PizZip(docx);
  return Object.keys(zip.files).filter(f => /^word\/(document|header\d*|footer\d*)\.xml$/.test(f)).map(f => zip.file(f)!.asText().replace(/<w:p[ >]/g, '\n$&').replace(/<[^>]+>/g, '')).join('\n');
};
const IVORIAN = /ivoir|C[ôo]te d.Ivoire|C[ÔO]TE D.IVOIRE|CEPICI|Abidjan|ABIDJAN|Ordonnance N° 2014|2014-161|CNPS/i;

describe('pays au format CEPICI', () => {
  it('le Sénégal est ouvert, la Côte d’Ivoire garde ses formulaires officiels, un pays hors OHADA est exclu', () => {
    expect(cepiciFormatCountry('SN')).toBe(true);
    expect(cepiciFormatCountry('CI')).toBe(false);
    expect(cepiciFormatCountry('NG')).toBe(false);
  });
  it('chaque pays ouvert est en FCFA tant que les montants des statuts types sont écrits en francs CFA', () => {
    for (const c of CEPICI_FORMAT_COUNTRIES) expect(NATIONAL_LAW[c]?.currency).toBe('FCFA');
  });
  it('sans texte national vérifié, pas de déclaration de souscription sans notaire (art. 314 AUSCGIE)', () => {
    expect(formatFormsForRoute('SARLU_SSP_NUMERAIRE', 'SN')).not.toContain('DSV');
  });
  it('les procès-verbaux de dépôt du greffe d’Abidjan ne sont jamais repris', () => {
    expect(formatFormsForRoute('SARL_SSP_NUMERAIRE', 'SN')).not.toContain('PV_DEPOT_SSP');
    expect(formatFormsForRoute('SARL_SSP_NUMERAIRE', 'SN')).toEqual(['FICHE_PM', 'DSH_OHADA', 'LISTE_DIRIGEANT', 'STATUTS_SARL_NUMERAIRE']);
    expect(formatFormsForRoute('EI', 'SN')).toEqual(['FICHE_PP', 'DSH_OHADA']);
  });
  it('la Côte d’Ivoire garde le texte CEPICI mot pour mot', () => {
    const t = 'SOCIETE « ...», AYANT SON SIEGE SOCIAL A ABIDJAN';
    expect(localizeFormParagraph(t, 'CI')).toBe(t);
  });
});

describe('documents produits pour le Sénégal', () => {
  const cases: [string, string, Record<string, string>][] = [['SARL', 'SARL_SSP_NUMERAIRE', {}], ['SARLU', 'SARLU_SSP_NUMERAIRE', {}], ['SARL', 'SARL_SSP_NATURE', { contributionType: 'nature' }], ['EI', 'EI', {}]];
  for (const [form, route, extra] of cases) {
    it(`${route} : aucune mention ivoirienne, données du dossier reprises, pas de logo`, async () => {
      const v = formValues(business(form), record(form, extra));
      for (const key of formatFormsForRoute(route, 'SN')) {
        const doc = await buildFormatDocument(key, v, 'SN');
        expect(doc, key).not.toBeNull();
        const t = text(doc!.docx);
        expect(t, key).not.toMatch(IVORIAN);
        expect(Object.keys(new PizZip(doc!.docx).files).some(f => f.startsWith('word/media/')), key).toBe(false);
        expect(doc!.pdf.length, key).toBeGreaterThan(500);
        if (key.startsWith('STATUTS')) { expect(t).toContain('Sénégal'); expect(t).toContain('Teranga Conseil'); expect(t).toContain('au rang des minutes d’un notaire'); }
        if (key === 'DSH_OHADA') { expect(t).toContain('article 47'); expect(t).toContain('DIOP'); expect(t).toContain('Fait à Thiès'); }
        if (key === 'LISTE_DIRIGEANT') expect(t).toContain('SIEGE SOCIAL A THIÈS');
        if (key === 'DSV') { expect(t).toContain('Art 314'); expect(t).toContain('Conseil en gestion'); }
      }
    });
  }
  it('une valeur absente du dossier reste en pointillés, rien n’est inventé', async () => {
    const v = formValues(business('SARL'), record('SARL', { address: '' }));
    const t = text((await buildFormatDocument('FICHE_PM', v, 'SN'))!.docx);
    expect(t).toMatch(/Adresse personnelle : …/);
    expect(t).toMatch(/Nom commercial : …/);
  });
});

describe('Togo (décret n° 2014-119/PR)', () => {
  it('statuts sans dépôt chez le notaire et déclaration de souscription des fondateurs, citant le décret togolais', async () => {
    expect(cepiciFormatCountry('TG')).toBe(true);
    expect(formatFormsForRoute('SARL_SSP_NUMERAIRE', 'TG')).toEqual(['FICHE_PM', 'DSH_OHADA', 'LISTE_DIRIGEANT', 'DSV', 'STATUTS_SARL_NUMERAIRE']);
    const b = { ...business('SARL'), country: 'TG', city: 'Lomé' };
    const v = formValues(b, record('SARL', { city: 'Lomé', address: 'Tokoin, Lomé' }));
    const dsv = text((await buildFormatDocument('DSV', v, 'TG'))!.docx);
    expect(dsv).toContain('Décret n° 2014-119/PR');
    expect(dsv).toMatch(/au\s+Togo/);
    expect(dsv).not.toMatch(IVORIAN);
    const st = text((await buildFormatDocument('STATUTS_SARL_NUMERAIRE', v, 'TG'))!.docx);
    expect(st).not.toContain('au rang des minutes d’un notaire');
    expect(st).toContain('République togolaise');
    expect(st).not.toMatch(IVORIAN);
  });
});
