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
    const ev = legalCalendar([rec({ kind: 'formalizations', status: 'OFFICIAL_PROOF_RECORDED' })] as any, now, 365, 'CI');
    expect(ev.find(e => e.source === 'AUSCGIE')?.date).toBe('2027-06-30');
  });
  it('ne crée aucun rappel AUSCGIE au Ghana ni sans pays connu', () => {
    const records = [rec({ kind: 'formalizations', status: 'OFFICIAL_PROOF_RECORDED' })];
    expect(legalCalendar(records, now, 365, 'GH').filter(e => e.source === 'AUSCGIE')).toHaveLength(0);
    expect(legalCalendar(records, now).filter(e => e.source === 'AUSCGIE')).toHaveLength(0);
  });
});
describe('créances', () => {
  it('signale en retard une facture impayée au-delà de 30 jours', () => {
    const r = receivables([rec({ kind: 'invoices', status: 'APPROVED', data: { amount: 100000 } })] as any, now);
    expect(r.overdueTotal).toBe(100000);
  });
});
import { capTable, treasury } from './insights';
describe('trésorerie et registre', () => {
  it('additionne les comptes de classe 5 et les créances', () => {
    const t = treasury([{ date: '2026-11-01', status: 'APPROVED', lines: [{ account: '521', debit: 50000, credit: 0 }, { account: '701', debit: 0, credit: 50000 }] }] as any, [rec({ kind: 'invoices', status: 'APPROVED', data: { amount: 20000 } })] as any, now);
    expect(t.balance).toBe(50000); expect(t.forecast).toBe(70000);
  });
  it('calcule les pourcentages de capital des associés actifs', () => {
    const c = capTable([rec({ id: 'a', kind: 'registry', status: 'OPEN', data: { entryType: 'ASSOCIATE', name: 'A', shares: 60 } }), rec({ id: 'b', kind: 'registry', status: 'OPEN', data: { entryType: 'ASSOCIATE', name: 'B', shares: 40 } }), rec({ id: 'c', kind: 'registry', status: 'CLOSED', data: { entryType: 'ASSOCIATE', shares: 100 } })] as any);
    expect(c.rows.map(r => r.pct)).toEqual([60, 40]);
  });
});
import { stageEstimate } from './compliance';
describe('suivi pas à pas', () => {
  it('annonce 1 heure quand le dossier est complet', () => {
    expect(stageEstimate('IN_REVIEW', { seatDocumentId: 'a', constitutionDocumentId: 'b', criminalRecordDocumentId: 'c', residenceDocumentId: 'd' })).toBe('Dossier prêt sous 1 heure');
  });
  it('annonce 12 heures quand seuls des papiers administratifs manquent', () => {
    expect(stageEstimate('IN_REVIEW', { criminalRecordDocumentId: 'c', residenceDocumentId: 'd' })).toBe('Dossier prêt en 12 heures environ, selon la délivrance des pièces manquantes');
  });
  it('annonce 24 à 72 heures quand une pièce personnelle manque', () => {
    expect(stageEstimate('IN_REVIEW', {})).toBe('Dossier prêt en 24 à 72 heures environ, selon la délivrance des pièces manquantes');
  });
});
