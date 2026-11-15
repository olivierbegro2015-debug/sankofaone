import { describe, expect, it } from 'vitest';
import { aidCoverage, aidEligibility, aidLimitError, aidPolicyError, aidStepError, aidUsage, applyAid, type AidPolicy } from '@/one/desk/aid';
import { campaignDetailsError, deskCan } from '@/one/desk/roles';
import { chargesFor, defaultTariff } from '@/one/desk/tariff';

const base: AidPolicy = { mode: 'PERCENT', percent: 50, places: 2, budget: 25_000, funder: 'Programme X', conditions: [] };
const d = (action: 'PROPOSED' | 'VALIDATED' | 'REJECTED' | 'WITHDRAWN', actorId = 'agent', coveredAmount = 10_000, createdAt = '2026-11-15T10:00:00Z') => ({ action, actorId, coveredAmount, createdAt });

describe('Aide aux bénéficiaires des campagnes', () => {
  it('each campaign chooses its formula: share in %, fixed amount or free', () => {
    expect(aidCoverage(base, 20_000)).toBe(10_000);
    expect(aidCoverage({ ...base, mode: 'FIXED', amount: 15_000 }, 20_000)).toBe(15_000);
    expect(aidCoverage({ ...base, mode: 'FIXED', amount: 50_000 }, 20_000)).toBe(20_000);
    expect(aidCoverage({ ...base, mode: 'FREE' }, 20_000)).toBe(20_000);
  });
  it('both limits are required: number of places and total budget', () => {
    expect(aidPolicyError({ ...base, places: undefined })).toMatch(/places/);
    expect(aidPolicyError({ ...base, budget: undefined })).toMatch(/budget/);
    expect(aidPolicyError(base)).toBe('');
    expect(campaignDetailsError({ aid: { ...base, budget: undefined } })).toMatch(/budget/);
  });
  it('a validation stops when places or budget are used up', () => {
    expect(aidLimitError(base, { places: 1, budget: 10_000 }, 10_000)).toBe('');
    expect(aidLimitError(base, { places: 2, budget: 10_000 }, 10_000)).toMatch(/places/);
    expect(aidLimitError(base, { places: 1, budget: 20_000 }, 10_000)).toMatch(/budget/);
  });
  it('two people: whoever proposes never validates their own proposal', () => {
    expect(aidStepError('VALIDATED', d('PROPOSED', 'awa'), 'awa', false)).toMatch(/autre personne/);
    expect(aidStepError('VALIDATED', d('PROPOSED', 'awa'), 'koffi', false)).toBe('');
    expect(deskCan('INTAKE_AGENT', 'aid.propose')).toBe(true);
    expect(deskCan('INTAKE_AGENT', 'aid.decide')).toBe(false);
  });
  it('the aid is decided before the dossier opens (charges are then frozen)', () => {
    expect(aidStepError('PROPOSED', null, 'awa', true)).toMatch(/avant l’ouverture/);
  });
  it('the four conditions must all be confirmed; a registered activity is excluded', () => {
    const p: AidPolicy = { ...base, conditions: ['TERRITORY', 'NOT_REGISTERED', 'TARGET_PUBLIC', 'SMALL_REVENUE'], revenueCap: 5_000_000, targetPublic: 'WOMEN_OR_YOUTH', youthMaxAge: 35 };
    expect(aidPolicyError(p)).toBe('');
    const all = { TERRITORY: true, NOT_REGISTERED: true, TARGET_PUBLIC: true, SMALL_REVENUE: true };
    expect(aidEligibility(p, all, { hasRccm: false }).eligible).toBe(true);
    expect(aidEligibility(p, { ...all, SMALL_REVENUE: false }, { hasRccm: false }).missing).toEqual(['SMALL_REVENUE']);
    expect(aidEligibility(p, all, { hasRccm: true }).missing).toEqual(['NOT_REGISTERED']);
    expect(aidPolicyError({ ...p, revenueCap: undefined })).toMatch(/plafond/);
    expect(aidPolicyError({ ...p, youthMaxAge: undefined })).toMatch(/âge/);
  });
  it('the covered part moves to the agency; the beneficiary pays only the rest', () => {
    const out = applyAid(chargesFor(defaultTariff()), 10_000);
    expect(out).toEqual([{ type: 'SERVICE', payer: 'ENTREPRENEUR', amount: 10_000, status: 'DUE' }, { type: 'SERVICE', payer: 'AGENCY', amount: 10_000, status: 'DUE' }]);
    expect(applyAid(chargesFor(defaultTariff()), 20_000)).toEqual([{ type: 'SERVICE', payer: 'AGENCY', amount: 20_000, status: 'DUE' }]);
  });
  it('usage counts only beneficiaries whose latest decision is a validation', () => {
    expect(aidUsage([d('VALIDATED'), d('WITHDRAWN'), d('PROPOSED'), null, d('VALIDATED', 'x', 5_000)])).toEqual({ places: 2, budget: 15_000 });
  });
});
