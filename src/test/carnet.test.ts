import { describe, expect, it } from 'vitest';
import { autoAllocate, carnetState, cashOutlook, daySummary, inputError, payloadKey, prepareOp, type CarnetOp, type OpInput } from '@/one/carnet';

const DAY = '2026-12-18';
let n = 0;
/** Applies an operation like the server does; throws the field error so a refused write fails the test loudly. */
function add(ops: CarnetOp[], i: Omit<OpInput, 'clientRef' | 'opDate'> & { opDate?: string }, today = DAY): CarnetOp[] {
  const input: OpInput = { clientRef: `ref-${String(++n).padStart(6, '0')}`, opDate: DAY, ...i };
  const r = prepareOp(ops, input, today, 'XOF');
  if ('error' in r) throw new Error(`${r.error.field}: ${r.error.message}`);
  return [...ops, { ...r.op, id: `op${n}`, seq: ops.length + 1, recordedAt: '', author: 'Awa' }];
}
/** Cas étalon du cahier (GER) : 20 000 en caisse, 85 000 vendus dont 60 000 reçus, 32 000 de dépenses. */
function awa() {
  let ops = add([], { kind: 'OPENING', amount: 20000, account: 'CASH' });
  ops = add(ops, { kind: 'SALE', amount: 85000, received: { CASH: 60000 }, customer: 'Fatou' });
  return add(ops, { kind: 'EXPENSE', amount: 32000, account: 'CASH', label: 'Marchandises' });
}

