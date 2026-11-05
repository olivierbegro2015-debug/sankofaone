import { describe, expect, it } from 'vitest';
import { legalCalendar, receivables } from './insights';
const rec = (o: any) => ({ id: 'x', title: 'T', status: 'DRAFT', createdAt: '2026-01-01T00:00:00Z', data: {}, ...o });
const now = new Date('2026-11-05T12:00:00Z');
describe('calendrier juridique', () => {
  it('calcule la fin du bail depuis la date de début et la durée', () => {
    const ev = legalCalendar([rec({ kind: 'contracts', data: { startDate: '2025-12-01', durationMonths: 12 } })] as any, now);
    expect(ev[0]?.date).toBe('2026-12-01');
  });
  it('rappelle l’approbation des comptes au 30 juin suivant pour une société immatriculée', () => {
    const ev = legalCalendar([rec({ kind: 'formalizations', status: 'OFFICIAL_PROOF_RECORDED' })] as any, now);
    expect(ev.find(e => e.source === 'AUSCGIE')?.date).toBe('2027-06-30');
  });
});
describe('créances', () => {
  it('signale en retard une facture impayée au-delà de 30 jours', () => {
    const r = receivables([rec({ kind: 'invoices', data: { amount: 100000 } })] as any, now);
    expect(r.overdueTotal).toBe(100000);
  });
});
