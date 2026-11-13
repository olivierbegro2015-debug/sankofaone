import { describe, it, expect } from 'vitest';
import { accountingFramework } from './accountingFramework';
import { AUTO_CHECK_LABEL, contractReview } from './reviewStatus';

describe('référentiel comptable (REC-028)', () => {
  it('applique le SYSCOHADA dans un État OHADA', () => { expect(accountingFramework('CI').framework).toBe('SYSCOHADA'); expect(accountingFramework('SN').framework).toBe('SYSCOHADA'); });
  it('n’impose pas le SYSCOHADA hors OHADA', () => { for (const c of ['MA', 'NG', 'KE', 'GH', 'ZA']) expect(accountingFramework(c).framework).toBe('NATIONAL_PENDING'); });
});

describe('statuts de revue des contrats (REC-024, REC-025)', () => {
  it('un contrat validé automatiquement n’est pas présenté comme relu', () => {
    const r = contractReview({ status: 'APPROVED', data: { autoValidated: true } });
    expect(r.state).toBe('TECHNICALLY_CHECKED'); expect(r.label).toBe(AUTO_CHECK_LABEL); expect(r.reviewer).toBeUndefined();
  });
  it('une revue humaine affiche la personne, la date et la version relue', () => {
    const r = contractReview({ status: 'APPROVED', data: { reviewType: 'HUMAN', reviewedBy: 'Awa K.', reviewedAt: '2026-11-13T10:00:00Z', reviewedRevision: 4 } });
    expect(r.state).toBe('HUMAN_REVIEWED'); expect(r.reviewer).toBe('Awa K.'); expect(r.reviewedAt).toBe('2026-11-13T10:00:00Z'); expect(r.version).toBe(4);
  });
  it('un ancien contrat « validé » sans trace de revue n’est pas présenté comme relu', () => {
    expect(contractReview({ status: 'APPROVED', data: {} }).state).toBe('TECHNICALLY_CHECKED');
  });
  it('brouillon, revue en attente et signature ont chacun leur statut', () => {
    expect(contractReview({ status: 'DRAFT', data: {} }).state).toBe('AUTO_GENERATED_DRAFT');
    expect(contractReview({ status: 'IN_REVIEW', data: {} }).state).toBe('AWAITING_HUMAN_REVIEW');
    expect(contractReview({ status: 'APPROVED', data: { signedAt: '2026-11-13T10:00:00Z' } }).state).toBe('SIGNED');
  });
});
