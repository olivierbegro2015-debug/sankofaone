import { describe, expect, it } from 'vitest';
import { coachAckError, coachPlan, regimeOf, sectorOf } from '@/one/coach365';
import type { RecordItem } from '@/one/types';

const proof = (officialDate: string): RecordItem => ({ id: 'f', businessId: 'b', kind: 'formalizations', title: 'C', status: 'OFFICIAL_PROOF_RECORDED', data: { officialDate, officialDocumentId: 'p1' }, createdAt: officialDate, updatedAt: `${officialDate}T10:00:00Z` } as unknown as RecordItem);
const biz = { activity: 'Restaurant maquis', legalForm: 'SARLU', country: 'CI' };

describe('COACH 365 (F07)', () => {
  it('does not start before the official registration', () => {
    expect(coachPlan({ business: biz, records: [], documents: [] })).toBeNull();
  });
  it('follows the four quarters from the official date', () => {
    const r = [proof('2026-01-01')];
    expect(coachPlan({ business: biz, records: r, documents: [] }, [], new Date('2026-02-01T00:00:00Z'))!.quarter).toBe(1);
    expect(coachPlan({ business: biz, records: r, documents: [] }, [], new Date('2026-05-01T00:00:00Z'))!.quarter).toBe(2);
    expect(coachPlan({ business: biz, records: r, documents: [] }, [], new Date('2026-08-01T00:00:00Z'))!.quarter).toBe(3);
    expect(coachPlan({ business: biz, records: r, documents: [] }, [], new Date('2026-11-01T00:00:00Z'))!.quarter).toBe(4);
    expect(coachPlan({ business: biz, records: r, documents: [] }, [], new Date('2027-01-02T00:00:00Z'))!.finished).toBe(true);
  });
  it('adapts missions to the sector, the tax regime and the legal form', () => {
    const now = new Date('2026-02-01T00:00:00Z');
    const food = coachPlan({ business: biz, records: [proof('2026-01-01')], documents: [], taxProfile: { status: 'VERIFIED', regime: 'Régime du réel simplifié' } }, [], now)!;
    expect(food.missions.map(m => m.key)).toContain('COACH:permit-food');
    expect(food.missions.map(m => m.key)).toContain('COACH:statements');
    expect(food.missions.map(m => m.key)).toContain('COACH:accounts');
    const shop = coachPlan({ business: { activity: 'Boutique de tissus', legalForm: 'EI', country: 'CI' }, records: [proof('2026-01-01')], documents: [], taxProfile: { status: 'VERIFIED', regime: 'Impôt synthétique' } }, [], now)!;
    expect(shop.missions.map(m => m.key)).not.toContain('COACH:permit-food');
    expect(shop.missions.map(m => m.key)).toContain('COACH:sales-total');
    expect(shop.missions.map(m => m.key)).not.toContain('COACH:accounts');
    expect(sectorOf('Transport de marchandises')).toBe('TRANSPORT');
    expect(regimeOf('')).toBe('UNKNOWN');
  });
  it('measured missions tick themselves; only manual ones accept « C’est fait », then « À refaire »', () => {
    const now = new Date('2026-02-01T00:00:00Z');
    const p = coachPlan({ business: biz, records: [proof('2026-01-01')], documents: [] }, [{ key: 'COACH:account', action: 'DONE', at: '2026-01-20T00:00:00Z' }], now)!;
    expect(p.missions.find(m => m.key === 'COACH:papers')!.done).toBe(true);
    expect(p.missions.find(m => m.key === 'COACH:account')!.done).toBe(true);
    expect(coachAckError({ key: 'COACH:invoice', action: 'DONE' })).not.toBe('');
    expect(coachAckError({ key: 'COACH:account', action: 'DONE' })).toBe('');
    expect(coachAckError({ key: 'COACH:account', action: 'SNOOZED' })).not.toBe('');
    const again = coachPlan({ business: biz, records: [proof('2026-01-01')], documents: [] }, [{ key: 'COACH:account', action: 'DONE', at: '2026-01-20T00:00:00Z' }, { key: 'COACH:account', action: 'REOPENED', at: '2026-01-21T00:00:00Z' }], now)!;
    expect(again.missions.find(m => m.key === 'COACH:account')!.done).toBe(false);
  });
  it('measures completion, appointments, pieces added and overdue deadlines', () => {
    const late: RecordItem = { id: 'o', businessId: 'b', kind: 'obligations', title: 'TVA', status: 'OPEN', data: { dueDate: '2026-01-20' }, createdAt: '2026-01-02', updatedAt: '2026-01-02' } as unknown as RecordItem;
    const p = coachPlan({ business: biz, records: [proof('2026-01-01'), late], documents: [{ id: 'x', businessId: 'b', name: 'r.pdf', category: 'Comptabilité', mimeType: '', size: 1, checksum: '', version: 1, createdAt: '2026-01-10T00:00:00Z' }], appointments: [{ status: 'DONE' }, { status: 'CANCELLED' }] }, [], new Date('2026-02-01T00:00:00Z'))!;
    expect(p.measures.appointments).toBe(1);
    expect(p.measures.piecesDelivered).toBe(1);
    expect(p.measures.unhandledAlerts).toBe(1);
    expect(p.measures.total).toBe(p.missions.length);
  });
  it('ne propose pas les missions OHADA au Ghana, même avec un régime réel et un code SARL', () => {
    const plan = coachPlan({ business: { ...biz, country: 'GH' }, records: [proof('2026-01-01')], documents: [], taxProfile: { status: 'VERIFIED', regime: 'Régime réel' } }, [], new Date('2026-11-01T00:00:00Z'));
    if (!plan) throw new Error('Le coach doit démarrer sur la preuve officielle.');
    expect(plan.missions.map(m => m.key)).not.toContain('COACH:statements');
    expect(plan.missions.map(m => m.key)).not.toContain('COACH:accounts');
    expect(plan.missions.map(m => m.key)).toContain('COACH:sales-total');
  });
});
