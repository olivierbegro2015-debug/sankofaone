import { describe, expect, it } from 'vitest';
import { detailChoice, leavesSales, salesAnswer, salesDocument, salesPicks, startSalesData, type SalesRecord, type WaSales } from '@/one/whatsappSales';
import { nativeFields, nativePayload, type WaDraft } from '@/one/whatsappNative';
import type { RecordItem } from '@/one/types';

const TODAY = '2026-12-29';
const B = { id: 'b1', name: 'Awa Couture', country: 'CI', fcfa: true };
const run = (answers: string[], pin = true, from?: WaSales) => {
  let d: WaSales = from ?? startSalesData('u1', '11111111-1111-4111-8111-111111111111', TODAY, 0, pin, [B]);
  let last: ReturnType<typeof salesAnswer> = { data: d, reply: '' };
  for (const [i, a] of answers.entries()) { last = salesAnswer(d, a, 'fr', [], 0, `id-${i}-abcdefgh`); if (!last.data) break; d = last.data; }
  return { ...last, d };
};
const record = (patch: Partial<SalesRecord>): SalesRecord => ({ id: 'r1', revision: 1, quote: false, credit: false, reference: 'FAC-2026-000001', client: 'Awa', description: 'Robe', amount: 45000, status: 'APPROVED', converted: '', validUntil: '', canCash: true, inCarnet: false, ...patch });

describe('devis et factures par WhatsApp', () => {
  it('nouveau devis : mêmes champs que sur le site ; « oui » ne crée rien, seul le code ou la confirmation dans le compte', () => {
    const r = run(['1', 'Client fictif', 'Robes', '3', '15 000', '2']);
    expect(r.reply).toContain('45 000 FCFA');
    expect(salesDocument(r.d)).toEqual({ title: 'Robes', data: { client: 'Client fictif', description: 'Robes', quantity: 3, unitPrice: 15000, docType: 'QUOTE', validUntil: '2027-01-28' } });
    expect(run(['oui'], true, r.d).pin).toBeUndefined();
    expect(run(['482913'], true, r.d).pin).toBe('482913');
    expect(run(['COMPTE'], true, r.d).account).toBe(true);
  });
  it('sans code secret choisi : un nouveau document passe seulement par le compte, et les listes restent fermées sans code', () => {
    const r = run(['2', 'Client fictif', 'Sacs', '2', '5000'], false);
    expect(r.reply).toContain('COMPTE');
    expect(run(['482913'], false, r.d).pin).toBeUndefined();
    expect(run(['COMPTE'], false, r.d).account).toBe(true);
    const list = run(['3'], false);
    expect(list.d.step).toBe('code');
    expect(list.reply).not.toContain('·  ');
  });
  it('la confirmation dans le compte garde la nature du devis et sa date', () => {
    const d = run(['1', 'Client fictif', 'Robes', '1', '1000', '15/01']).d;
    const doc = salesDocument(d);
    const draft: WaDraft = { version: 1, id: d.id, userId: 'u1', feature: 'invoices', country: 'CI', businessId: 'b1', businessName: 'Awa', phase: 'ready', index: 0, values: { title: doc.title, ...doc.data }, paused: true, expiresAt: 1 };
    expect(nativeFields(draft).map(f => f.key)).toContain('docType');
    expect(nativePayload(draft).data).toMatchObject({ docType: 'QUOTE', validUntil: '2027-01-15', unitPrice: 1000 });
  });
  it('les actions suivent l’état : transformer un devis une fois, valider un brouillon, noter au carnet une facture validée', () => {
    expect(detailChoice(record({ quote: true, status: 'DRAFT' }))).toBe('CONVERT');
    expect(detailChoice(record({ quote: true, status: 'DRAFT', converted: 'FAC-1' }))).toBeNull();
    expect(detailChoice(record({ status: 'DRAFT', canCash: false }))).toBe('SUBMIT');
    expect(detailChoice(record({}))).toBe('CASH');
    expect(detailChoice(record({ canCash: false, inCarnet: true }))).toBeNull();
  });
  it('paiement d’une facture : jamais plus que son montant, échéance pour le reste', () => {
    const start = { ...run([]).d, step: 'detail' as const, record: record({}) };
    expect(run(['1', '3', '50000'], true, start).d.step).toBe('cash');
    const r = run(['1', '3', '20000', '0', '1'], true, start);
    expect(r.d).toMatchObject({ step: 'code', action: 'CASH', cash: 20000, mobile: 0, dueDate: '2027-01-05' });
    expect(run(['COMPTE'], true, r.d).account).toBeUndefined();
  });
  it('la liste des devis ne garde que les devis encore ouverts', () => {
    const item = (id: string, data: Record<string, unknown>) => ({ id, businessId: 'b1', kind: 'invoices', title: id, status: 'DRAFT', data, createdAt: '', updatedAt: '', revision: 0 }) as unknown as RecordItem;
    const rows = [item('q', { docType: 'QUOTE', client: 'A', quantity: 1, unitPrice: 100 }), item('done', { docType: 'QUOTE', convertedTo: 'x', client: 'B', quantity: 1, unitPrice: 100 }), item('f', { client: 'C', quantity: 1, unitPrice: 100 })];
    expect(salesPicks(rows, 'QUOTES', 'fr', TODAY).picks.map(p => p.id)).toEqual(['q']);
    expect(salesPicks(rows, 'INVOICES', 'fr', TODAY).picks.map(p => p.id)).toEqual(['f']);
  });
  it('MENU ou un autre service quitte la conversation ; un nom de client reste un nom', () => {
    expect(leavesSales('MENU', { step: 'code' })).toBe(true);
    expect(leavesSales('CARNET', { step: 'menu' })).toBe(true);
    expect(leavesSales('LIER ABCDEFGH', { step: 'client' })).toBe(true);
    expect(leavesSales('Stock', { step: 'client' })).toBe(false);
  });
});
