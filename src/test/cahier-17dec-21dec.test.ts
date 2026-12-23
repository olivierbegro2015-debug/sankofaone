import { describe, expect, it } from 'vitest';
import { OUTLOOK_DAYS, cashOutlook } from '@/one/carnet';
import { stressTest } from '@/one/dataAnalytics';
import { packQuantity } from '@/one/businessTools';
import { treasury } from '@/one/insights';

describe('cahier du 17 décembre — lot du 21 décembre', () => {
  it('COP-04 : 50 000 − 65 000 → besoin de 15 000, sur 7 et 30 jours', () => {
    expect([...OUTLOOK_DAYS]).toEqual([7, 30]);
    const o = cashOutlook(50_000, 65_000, 25_000);
    expect(o.need).toBe(15_000);
    expect(o.withExpected).toBe(10_000);
    expect(cashOutlook(50_000, 20_000, 0).need).toBe(0);
  });
  it('FIN-02 : 500 000 − 380 000 − 80 000 = 40 000 ; −20 % → déficit de 60 000', () => {
    const s = stressTest(500_000, 380_000, 80_000);
    expect(s.left).toBe(40_000);
    expect(s.stressed).toBe(-60_000);
    expect(s.shortfall).toBe(60_000);
    expect(stressTest(500_000, 380_000, 80_000, 0).shortfall).toBe(0);
    expect(stressTest(Number.NaN, 0, 0).left).toBe(0);
  });
  it('STO-01 : 2 cartons de 12 − 7 = 17 ; sans conversion, refus', () => {
    expect(packQuantity({ packs: 2, perPack: 12, out: 7 })).toEqual({ qty: 17 });
    expect(packQuantity({ packs: 2, perPack: null })).toHaveProperty('error');
    expect(packQuantity({ packs: 2, perPack: 0 })).toHaveProperty('error');
    expect(packQuantity({ packs: 0, perPack: null, loose: 5 })).toEqual({ qty: 5 });
    expect(packQuantity({ packs: 1, perPack: 6, out: 7 })).toHaveProperty('error');
  });
  it('COP-02 : le solde porte la date de la dernière écriture validée', () => {
    const e = (status: string, date: string) => ({ id: date, date, status, label: '', lines: [{ account: '571', debit: 1000, credit: 0 }] });
    const t = treasury([e('APPROVED', '2026-11-03'), e('APPROVED', '2026-12-01'), e('DRAFT', '2026-12-15')] as never, []);
    expect(t.asOf).toBe('2026-12-01');
    expect(treasury([], []).asOf).toBeNull();
  });
});

import { cashDueItems, dueWithin } from '@/one/cashDue';
import { lastKnownAt } from '@/one/CarnetPanel';
import { waveConfig, waveRequestHeaders, verifyWaveSignature } from '@/one/wave.server';

describe('échéances de caisse et solde daté (21 déc., 14:33)', () => {
  const rec = (id: string, kind: string, status: string, data: Record<string, unknown>, createdAt = '2026-12-01T10:00:00Z') => ({ id, businessId: 'b', kind, status, title: id, revision: 1, createdAt, updatedAt: createdAt, data });
  const records = [
    rec('p1', 'registry', 'OPEN', { entryType: 'PURCHASE', supplier: 'Grossiste', purchaseAmount: 40_000, purchaseStage: 'RECEIVED', purchaseDue: '2026-12-24' }),
    rec('p2', 'registry', 'OPEN', { entryType: 'PURCHASE', supplier: 'Loyer', purchaseAmount: 25_000, purchaseStage: 'INVOICED', purchaseDue: '2027-01-10' }),
    rec('p3', 'registry', 'OPEN', { entryType: 'PURCHASE', supplier: 'Déjà payé', purchaseAmount: 9_000, purchaseStage: 'PAID', purchaseDue: '2026-12-22' }),
    rec('p4', 'registry', 'OPEN', { entryType: 'PURCHASE', supplier: 'Sans date', purchaseAmount: 9_000, purchaseStage: 'ORDERED' }),
    rec('p5', 'registry', 'OPEN', { entryType: 'PURCHASE', supplier: 'En retard', purchaseAmount: 5_000, purchaseStage: 'ORDERED', purchaseDue: '2026-12-10' }),
  ] as never[];
  it('ne garde que les achats datés et non payés, et classe par date', () => {
    const items = cashDueItems(records, '2026-12-21');
    expect(items.map(i => i.id)).toEqual(['p5', 'p1', 'p2']);
    expect(items.every(i => i.dir === 'OUT')).toBe(true);
  });
  it('7 jours : le retard et le 24 déc. ; 30 jours : aussi le 10 janvier', () => {
    const items = cashDueItems(records, '2026-12-21');
    const w7 = dueWithin(items, '2026-12-21', 7), w30 = dueWithin(items, '2026-12-21', 30);
    expect(w7.out).toBe(45_000); expect(w7.list.find(i => i.id === 'p5')?.late).toBe(true);
    expect(w30.out).toBe(70_000); expect(w30.in).toBe(0);
  });
  it('le solde du carnet porte l’heure de la dernière opération', () => {
    expect(lastKnownAt([{ recordedAt: '2026-12-20T09:00:00Z' }, { recordedAt: '2026-12-21T08:30:00Z' }])).toBe('2026-12-21T08:30:00Z');
    expect(lastKnownAt([])).toBeNull();
  });
  it('Wave : les appels sont signés seulement si la clé de signature est mise', async () => {
    const plain = waveConfig({ WAVE_API_KEY: 'k', WAVE_WEBHOOK_SECRET: 'w' })!;
    expect(await waveRequestHeaders(plain, '{}')).not.toHaveProperty('Wave-Signature');
    const signed = waveConfig({ WAVE_API_KEY: 'k', WAVE_WEBHOOK_SECRET: 'w', WAVE_SIGNING_SECRET: 's3cret' })!;
    const now = Date.UTC(2026, 11, 21, 14, 40);
    const h = await waveRequestHeaders(signed, '{"amount":"100"}', now);
    expect(await verifyWaveSignature('{"amount":"100"}', h['Wave-Signature'] ?? null, 's3cret', now)).toBe(true);
    expect(await verifyWaveSignature('{"amount":"999"}', h['Wave-Signature'] ?? null, 's3cret', now)).toBe(false);
  });
});

