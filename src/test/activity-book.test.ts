import { describe, expect, it } from 'vitest';
import { ACTIVITY_BOOK_ENABLED, MIN_RETENTION_YEARS, bookAccess, bookOffered, correctionFor, entryError, exportBook, integrityChain, purchaseRegister, purchaseRegisterRequired, totals, type CashEntry } from '../one/activityBook';

const base: CashEntry = { id: 'a', operationDate: '2026-11-20', recordedAt: '2026-11-20T09:00:00Z', nature: 'RESOURCE', counterpart: 'Vente au marché', amount: 12000, currency: 'XOF', payment: 'CASH', label: 'Pagnes', author: 'test' };

describe('livre de l’entreprenant (AUDCG art. 31-32)', () => {
  it('est ouvert aux abonnés payants depuis la décision d’Olivier', () => expect(ACTIVITY_BOOK_ENABLED).toBe(true));
  it('est réservé aux abonnés payants', () => {
    const now = Date.parse('2026-11-24T12:00:00Z');
    expect(bookAccess([], now)).toBe(false);
    expect(bookAccess([{ product: 'TPE', status: 'PENDING', created_at: '2026-11-20T00:00:00Z' }], now)).toBe(false);
    expect(bookAccess([{ product: 'TPE', status: 'PAID', created_at: '2026-11-20T00:00:00Z', paid_at: '2026-11-20T00:00:00Z' }], now)).toBe(true);
  });
  it('se conserve au moins cinq ans', () => expect(MIN_RETENTION_YEARS).toBe(5));
  it('n’est proposé que dans un État OHADA', () => { expect(bookOffered('BJ')).toBe(true); expect(bookOffered('KE')).toBe(false); expect(entryError({ ...base, currency: 'KES' }, 'KE', '2026-11-24')).toMatch(/OHADA/); });
  it('sépare les recettes en espèces des autres modes', () => {
    const t = totals([base, { ...base, id: 'b', payment: 'OTHER', amount: 3000 }, { ...base, id: 'c', nature: 'USE', amount: 5000, counterpart: 'Fournisseur' }]);
    expect(t).toEqual({ resourcesCash: 12000, resourcesOther: 3000, uses: 5000, net: 10000 });
  });
  it('refuse une autre monnaie, une date future ou une origine absente', () => {
    expect(entryError({ ...base, currency: 'EUR' }, 'BJ', '2026-11-24')).toMatch(/monnaie/);
    expect(entryError({ ...base, operationDate: '2026-12-01' }, 'BJ', '2026-11-24')).toMatch(/Date/);
    expect(entryError({ ...base, counterpart: '' }, 'BJ', '2026-11-24')).toMatch(/origine/);
  });
  it('corrige par contre-écriture unique, sans modifier l’original', () => {
    const fix = correctionFor(base, 'f', '2026-11-21T09:00:00Z', 'test', [base]);
    expect(fix.amount).toBe(-12000);
    expect(base.amount).toBe(12000);
    expect(totals([base, fix]).net).toBe(0);
    expect(() => correctionFor(base, 'g', '2026-11-21T10:00:00Z', 'test', [base, fix])).toThrow(/déjà/);
  });
  it('rend visible la modification d’une ligne passée', async () => {
    const before = await integrityChain([base]);
    expect((await integrityChain([{ ...base, amount: 12001 }])).head).not.toBe(before.head);
  });
  it('exige le registre des achats seulement pour la vente de marchandises ou le logement', () => {
    expect(purchaseRegisterRequired('GOODS')).toBe(true);
    expect(purchaseRegisterRequired('LODGING')).toBe(true);
    expect(purchaseRegisterRequired('SERVICES')).toBe(false);
    expect(purchaseRegisterRequired('UNKNOWN')).toBe(false);
  });
  it('récapitule les achats de l’année et signale les pièces manquantes', () => {
    const r = purchaseRegister([{ id: '1', date: '2026-02-01', seller: 'Grossiste', amount: 8000, currency: 'XOF', payment: 'CASH', evidenceReference: '' }, { id: '2', date: '2025-12-31', seller: 'X', amount: 1, currency: 'XOF', payment: 'OTHER', evidenceReference: 'F1' }], 2026);
    expect(r.total).toBe(8000);
    expect(r.missingEvidence).toEqual(['1']);
  });
  it('exporte la période sans se déclarer conforme', async () => {
    const out = await exportBook([base], 'BJ', '2026-11-01', '2026-11-30');
    expect(out.rows).toHaveLength(1);
    expect(out.notice).toMatch(/ni une comptabilité SYSCOHADA ni une attestation/);
  });
});
import { monthTotals as mt } from '@/one/activityBook';
describe('totaux du mois (audit 27 nov.)', () => {
  const e = (id: string, d: string, nature: 'RESOURCE' | 'USE', amount: number, correctsId?: string) => ({ id, operationDate: d, recordedAt: d, nature, counterpart: 'xx', amount, currency: 'XOF', payment: 'CASH' as const, label: 'xx', author: 'a', ...(correctsId ? { correctsId } : {}) });
  it('ne compte que le mois demandé, correction comprise dans le mois corrigé', () => {
    const list = [e('1', '2026-11-03', 'RESOURCE', 485000), e('2', '2026-11-10', 'USE', 310000), e('3', '2026-10-30', 'RESOURCE', 99000), e('4', '2026-12-01', 'USE', -310000, '2')];
    expect(mt(list, '2026-11')).toEqual({ resourcesCash: 485000, resourcesOther: 0, uses: 0, net: 485000 });
    expect(mt(list, '2026-10').net).toBe(99000);
  });
});

describe('cas du cahier de simplification : différence du mois', () => {
  it('20 000 reçus moins 7 000 dépensés donnent 13 000, puis la correction donne 20 000', () => {
    const received = { ...base, id: 'received', operationDate: '2026-12-18', amount: 20000 };
    const spent = { ...base, id: 'spent', operationDate: '2026-12-18', nature: 'USE' as const, amount: 7000, counterpart: 'Fournisseur' };
    expect(mt([received, spent], '2026-12').net).toBe(13000);
    const correction = correctionFor(spent, 'correction', '2026-12-18T12:00:00Z', 'Essai', [received, spent]);
    expect(mt([received, spent, correction], '2026-12').net).toBe(20000);
    expect(spent.amount).toBe(7000);
    expect(() => correctionFor(spent, 'second', '', 'Essai', [received, spent, correction])).toThrow(/déjà corrigée/);
  });
});
