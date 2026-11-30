import { describe, expect, it } from 'vitest';
import { COUNTRIES } from '@/one/countries';
import { residualIvorian } from '@/one/nationalLaw';
import { approvalBlocker, contractCanonical, contractState, partnerContract, type ContractRow } from '@/one/partnerContract';
import { renderContractPdf, appendCertificate } from '@/one/partnerContract.server';

const base = { profession: 'avocat', organization: 'Cabinet Test', registrationNumber: 'BAR-123', phone: '+221 77 000 00 00', representative: 'Awa Diop', email: 'awa@example.com' };
const body = (country: string, profession = 'avocat') => partnerContract({ ...base, country, profession }).sections.map(s => s.join(' ')).join(' ');

describe('convention de partenariat', () => {
  it('exists for each of the 54 countries', () => {
    expect(COUNTRIES).toHaveLength(54);
    for (const c of COUNTRIES) expect(partnerContract({ ...base, country: c.code }).sections.length).toBeGreaterThanOrEqual(19);
  });
  it('OHADA states: Uniform Acts + national law of the state, CCJA, mediation act', () => {
    const sn = body('SN');
    expect(partnerContract({ ...base, country: 'SN' }).basis).toBe('OHADA');
    expect(sn).toContain('article 10 du Traité');
    expect(sn).toContain('par le droit de la République du Sénégal');
    expect(sn).toContain('CCJA');
    expect(sn).toContain('Acte uniforme relatif à la médiation');
  });
  it('Ivorian statutes are cited for Côte d’Ivoire only', () => {
    expect(body('CI')).toContain('loi n° 2013-450');
    expect(body('CI')).toContain('loi n° 2013-546');
    for (const c of COUNTRIES.filter(x => x.ohada && x.code !== 'CI')) expect(residualIvorian(body(c.code), c.code)).toEqual([]);
  });
  it('non-OHADA states: national law only, no OHADA reference, English where documents are English', () => {
    const ng = partnerContract({ ...base, country: 'NG' });
    expect(ng.lang).toBe('en'); expect(ng.basis).toBe('NATIONAL');
    expect(body('NG')).toContain('laws of the Partner’s country of practice: Nigeria');
    expect(body('NG')).not.toMatch(/OHADA|CCJA|Acte uniforme/);
    expect(body('MA')).not.toMatch(/OHADA|CCJA|أوهادا/);
  });
  it('follows the official language of each country: Portuguese and Arabic where official', () => {
    for (const k of ['AO', 'CV', 'MZ', 'ST', 'GW']) expect(partnerContract({ ...base, country: k }).lang, k).toBe('pt');
    for (const k of ['MA', 'DZ', 'TN', 'MR', 'EG', 'LY', 'SD', 'SO']) expect(partnerContract({ ...base, country: k }).lang, k).toBe('ar');
    for (const k of ['CI', 'SN', 'TD', 'KM', 'DJ', 'GQ']) expect(partnerContract({ ...base, country: k }).lang, k).toBe('fr');
    expect(partnerContract({ ...base, country: 'NG' }).lang).toBe('en');
  });
  it('Guinea-Bissau (OHADA, Portuguese): Uniform Acts, Bissau-Guinean law, CCJA, mediation act', () => {
    const gw = partnerContract({ ...base, country: 'GW' });
    expect(gw.basis).toBe('OHADA');
    expect(body('GW')).toContain('artigo 10.º do Tratado');
    expect(body('GW')).toContain('pelo direito da República da Guiné-Bissau');
    expect(body('GW')).toContain('Ato Uniforme relativo à Mediação');
    expect(body('GW')).toContain('TCJA');
    expect(body('GW')).toContain('redigida em português, língua que faz fé');
  });
  it('other Lusophone states: national law only, no OHADA reference', () => {
    for (const k of ['AO', 'CV', 'MZ', 'ST']) { expect(partnerContract({ ...base, country: k }).basis).toBe('NATIONAL'); expect(body(k), k).not.toMatch(/OHADA|TCJA|Ato Uniforme/); }
    expect(body('AO')).toContain('direito do Estado de exercício do Parceiro: Angola');
  });
  it('Arabic states: national law only, Arabic authoritative, same 10 % booking fee', () => {
    const eg = body('EG');
    expect(eg).toContain('لقانون دولة ممارسة الشريك، وهي مصر');
    expect(eg).toContain('حُررت هذه الاتفاقية باللغة العربية، وهي اللغة المعتمدة');
    expect(eg).toContain('10 % من السعر');
    expect(eg).not.toMatch(/OHADA|CCJA|أوهادا|ivoirien|2013-450/);
    expect(partnerContract({ ...base, country: 'EG' }).sections).toHaveLength(partnerContract({ ...base, country: 'CI' }).sections.length);
    expect(partnerContract({ ...base, country: 'AO' }).sections).toHaveLength(partnerContract({ ...base, country: 'CI' }).sections.length);
  });
  it('GUDE-PME gets its own public-service clause', () => {
    expect(body('CI', 'gude_pme')).toContain('missions de service public');
    expect(body('CI', 'gude_pme')).toContain('jamais comme agissant au nom du GUDE-PME');
  });
  it('a public administration keeps every public prerogative, in each official language', () => {
    expect(body('NE', 'administration')).toContain('aucune prérogative de puissance publique');
    expect(body('NE', 'administration')).toContain('acte écrit de l’autorité compétente');
    expect(body('ST', 'administration')).toContain('prerrogativa de poder público');
    expect(body('LY', 'administration')).toContain('صلاحيات السلطة العامة');
    expect(body('SD', 'administration')).not.toContain('administration');
  });
  it('the booking fee written in the agreement is 10 %', () => expect(body('CI')).toContain('10 % du prix'));
  it('travel agencies: Sankofa never collects ticket payments', () => expect(body('CI', 'agence_voyage')).toContain('n’encaisse aucun paiement de billet'));
  it('any change in the application text gives a different agreement', () => {
    const a = contractCanonical(partnerContract({ ...base, country: 'CI' }));
    expect(contractCanonical(partnerContract({ ...base, country: 'CI', organization: 'Autre cabinet' }))).not.toBe(a);
    expect(contractCanonical(partnerContract({ ...base, country: 'CI' }))).toBe(a);
  });
});