describe('carnet de la journée — cas étalon du cahier des charges', () => {
  it('GER-02 : 85 000 vendus, 60 000 encaissés, 25 000 à recevoir, caisse attendue 48 000, flux net 28 000', () => {
    const ops = awa(); const d = daySummary(ops, DAY); const s = carnetState(ops);
    expect([d.sold, d.received, d.credit, d.net]).toEqual([85000, 60000, 25000, 28000]);
    expect(s.balances.CASH).toBe(48000);
    expect(s.totalDue).toBe(25000);
    expect(s.receivables[0]?.customer).toBe('Fatou');
  });
  it('GER-03 : un règlement de 10 000 porte la caisse à 58 000 et la créance à 15 000 ; les ventes restent à 85 000', () => {
    const ops = add(awa(), { kind: 'SETTLEMENT', amount: 10000, account: 'CASH', customer: 'fatou' });
    expect(carnetState(ops).balances.CASH).toBe(58000);
    expect(carnetState(ops).totalDue).toBe(15000);
    expect(daySummary(ops, DAY).sold).toBe(85000);
  });
  it('GER-04 : un transfert de 8 000 laisse 50 000 en caisse et 8 000 sur le portefeuille, sans vente', () => {
    let ops = add(awa(), { kind: 'SETTLEMENT', amount: 10000, account: 'CASH', customer: 'Fatou' });
    ops = add(ops, { kind: 'TRANSFER', amount: 8000, account: 'CASH', toAccount: 'MOBILE' });
    const s = carnetState(ops);
    expect([s.balances.CASH, s.balances.MOBILE]).toEqual([50000, 8000]);
    expect(daySummary(ops, DAY).sold).toBe(85000);
  });
  it('GER-05 : 49 000 comptés pour 50 000 attendus = manque de 1 000, sans charge créée, journée protégée', () => {
    let ops = add(awa(), { kind: 'SETTLEMENT', amount: 10000, account: 'CASH', customer: 'Fatou' });
    ops = add(ops, { kind: 'TRANSFER', amount: 8000, account: 'CASH', toAccount: 'MOBILE' });
    ops = add(ops, { kind: 'CLOSE', amount: 49000 });
    const s = carnetState(ops);
    expect(s.lastClose).toMatchObject({ counted: 49000, expected: 50000, gap: -1000 });
    expect(s.balances.CASH).toBe(50000);
    expect(daySummary(ops, DAY).spent).toBe(32000);
    expect(prepareOp(ops, { clientRef: 'late-0001', kind: 'EXPENSE', opDate: DAY, amount: 500, account: 'CASH' }, DAY, 'XOF')).toMatchObject({ error: { field: 'opDate' } });
    expect(() => add(ops, { kind: 'EXPENSE', amount: 500, account: 'CASH', opDate: '2026-12-19' }, '2026-12-19')).not.toThrow();
  });
  it('GER-01 : un montant nul est expliqué ; une correction garde l’original et le motif', () => {
    expect(inputError({ clientRef: 'zero-0001', kind: 'EXPENSE', opDate: DAY, amount: 0, account: 'CASH' }, DAY)?.message).toMatch(/zéro/);
    const ops = awa(); const expense = ops[2]!;
    expect(prepareOp(ops, { clientRef: 'cancel-001', kind: 'CANCEL', opDate: DAY, amount: 0, cancelsId: expense.id, reason: '' }, DAY, 'XOF')).toMatchObject({ error: { field: 'reason' } });
    const fixed = add(ops, { kind: 'CANCEL', amount: 0, cancelsId: expense.id, reason: 'Montant mal tapé' });
    expect(fixed).toHaveLength(4);
    expect(fixed[2]).toBe(expense);
    expect(carnetState(fixed).balances.CASH).toBe(80000);
    expect(prepareOp(fixed, { clientRef: 'cancel-002', kind: 'CANCEL', opDate: DAY, amount: 0, cancelsId: expense.id, reason: 'Encore' }, DAY, 'XOF')).toMatchObject({ error: { field: 'cancelsId' } });
  });
  it('API-01 : une vente à crédit sans client est refusée avec le champ à corriger', () => {
    expect(inputError({ clientRef: 'A7-000001', kind: 'SALE', opDate: DAY, amount: 85000, received: { CASH: 60000 } }, DAY)?.field).toBe('customer');
    expect(inputError({ clientRef: 'A7-000001', kind: 'SALE', opDate: DAY, amount: 85000, received: { CASH: 85000 } }, DAY)).toBeNull();
    expect(inputError({ clientRef: 'A7-000001', kind: 'SALE', opDate: DAY, amount: 85000, received: { CASH: 90000 } }, DAY)?.field).toBe('received');
  });
  it('API-02 : même saisie = même empreinte ; un montant modifié change l’empreinte', () => {
    const a: OpInput = { clientRef: 'A7-000001', kind: 'SALE', opDate: DAY, amount: 85000, received: { CASH: 60000 }, customer: 'Fatou' };
    expect(payloadKey({ ...a, customer: ' FATOU ' })).toBe(payloadKey(a));
    expect(payloadKey({ ...a, amount: 86000 })).not.toBe(payloadKey(a));
  });
  it('DAT-03 : 30 000 affectés à deux ventes de 10 000 et 15 000 laissent un crédit distinct de 5 000 ; aucune sur-affectation', () => {
    let ops = add([], { kind: 'SALE', amount: 10000, customer: 'Koffi' });
    ops = add(ops, { kind: 'SALE', amount: 15000, customer: 'Koffi' });
    expect(autoAllocate(carnetState(ops), 'Koffi', 30000).map(a => a.amount)).toEqual([10000, 15000]);
    const sale = ops[0]!;
    expect(prepareOp(ops, { clientRef: 'over-00001', kind: 'SETTLEMENT', opDate: DAY, amount: 30000, account: 'CASH', customer: 'Koffi', allocations: [{ saleId: sale.id, amount: 12000 }] }, DAY, 'XOF')).toMatchObject({ error: { field: 'allocations' } });
    ops = add(ops, { kind: 'SETTLEMENT', amount: 30000, account: 'CASH', customer: 'Koffi' });
    const s = carnetState(ops);
    expect([s.totalDue, s.totalCredit, s.balances.CASH]).toEqual([0, 5000, 30000]);
  });
  it('réouverture : seule la dernière clôture se rouvre, avec un motif ; une vente réglée ne s’annule pas avant son règlement', () => {
    let ops = add(awa(), { kind: 'SETTLEMENT', amount: 10000, account: 'CASH', customer: 'Fatou' });
    expect(prepareOp(ops, { clientRef: 'cancel-010', kind: 'CANCEL', opDate: DAY, amount: 0, cancelsId: ops[1]!.id, reason: 'Erreur de vente' }, DAY, 'XOF')).toMatchObject({ error: { field: 'cancelsId' } });
    ops = add(ops, { kind: 'CLOSE', amount: 58000 });
    expect(prepareOp(ops, { clientRef: 'cancel-011', kind: 'CANCEL', opDate: DAY, amount: 0, cancelsId: ops[2]!.id, reason: 'Erreur de dépense' }, DAY, 'XOF')).toMatchObject({ error: { field: 'cancelsId' } });
    ops = add(ops, { kind: 'CANCEL', amount: 0, cancelsId: ops[4]!.id, reason: 'Oubli d’une vente' });
    expect(carnetState(ops).closedThrough).toBeNull();
  });
  it('COP-04 : solde 50 000 et sorties prévues de 65 000 = besoin de 15 000 ; la créance reste à part', () => {
    expect(cashOutlook(50000, 65000, 25000)).toEqual({ prudent: -15000, need: 15000, withExpected: 10000, expectedIn: 25000 });
  });
});
