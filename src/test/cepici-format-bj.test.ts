import { describe, expect, it } from 'vitest';
import { BENIN_SARL_RULES, BENIN_CREATION_VERSION, beninStatuteData, beninSwornStatementArticle } from '@/one/beninCreation';
import { cepiciFormatCountry, formatFormsForRoute, SARL_NATIONAL_BASIS } from '@/one/cepiciFormat';
import { buildFormatDocument, generateCepiciFormatForms } from '@/one/cepiciFormat.server';
import { formValues } from '@/one/cepiciForms.server';
import { libraryData } from '@/one/libraryPack.server';
import { libraryTemplateAvailable } from '@/one/nationalLaw';
import { makeEngineContext } from '@/one/engineContext.server';
import { sha256Hex } from '@/one/hash';
import type { Business, RecordItem } from '@/one/types';

const business: Business = { id: 'test-business', name: 'TEST Bénin', legalForm: 'SARLU', country: 'BJ', city: 'Porto-Novo', activity: 'Conseil', status: 'DRAFT', role: 'OWNER' };
const record: RecordItem = { id: 'test-record', businessId: business.id, kind: 'formalizations', title: 'TEST sans valeur officielle', status: 'DRAFT', createdAt: '', updatedAt: '', data: { companyName: 'TEST Bénin', legalForm: 'SARLU', manager: 'TEST gérant', activity: 'Conseil', address: 'TEST siège', city: 'Porto-Novo', capital: '100000', contributionType: 'numeraire', circuit: 'ssp' } };
const values = formValues(business, record);

describe('Bénin — exceptions nationales vérifiées', () => {
  it('autorise les statuts SARL privés, sans appliquer le dépôt notarial par défaut', () => {
    expect(cepiciFormatCountry('BJ')).toBe(true);
    expect(SARL_NATIONAL_BASIS['BJ']?.privateDeed).not.toBeNull();
    expect(BENIN_SARL_RULES.privateStatutes).toBe(true);
  });
  it('ne fixe pas un capital minimum OHADA de 1 million au Bénin', () => {
    expect(BENIN_SARL_RULES.minimumCapital).toBeNull();
    expect(beninStatuteData(values)?.declaredCapital).toBe('100 000 F CFA');
  });
  it('exige le reçu réel et ne le remplace pas par une DSV générée', async () => {
    expect(BENIN_SARL_RULES.depositReceiptRequired).toBe(true);
    expect(formatFormsForRoute('SARLU_SSP_NUMERAIRE', 'BJ')).not.toContain('DSV');
    expect(await buildFormatDocument('DSV', values, 'BJ')).toBeNull();
    expect(libraryTemplateAvailable('09_DSV_PROJET_NON_NOTARIE', 'BJ')).toBe(false);
  });
  it('laisse la déclaration de conformité non vérifiée en attente', () => {
    expect(libraryTemplateAvailable('14_DRC_PROJET_SOUS_VALIDATION', 'BJ')).toBe(false);
    expect(libraryTemplateAvailable('14_DRC_PROJET_SOUS_VALIDATION', 'CI')).toBe(true);
  });
  it('ne transforme pas le gérant en associé et ne prétend pas que les fonds ont été versés', () => {
    const d = beninStatuteData(values);
    expect(d?.proposedManager).toBe('TEST gérant');
    expect(d?.shareholderIdentity).toBeUndefined();
    expect(d?.paidCapital).toBeUndefined();
    expect(d?.depositReference).toBeUndefined();
    expect(d?.nominalShareValue).toBeUndefined();
    const legacy = libraryData(business, record, 'TEST préparateur');
    expect(legacy.associes).toEqual([]);
    expect(legacy.associe_unique).toEqual({});
  });
  it('sépare article 45 (EI) et 47 (personne morale) de l’AUDCG', () => {
    expect(beninSwornStatementArticle('EI')).toBe(45);
    expect(beninSwornStatementArticle('SARL')).toBe(47);
  });
  it('versionne les nouveaux inputs béninois sans changer les autres pays', async () => {
    const ctx = makeEngineContext({} as never, { id: 'test', name: 'TEST', email: 'test@example.com' });
    const data = { companyName: 'TEST' };
    const base = { country: 'BJ', legalForm: business.legalForm, title: 'TEST', data: [['companyName', 'TEST']] };
    expect(await ctx.dossierInputHash(business, 'TEST', data)).toBe(await sha256Hex(JSON.stringify({ ...base, nationalModelVersion: BENIN_CREATION_VERSION })));
    expect(await ctx.dossierInputHash({ ...business, country: 'SN' }, 'TEST', data)).toBe(await sha256Hex(JSON.stringify({ ...base, country: 'SN' })));
  });
  it('archive une paire Word/PDF pour chaque modèle, sans fabriquer de preuve', async () => {
    const saved: { category: string; name: string; checksum: string }[] = [];
    const uploaded: Uint8Array[] = [];
    const db = {
      storage: { from: () => ({ upload: async (_path: string, bytes: Uint8Array) => { uploaded.push(bytes); return { error: null }; } }) },
      from: () => ({ insert: async (row: { category: string; name: string; checksum: string }) => { saved.push(row); return { error: null }; } }),
    };
    const ids = await generateCepiciFormatForms(db as never, business, record);
    expect(ids).toHaveLength(8);
    expect(saved.filter(row => row.name.endsWith('.docx'))).toHaveLength(4);
    expect(saved.filter(row => row.name.endsWith('.pdf'))).toHaveLength(4);
    expect(saved.every(row => row.category === 'Formalisation')).toBe(true);
    expect(saved.every(row => /^[a-f0-9]{64}$/.test(row.checksum))).toBe(true);
    expect(uploaded).toHaveLength(8);
  });
});