describe('Carnet : date d’échéance des ventes à crédit (23 déc. 2026)', () => {
  const sale = (over: Record<string, unknown> = {}) => ({ clientRef: 'ref-12345678', kind: 'SALE' as const, opDate: '2026-12-21', amount: 10_000, received: { CASH: 4_000 }, customer: 'Awa', ...over });
  const stored = (id: string, seq: number, p: { op: Record<string, unknown> }) => ({ ...p.op, id, seq, recordedAt: '2026-12-21T10:00:00Z', author: 'A' }) as never;
  it('refuse une date avant la vente ou sur une vente payée en entier, accepte le jour même', async () => {
    const { inputError, prepareOp } = await import('@/one/carnet');
    expect(inputError(sale({ dueDate: '2026-12-20' }), '2026-12-23')?.field).toBe('dueDate');
    expect(inputError(sale({ dueDate: '2026-12-28', received: { CASH: 10_000 } }), '2026-12-23')?.field).toBe('dueDate');
    expect(inputError(sale({ dueDate: '2026-12-21' }), '2026-12-23')).toBeNull();
    expect(inputError(sale(), '2026-12-23')).toBeNull();
    const p = prepareOp([], sale({ dueDate: '2026-12-28' }), '2026-12-23', 'XOF');
    expect('op' in p && p.op.dueDate).toBe('2026-12-28');
  });
  it('la prévision compte ce qui reste dû à la date promise, le reste demeure sans date', async () => {
    const { prepareOp, carnetState, payloadKey } = await import('@/one/carnet');
    const { carnetDueItems, dueWithin: within } = await import('@/one/cashDue');
    const a = prepareOp([], sale({ dueDate: '2026-12-28' }), '2026-12-23', 'XOF') as { op: Record<string, unknown> };
    const ops1 = [stored('s1', 1, a)];
    const b = prepareOp(ops1, sale({ clientRef: 'ref-22345678', customer: 'Koffi', amount: 5_000, received: {} }), '2026-12-23', 'XOF') as { op: Record<string, unknown> };
    const ops2 = [...ops1, stored('s2', 2, b)];
    const pay = prepareOp(ops2, { clientRef: 'ref-32345678', kind: 'SETTLEMENT', opDate: '2026-12-22', amount: 2_000, account: 'CASH', customer: 'Awa' }, '2026-12-23', 'XOF') as { op: Record<string, unknown> };
    const state = carnetState([...ops2, stored('s3', 3, pay)]);
    const due = carnetDueItems(state);
    expect(due).toEqual([{ id: 's1', dir: 'IN', label: 'Awa', date: '2026-12-28', amount: 4_000 }]);
    expect(state.totalDue - due.reduce((t, i) => t + i.amount, 0)).toBe(5_000);
    expect(within(due, '2026-12-23', 7).in).toBe(4_000);
    expect(within(due, '2026-12-23', 3).in).toBe(0);
    expect(within(due, '2026-12-30', 7).list[0]?.late).toBe(true);
    // An entry without a date keeps the text it had before the date existed (safe replays).
    expect(payloadKey(sale())).not.toContain('2026-12-28');
    expect(payloadKey(sale({ dueDate: '2026-12-28' }))).not.toBe(payloadKey(sale()));
  });
});

