import { afterEach, describe, expect, it } from 'vitest';
import PizZip from 'pizzip';
import { inflateSync } from 'zlib';
import { COUNTRIES } from './countries';
import { GLOBAL_LAW, GLOBAL_LAW_PENDING, globalActsCountry } from './globalLaw';
import { buildGlobalActs } from './globalPack.server';
import { docxToPdf } from './docxPdf.server';
import { setAppLang } from './appI18n';
import { journeyDetails } from './countryJourney';

const docText = (docx: Uint8Array) => new PizZip(docx).file('word/document.xml')!.asText().replace(/<[^>]+>/g, ' ');
/** PDF bytes with every compressed object stream inflated (pdf-lib stores font dictionaries in object streams). */
const pdfText = (pdf: Uint8Array) => {
  const buf = Buffer.from(pdf); const s = buf.toString('latin1'); let out = s;
  for (const m of s.matchAll(/stream\r?\n/g)) { const st = m.index! + m[0].length; try { out += inflateSync(buf.subarray(st, s.indexOf('endstream', st))).toString('latin1'); } catch { /* not deflated */ } }
  return out;
};
const nonOhada = COUNTRIES.filter(c => !c.ohada).map(c => c.code);

describe('automatic acts outside OHADA', () => {
  afterEach(() => setAppLang('fr'));

  it('covers all 37 non-OHADA countries with sourced national rules', () => {
    expect(nonOhada).toHaveLength(37);
    for (const code of nonOhada) expect(globalActsCountry(code), code).toBe(true);
    expect(Object.keys(GLOBAL_LAW_PENDING)).toHaveLength(0);
    expect(Object.keys(GLOBAL_LAW)).toHaveLength(37);
    for (const code of Object.keys(GLOBAL_LAW)) expect(COUNTRIES.find(c => c.code === code)?.ohada, code).toBe(false);
    for (const l of Object.values(GLOBAL_LAW)) { expect(l.lawSource).toMatch(/^https?:\/\//); expect(l.registrySource).toMatch(/^https?:\/\//); }
  });

  it('never generates outside its scope (OHADA states use the OHADA pack)', async () => {
    for (const code of ['CI', 'SN', 'XX']) {
      expect(globalActsCountry(code)).toBe(false);
      await expect(buildGlobalActs(code, {})).rejects.toThrow('NATIONAL_ADAPTATION_UNAVAILABLE');
    }
  });

  it('produces constitution, appointment and filing memo citing only the national law, marked for local lawyer review', async () => {
    for (const code of Object.keys(GLOBAL_LAW)) {
      const l = GLOBAL_LAW[code]!;
      const acts = await buildGlobalActs(code, { company: 'Kente Services', activity: 'Conseil', address: '12 rue A', city: 'Capitale', capital: '100000', manager: 'Ama Mensah' });
      expect(acts.map(a => a.key), code).toEqual(['CONSTITUTION', 'RESOLUTION', 'MEMO']);
      const all = acts.map(a => docText(a.docx)).join(' ');
      expect(all, code).toContain(l.law.split(' ')[0]!);
      expect(all, code).toContain(l.registry.split(' ')[0]!);
      expect(all, code).toMatch(/juriste local|locally qualified lawyer|jurista local|محامٍ محلي/);
      expect(all, code).not.toMatch(/ivoir|OHADA|CEPICI|FCFA|Acte uniforme/i);
      expect(all, code).toContain(COUNTRIES.find(c => c.code === code)!.currency);
    }
  }, 30_000);

  it('writes Ghana acts in English with the Companies Act 2019 and Mozambique in Portuguese', async () => {
    const gh = await buildGlobalActs('GH', { company: 'Kente Ltd' });
    expect(gh[0]!.title).toBe('Constitution');
    expect(gh[0]!.text).toContain('Companies Act, 2019 (Act 992)');
    expect(gh[0]!.text).toContain('Office of the Registrar of Companies');
    const mz = await buildGlobalActs('MZ', { company: 'Machamba Lda' });
    expect(mz[0]!.title).toBe('Contrato de sociedade');
    expect(mz[0]!.text).toContain('Decreto-Lei n.º 1/2022');
    expect(mz[0]!.text).toContain('MZN');
  });

  it('uses the verified minimum number of directors only where verified (Zambia: 2)', async () => {
    expect((await buildGlobalActs('ZM', {}))[0]!.text).toContain('at least 2 director(s)');
    expect((await buildGlobalActs('NA', {}))[0]!.text).not.toMatch(/at least \d+ director/);
  });

  it('gives a sole proprietor a registration declaration instead of a constitution when the regime is verified', async () => {
    expect((await buildGlobalActs('KE', { soleTrader: true })).map(a => a.key)).toEqual(['SOLE', 'MEMO']);
    expect((await buildGlobalActs('ZA', { soleTrader: true })).map(a => a.key)).toEqual(['MEMO']);
  });

  it('writes Egyptian, Libyan and Sudanese acts in Arabic, right to left, with an Arabic PDF', async () => {
    const eg = await buildGlobalActs('EG', { company: 'شركة النيل', manager: 'Ahmed Ali', capital: '50000' });
    expect(eg[0]!.title).toBe('عقد التأسيس');
    expect(eg[0]!.text).toContain('القانون رقم 159 لسنة 1981');
    expect(eg[0]!.text).toContain('EGP');
    expect(new PizZip(eg[0]!.docx).file('word/document.xml')!.asText()).toContain('<w:bidi/>');
    const pdf = await docxToPdf(eg[0]!.docx, eg[0]!.title, 'مشروع غير رسمي');
    expect(pdfText(pdf)).toContain('NotoNaskhArabic');
    expect((await buildGlobalActs('LY', {}))[0]!.text).toContain('القانون رقم 23 لسنة 2010');
    const sd = await buildGlobalActs('SD', {});
    expect(sd[0]!.title).toBe('العقد واللوائح');
    expect(sd[sd.length - 1]!.text).toContain('نقطة يجب تأكيدها');
  });

  it('flags unverified points for São Tomé and Eritrea instead of inventing a reference', async () => {
    const st = await buildGlobalActs('ST', {});
    expect(st[0]!.text).toContain('Direito comercial em vigor');
    expect(st[st.length - 1]!.text).toContain('Ponto a confirmar');
    expect((await buildGlobalActs('ER', {}))[2]!.text).toContain('Point to confirm');
  });

  it('turns every act into a PDF twin', async () => {
    for (const code of ['MA', 'GH', 'AO']) for (const a of await buildGlobalActs(code, { company: 'X' })) {
      const pdf = await docxToPdf(a.docx, a.title);
      expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe('%PDF-');
    }
  });
});

describe('simplified journey follows the chosen language', () => {
  afterEach(() => setAppLang('fr'));
  it('translates national terms (Ghana, Sudan) into French, Portuguese and Arabic', () => {
    setAppLang('fr');
    expect(journeyDetails('GH')[2]!.sub).toContain('Constitution de la société');
    expect(journeyDetails('GH')[4]!.sub).toBe('Certificat de constitution · TIN');
    expect(journeyDetails('SD')[3]!.sub).toContain('Ministère de la Justice');
    setAppLang('pt');
    expect(journeyDetails('GH')[4]!.sub).toBe('Certidão de constituição · TIN');
    setAppLang('ar');
    expect(journeyDetails('SD')[2]!.sub).toContain('عقد التأسيس والنظام الأساسي');
    setAppLang('en');
    expect(journeyDetails('GH')[2]!.sub).toContain('Company constitution');
  });
});

describe('non-OHADA document page header', () => {
  it('names the country instead of the Ivorian library, in the document language', async () => {
    const headerText = (docx: Uint8Array) => new PizZip(docx).file('word/header1.xml')!.asText().replace(/<[^>]+>/g, ' ');
    const gh = await buildGlobalActs('GH', { company: 'Akwaaba Ltd', activity: 'Trade', manager: 'Kofi Mensah', city: 'Accra' } as any);
    expect(headerText(gh[0]!.docx)).toContain('LEGAL LIBRARY • GHANA');
    for (const code of ['GH', 'EG', 'AO', 'KE']) {
      const acts = await buildGlobalActs(code, { company: 'X', activity: 'Y', manager: 'Z', city: 'W' } as any);
      for (const a of acts) {
        const zip = new PizZip(a.docx);
        expect(headerText(a.docx)).not.toMatch(/C[ÔO]TE D.IVOIRE|OHADA/i);
        expect(zip.file('word/footer1.xml')!.asText()).not.toMatch(/PROJET DE MODÈLE/);
      }
    }
  });
});
