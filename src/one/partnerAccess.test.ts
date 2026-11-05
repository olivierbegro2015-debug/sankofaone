import { describe, expect, it } from 'vitest';
import { advisorError, portfolioCounts } from './partnerAccess';

const ok = { status: 'APPROVED', profession: 'expert_comptable', country: 'CI' };
describe('accès multi-clients partenaire', () => {
  it('accepte un expert-comptable validé du même pays', () => expect(advisorError(ok, 'CI', 0, false)).toBeNull());
  it('refuse un partenaire non validé', () => expect(advisorError({ ...ok, status: 'PENDING' }, 'CI', 0, false)).toMatch(/validé/));
  it('refuse un avocat', () => expect(advisorError({ ...ok, profession: 'avocat' }, 'CI', 0, false)).toMatch(/experts-comptables/));
  it('refuse un autre pays', () => expect(advisorError(ok, 'SN', 0, false)).toMatch(/pays/));
  it('limite à 3 partenaires', () => expect(advisorError(ok, 'CI', 3, false)).toMatch(/Maximum 3/));
  it('compte les éléments à traiter', () => expect(portfolioCounts({
    records: [{ kind: 'obligations', status: 'OPEN' }, { kind: 'obligations', status: 'CLOSED' }, { kind: 'invoices', status: 'IN_REVIEW' }],
    journal: [{ status: 'DRAFT' }, { status: 'IN_REVIEW' }, { status: 'APPROVED' }],
  })).toEqual({ openObligations: 1, invoicesInReview: 1, draftEntries: 1, entriesInReview: 1 }));
});
