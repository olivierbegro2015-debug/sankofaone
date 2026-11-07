import { describe, expect, it } from 'vitest';
import { dossierReference, isCompanyCreated, trackPosition, trackStates } from './track';

describe('P10 dossier tracking', () => {
  it('shows no step without a dossier', () => {
    expect(trackPosition(undefined)).toBe(-1);
    expect(trackStates(undefined).saved).toBe('todo');
  });

  it('a draft is saved but still in progress', () => {
    expect(trackStates('DRAFT')).toEqual({ saved: 'now', review: 'todo', filing: 'todo', proof: 'todo' });
  });

  it('a dossier in review is at the Legalis Africa control step', () => {
    expect(trackStates('IN_REVIEW')).toEqual({ saved: 'done', review: 'now', filing: 'todo', proof: 'todo' });
  });

  it('a reported filing waits for the official proof', () => {
    expect(trackStates('DEPOSIT_REPORTED')).toEqual({ saved: 'done', review: 'done', filing: 'done', proof: 'now' });
  });

  it('only the recorded official proof marks the company as created', () => {
    for (const s of ['DRAFT', 'IN_REVIEW', 'APPROVED', 'PREPARED', 'DEPOSIT_REPORTED']) expect(isCompanyCreated(s)).toBe(false);
    expect(isCompanyCreated('OFFICIAL_PROOF_RECORDED')).toBe(true);
    expect(trackStates('OFFICIAL_PROOF_RECORDED').proof).toBe('done');
  });

  it('builds a short SNK reference from the record id', () => {
    expect(dossierReference('3f2a9c1e-0000-4000-8000-000000000000')).toBe('SNK-3F2A9C');
  });
});
