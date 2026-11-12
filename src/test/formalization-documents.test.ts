import { describe, expect, it } from 'vitest';
import PizZip from 'pizzip';
import { PDFDocument } from 'pdf-lib';
import { LIBRARY_ROUTES, TEMPLATE_TITLES, templateTitle } from '@/one/cepiciLibrary';
import { LIBRARY_TEMPLATES } from '@/one/libraryTemplates.server';
import { fillDocx, fromBase64, libraryData } from '@/one/libraryPack.server';
import { libraryTemplateAvailable } from '@/one/nationalLaw';
import { localizeDocx } from '@/one/nationalLaw.server';
import { GLOBAL_LAW } from '@/one/globalLaw';
import { buildGlobalActs } from '@/one/globalPack.server';
import { docxToPdf } from '@/one/docxPdf.server';
import { declaredEntries, pdfText } from '@/one/documents.server';
import { COUNTRIES } from '@/one/countries';
import type { Business, RecordItem } from '@/one/types';

const OHADA = COUNTRIES.filter(c => c.ohada).map(c => c.code);
const docText = (bytes: Uint8Array) => { const z = new PizZip(bytes); return Object.keys(z.files).filter(f => /^word\/(document|header\d*|footer\d*)\.xml$/.test(f)).map(f => z.file(f)!.asText()).join('').replace(/<[^>]+>/g, ''); };
const BAD = /undefined|NaN|\[object Object\]|\{\{|\}\}/;

const full = {
  companyName: 'Atelier Awa', legalForm: 'SARLU', activity: 'Couture et vente de pagnes', address: 'Cocody Angré, rue des Jardins', city: 'Abidjan', capital: '1000000', manager: 'Awa Koné',
  idGivenNames: 'Awa', idSurname: 'Koné', idBirthDate: '1990-04-12', idNationality: 'Ivoirienne', seatCommune: 'Cocody', seatQuartier: 'Angré', seatStreet: 'Rue des Jardins', seatLot: '12', seatIlot: '4', seatLandmark: 'Pharmacie',
  hasLandlord: 'oui', lessorName: 'Koffi Yao', lessorAddress: 'Abidjan', leaseStart: '2026-12-01', leaseDurationMonths: '24', monthlyRent: '150000', leaseDeposit: '300000', premisesArea: '40',
};
const business = (country: string, legalForm: string): Business => ({ id: 'b1', name: 'Atelier Awa', legalForm, activity: 'Couture', city: 'Abidjan', country, role: 'OWNER' } as unknown as Business);
const record = (legalForm: string): RecordItem => ({ id: 'r1', kind: 'formalizations', title: 'Création · Atelier Awa', status: 'IN_REVIEW', data: { ...full, legalForm } } as unknown as RecordItem);

describe('every creation document, form and country', () => {
  it('every Word model has a readable French title', () => {
    for (const stem of Object.keys(LIBRARY_TEMPLATES)) {
      expect(TEMPLATE_TITLES[stem], stem).toBeTruthy();
      expect(templateTitle(stem)).not.toMatch(/_/);
    }
  });

  it('fills every private model of every route in every OHADA state without leftover tags', () => {
    const problems: string[] = [];
    for (const [route, spec] of Object.entries(LIBRARY_ROUTES)) {
      const form = route.split('_')[0]!;
      for (const code of OHADA) for (const stem of spec.private ?? []) {
        const b64 = LIBRARY_TEMPLATES[stem];
        if (!b64) { problems.push(`${route}: missing template ${stem}`); continue; }
        if (!libraryTemplateAvailable(stem, code)) continue;
        const local = localizeDocx(fromBase64(b64), code);
        if (local.residual.length) continue;
        const { content } = fillDocx(local.content, libraryData(business(code, form), record(form), 'Équipe Legalis Africa'));
        const t = docText(content);
        if (BAD.test(t)) problems.push(`${code} ${route} ${stem}: ${t.match(BAD)![0]}`);
        if (code !== 'CI' && /ivoir|CEPICI/i.test(t)) problems.push(`${code} ${stem}: Ivorian reference`);
      }
    }
    expect(problems).toEqual([]);
  }, 300_000);

  it('converts every Ivorian creation draft to a valid PDF', async () => {
    const stems = [...new Set(Object.values(LIBRARY_ROUTES).flatMap(r => r.private ?? []))].filter(s => LIBRARY_TEMPLATES[s]);
    for (const stem of stems) {
      const { content } = fillDocx(fromBase64(LIBRARY_TEMPLATES[stem]!), libraryData(business('CI', 'SARLU'), record('SARLU'), 'Équipe'));
      const pdf = await PDFDocument.load(await docxToPdf(content, templateTitle(stem)));
      expect(pdf.getPageCount(), stem).toBeGreaterThan(0);
    }
  }, 300_000);

  it('builds company and sole-trader acts in every non-OHADA country with verified law', async () => {
    for (const code of Object.keys(GLOBAL_LAW)) for (const soleTrader of [false, true]) {
      const acts = await buildGlobalActs(code, { company: 'Atelier Awa', activity: 'Tailoring', address: '12 Main Street', city: 'Capital', capital: '1000000', manager: 'Awa Kone', soleTrader, preparedBy: 'Team' });
      expect(acts.length, code).toBeGreaterThan(0);
      for (const a of acts) {
        expect(a.text, `${code} ${a.key}`).not.toMatch(BAD);
        expect((await PDFDocument.load(await docxToPdf(a.docx, a.title))).getPageCount()).toBeGreaterThan(0);
      }
    }
  }, 300_000);

  it('the creation summary PDF shows only useful client details, never technical fields', () => {
    const rows = declaredEntries({ ...full, identityDocumentId: 'uuid-1', seatPlanInputHash: 'abc', reviewedBy: 'staff', reviewNote: 'interne', mandate: true, seatPlanAt: '2026-11-12', seatLocationSource: 'GPS' }, 'XOF');
    const labels = rows.map(r => r[0]);
    expect(labels).toContain('Dénomination sociale');
    expect(labels).toContain('Commune du siège');
    expect(labels.join(' ')).not.toMatch(/Document Id|Hash|Reviewed|Review|Mandate|Seat Plan At|Source/);
    expect(rows.find(r => r[0] === 'Capital social')![1]).toBe('1 000 000 FCFA');
    expect(declaredEntries({ capital: '500000' }, 'GNF')[0]![1]).toBe('500 000 GNF');
  });

  it('never fails on characters the standard PDF font cannot draw', () => {
    expect(pdfText('Awa 🌍 عائشة Ŋgɔ')).not.toMatch(/[^\x20-\x7E\u00A0-\u00FF’‘“”«»€œŒŠšŽžŸ•–—]/u);
    expect(pdfText({ a: 1 })).toBe('');
    expect(pdfText(['Awa', 'Koffi'])).toBe('Awa, Koffi');
  });
});
