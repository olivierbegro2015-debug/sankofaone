import { describe, expect, it } from 'vitest';
import { funnelReport } from './funnel';

const ev = (correlation_id: string, event: string, extra: Partial<{ intent: string; country: string; is_test: boolean; channel: string }> = {}) => ({ correlation_id, event, channel: 'web', country: 'CI', intent: null, is_test: false, ...extra });
const biz = (id: string, extra: Partial<{ is_test: boolean; initial_intent: string }> = {}) => ({ id, country: 'CI', initial_intent: null, onboarding_channel: 'web', is_test: false, created_at: '2026-11-01', ...extra });
const stage = (r: ReturnType<typeof funnelReport>, id: string) => r.stages.find(s => s.id === id)!.count;

describe('V5.1 funnel KPIs', () => {
  const r = funnelReport({
    events: [ev('a', 'diagnostic_completed', { intent: 'ALREADY_OPERATING' }), ev('b', 'diagnostic_completed'), ev('t', 'diagnostic_completed', { is_test: true }), ev('a', 'one_id_created')],
    businesses: [biz('b1', { initial_intent: 'ALREADY_OPERATING' }), biz('b2'), biz('bt', { is_test: true })],
    formalizations: [{ business_id: 'b1', status: 'APPROVED' }, { business_id: 'b2', status: 'DEPOSIT_REPORTED' }, { business_id: 'bt', status: 'OFFICIAL_PROOF_RECORDED' }],
    payments: [{ business_id: 'b1', product: 'FORMALISATION', status: 'PENDING' }, { business_id: 'b2', product: 'FORMALISATION', status: 'PAID' }],
  });
  it('excludes test rows', () => {
    expect(stage(r, 'diagnostic')).toBe(2);
    expect(stage(r, 'business')).toBe(2);
    expect(r.excludedTests).toBe(2);
  });
  it('counts informal prospects only from « j’exerce déjà » diagnostics', () => expect(stage(r, 'informal')).toBe(1));
  it('PENDING is never paid and APPROVED is never registered', () => {
    expect(stage(r, 'paid')).toBe(1);
    expect(stage(r, 'registered')).toBe(0);
    expect(stage(r, 'deposited')).toBe(1);
  });
  it('diagnostic → account conversion is 50 %', () => expect(r.rates.find(x => x.id === 'diag_account')!.value).toBe(50));
});