const row = (id: string, kind: ContractRow['kind'], parent: string | null, fp = 'f1', at = '2026-11-14T10:00:00Z'): ContractRow => ({ id, kind, parent_id: parent, fingerprint: fp, created_at: at, signed_at: kind === 'DRAFT' ? null : at, signer_name: kind === 'DRAFT' ? null : 'X' });

describe('état de la convention', () => {
  it('draft → signed → countersigned', () => {
    expect(contractState([], 'f1', false).status).toBe('NONE');
    expect(contractState([row('d', 'DRAFT', null)], 'f1', false).status).toBe('TO_SIGN');
    expect(contractState([row('d', 'DRAFT', null), row('s', 'PARTNER_SIGNED', 'd')], 'f1', false).status).toBe('SIGNED');
    expect(contractState([row('d', 'DRAFT', null), row('s', 'PARTNER_SIGNED', 'd'), row('c', 'COUNTERSIGNED', 's')], 'f1', false).status).toBe('COUNTERSIGNED');
  });
  it('a changed application needs a new signature', () => {
    expect(contractState([row('d', 'DRAFT', null), row('s', 'PARTNER_SIGNED', 'd')], 'f2', false).status).toBe('NONE');
  });
  it('an active partner keeps its countersigned agreement', () => {
    expect(contractState([row('d', 'DRAFT', null), row('s', 'PARTNER_SIGNED', 'd'), row('c', 'COUNTERSIGNED', 's')], 'f2', true).status).toBe('COUNTERSIGNED');
  });
  it('activation is refused until the partner has signed', () => {
    expect(approvalBlocker({ status: 'TO_SIGN' })).not.toBeNull();
    expect(approvalBlocker({ status: 'SIGNED' })).toBeNull();
  });
});

describe('PDF de la convention', () => {
  it('renders, then a certificate page is appended', async () => {
    const c = partnerContract({ ...base, country: 'CI' });
    const pdf = await renderContractPdf(c, new Date('2026-11-14T00:00:00Z'));
    expect(String.fromCharCode(...pdf.slice(0, 5))).toBe('%PDF-');
    const signed = await appendCertificate(pdf, { lang: 'fr', title: c.title, originalChecksum: 'a'.repeat(64), role: 'LEGALIS', signerName: 'Olivier BEGRO', signerEmail: 'o@example.com', signerId: '00000000-0000', organization: 'Cabinet Test', at: '2026-11-14T00:00:00Z', legalLine: 'x' });
    expect(signed.length).toBeGreaterThan(pdf.length);
  });
  it('renders the Portuguese and Arabic agreements and their certificates', async () => { // PDF rendering of two agreements: slower when the whole suite runs in parallel.
    for (const country of ['AO', 'EG']) {
      const c = partnerContract({ ...base, country });
      const pdf = await renderContractPdf(c, new Date('2026-11-15T00:00:00Z'));
      expect(String.fromCharCode(...pdf.slice(0, 5))).toBe('%PDF-');
      const signed = await appendCertificate(pdf, { lang: c.lang, title: c.title, originalChecksum: 'b'.repeat(64), role: 'PARTNER', signerName: 'Awa Diop', signerEmail: 'awa@example.com', signerId: '00000000-0000', organization: 'Cabinet Test', at: '2026-11-15T00:00:00Z', legalLine: 'x' });
      expect(signed.length).toBeGreaterThan(pdf.length);
    }
  }, 20_000);
});
