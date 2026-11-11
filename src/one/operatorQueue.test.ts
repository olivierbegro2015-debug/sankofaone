import { describe, expect, it } from 'vitest';
import { classify, counters, operatorChecklist, priority, type QueueInput } from './operatorQueue';

const base = (over: Partial<QueueInput>): QueueInput => ({ id: 'r1', kind: 'formalizations', status: 'IN_REVIEW', updatedAt: new Date().toISOString(), data: {}, business: { country: 'CI' }, ...over });

describe('operator queue', () => {
  it('a Côte d’Ivoire dossier in review goes to standard check', () => {
    expect(classify(base({}))).toBe('STANDARD_CHECK');
  });
  it('a dossier from an assisted country is a legal exception, never treated as pilot', () => {
    expect(classify(base({ business: { country: 'SN' } }))).toBe('LEGAL_EXCEPTION');
    expect(classify(base({ business: { country: 'GH' } }))).toBe('LEGAL_EXCEPTION');
  });
  it('a missing country is to qualify, not defaulted to Côte d’Ivoire', () => {
    expect(classify(base({ business: null }))).toBe('TO_QUALIFY');
    expect(classify(base({ business: { country: 'XX' } }))).toBe('TO_QUALIFY');
  });
  it('a reported filing waits for the authority until an official reference is recorded', () => {
    expect(classify(base({ status: 'DEPOSIT_REPORTED' }))).toBe('DEPOSIT_DECLARED');
    expect(classify(base({ status: 'DEPOSIT_REPORTED', updatedAt: '2026-11-01T00:00:00Z' }), Date.parse('2026-11-04T00:00:00Z'))).toBe('AWAITING_AUTHORITY');
    expect(classify(base({ status: 'DEPOSIT_REPORTED', data: { officialReference: 'RCCM-1' } }))).toBe('PROOF_TO_VERIFY');
    expect(classify(base({ status: 'OFFICIAL_PROOF_RECORDED' }))).toBe('DONE');
  });
  it('an already registered company goes straight to proof verification', () => {
    expect(classify(base({ data: { origin: 'EXISTING_REGISTRATION' } }))).toBe('PROOF_TO_VERIFY');
  });
  it('uses the V5.1 queue labels in workflow order', async () => {
    const { BUCKET_LABEL, BUCKET_ORDER } = await import('./operatorQueue');
    expect(BUCKET_ORDER.map(b => BUCKET_LABEL[b])).toEqual(['Nouveau à qualifier', 'Pièces manquantes', 'Contrôle automatique', 'Revue juridique', 'Prêt au dépôt', 'Dépôt déclaré avec preuve', 'Attente autorité', 'Preuve à vérifier', 'Finalisé']);
  });
  it('counts new, to check, exceptions and proofs', () => {
    expect(counters([base({}), base({ business: { country: 'SN' } }), base({ business: null }), base({ status: 'DEPOSIT_REPORTED' })])).toEqual({ nouveaux: 1, aControler: 1, exceptions: 1, preuves: 1 });
  });
  it('a dossier waiting more than 3 days is high priority', () => {
    const now = Date.parse('2026-11-10T00:00:00Z');
    expect(priority(base({ updatedAt: '2026-11-05T00:00:00Z' }), now)).toBe('Haute');
    expect(priority(base({ updatedAt: '2026-11-09T00:00:00Z' }), now)).toBe('Normale');
  });
  it('the filing step is done only with recorded deposit data', () => {
    expect(operatorChecklist(base({ status: 'DEPOSIT_REPORTED' }))[3]?.state).toBe('now');
    expect(operatorChecklist(base({ status: 'DEPOSIT_REPORTED', data: { depositReference: 'D-1' } }))[3]?.state).toBe('done');
    expect(operatorChecklist(base({}))[0]?.state).toBe('now');
  });
});
