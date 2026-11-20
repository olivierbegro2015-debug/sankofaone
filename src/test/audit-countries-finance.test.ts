// Audit du 20 nov. 2026 : règles corrigées (pays « information », pays en minuscules, brouillons hors des chiffres réels).
import { describe, expect, it } from 'vitest';
import { formalizationOffered } from '@/one/serviceLevel';
import { journeyDetails, receiveDocs } from '@/one/countryJourney';
import { formality, FORMALITIES } from '@/one/countryFormalities';
import { countryOffer } from '@/one/countryOffer';
import { monthlyRevenue, receivables, treasury } from '@/one/insights';
import type { LedgerEntry, RecordItem } from '@/one/types';

describe('pays « information seulement » : aucun dossier de création préparé', () => {
  it.each(['DZ', 'LY', 'ER', 'SD', 'BW'])('%s : pas de nouveau dossier', c => expect(formalizationOffered(c)).toBe(false));
  it.each(['CI', 'SN', 'CM', 'KE'])('%s : dossier préparé', c => expect(formalizationOffered(c)).toBe(true));
  it('Botswana : la carte de prix ne promet pas de dépôt', () => {
    const fee = countryOffer('BW', 'fr').fee.join(' | ');
    expect(fee).not.toMatch(/Dépôt et suivi/);
    expect(countryOffer('SN', 'fr').fee.join(' | ')).toMatch(/Dépôt et suivi/);
  });
});

describe('codes pays en minuscules : jamais les documents ivoiriens', () => {
  it('« sn » donne la liste du Sénégal, pas celle de la Côte d’Ivoire', () => {
    expect(receiveDocs('sn')).toEqual(receiveDocs('SN'));
    expect(receiveDocs('sn').map(d => d.label).join(' ')).not.toMatch(/IDU|DFE/);
    expect(journeyDetails('ke')).toEqual(journeyDetails('KE'));
  });
  it('code inconnu : document neutre, jamais la Côte d’Ivoire', () => {
    expect(formality('ZZ')).not.toBe(FORMALITIES['CI']);
    expect(receiveDocs('ZZ').map(d => d.label).join(' ')).not.toMatch(/IDU|DFE|CEPICI/);
  });
});

const inv = (status: string, amount: number): RecordItem => ({ id: status + amount, kind: 'invoices', title: 'F', status, data: { amount }, createdAt: new Date().toISOString() } as unknown as RecordItem);
const entry = (status: LedgerEntry['status'], cash: number): LedgerEntry => ({ id: status, businessId: 'b', label: 'x', date: new Date().toISOString().slice(0, 10), documentId: 'd', status, createdAt: '', lines: [{ account: '521', debit: cash, credit: 0 }, { account: '701', debit: 0, credit: cash }] } as unknown as LedgerEntry);

describe('tableau de bord : un brouillon ne compte jamais comme un vrai chiffre', () => {
  it('facture brouillon de 100 000 FCFA : ni chiffre d’affaires ni créance ; facture validée de 50 000 : comptée', () => {
    const recs = [inv('DRAFT', 100_000), inv('APPROVED', 50_000)];
    expect(monthlyRevenue(recs).at(-1)!.total).toBe(50_000);
    expect(receivables(recs).total).toBe(50_000);
  });
  it('écriture de caisse en brouillon : la trésorerie ne bouge pas', () => {
    expect(treasury([entry('DRAFT', 100_000)], []).balance).toBe(0);
    expect(treasury([entry('APPROVED', 30_000)], []).balance).toBe(30_000);
  });
});

import { proofChecks } from '@/one/proofScan';
describe('preuve officielle hors OHADA : le certificat national est reconnu', () => {
  const ocr = { documentKind: 'CERTIFICAT' as const, reference: 'CPR123456', companyName: 'Acme', legalForm: '', issueDate: '2026-01-01', authority: 'BRS', country: 'KE', readable: true, officialMarks: true, tamperSigns: false, specimenSigns: false, confidence: 1 };
  const kind = (o: typeof ocr | (Omit<typeof ocr, 'documentKind'> & { documentKind: 'RCCM' }), country: string) => proofChecks({ ...o, country } as never, { businessName: 'Acme', country, flow: 'COMPANY' } as never).find(c => c.key === 'kind')!.ok;
  it('Kenya : certificat national accepté', () => expect(kind(ocr, 'KE')).toBe(true));
  it('Côte d’Ivoire : un certificat qui n’est ni RCCM ni IDU est refusé', () => expect(kind(ocr, 'CI')).toBe(false));
  it('Kenya : un « RCCM » n’existe pas, refusé', () => expect(kind({ ...ocr, documentKind: 'RCCM' }, 'KE')).toBe(false));
});
