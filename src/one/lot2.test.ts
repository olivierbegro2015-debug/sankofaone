import { describe, expect, it } from 'vitest';
import { capabilityMatrix, matrixRow } from './capabilityMatrix';
import { batchError, entrepreneurMayPay, itemStage, parseBatchLines } from './partnerBatch';
import { activeAt, dueMilestones, followupMessage } from './followup';
import { claimError } from './existingRegistration';
import { evidenceError, formalizationNextAction } from './compliance';
import { toCsv } from './csv';
import { funnelReport } from './funnel';

const ctx = { whatsappVerified: false, partnersByCountry: { SN: 2 } };

describe('country × service × channel matrix', () => {
  it('covers the 54 countries and never authorises an automated filing', () => {
    const m = capabilityMatrix(ctx);
    expect(m).toHaveLength(54);
    expect(m.every(r => r.services.DEPOT_AUTORISE !== 'VALIDATED')).toBe(true);
  });
  it('only the Côte d’Ivoire pilot has validated diagnostic and generation', () => {
    expect(matrixRow('CI', ctx)!.services).toMatchObject({ DIAGNOSTIC_VALIDE: 'VALIDATED', GENERATION_VALIDEE: 'VALIDATED', DEPOT_AUTORISE: 'STAFF' });
    expect(matrixRow('SN', ctx)!.services.DIAGNOSTIC_VALIDE).toBe('PREPARATORY');
    expect(matrixRow('SN', ctx)!.services.GENERATION_VALIDEE).toBe('PREPARATORY');
  });
  it('WhatsApp stays « Démonstration » until a real message was processed', () => {
    expect(matrixRow('CI', ctx)!.channels.whatsapp).toBe('DEMO');
    expect(matrixRow('CI', { ...ctx, whatsappVerified: true })!.channels.whatsapp).toBe('ACTIVE');
    expect(matrixRow('SN', ctx)!.channels.partner).toBe('ACTIVE');
    expect(matrixRow('GH', ctx)!.channels.partner).toBe('NONE');
  });
});

describe('partner batches', () => {
  const item = { firstName: 'Awa', activity: 'Couture', city: 'Abidjan', intent: 'ALREADY_OPERATING' as const, mandateConfirmed: true };
  it('requires an individual mandate for every entrepreneur', () => {
    expect(batchError({ label: 'Coopérative', billing: 'ENTREPRENEUR', items: [{ ...item, mandateConfirmed: false }] })).toMatch(/mandat individuel/);
    expect(batchError({ label: 'Coopérative', billing: 'ENTREPRENEUR', items: [item] })).toBeNull();
  });
  it('refuses phone numbers or e-mails in a batch', () => {
    expect(batchError({ label: 'Lot', billing: 'ENTREPRENEUR', items: [{ ...item, firstName: 'Awa 0700000000' }] })).toMatch(/téléphone/);
    expect(batchError({ label: 'Lot', billing: 'ENTREPRENEUR', items: [{ ...item, city: 'awa@mail.ci' }] })).toMatch(/e-mail/);
  });
  it('partner billing needs a billing convention, and the entrepreneur is then never charged the same fee', () => {
    expect(batchError({ label: 'Lot', billing: 'PARTNER', items: [item] })).toMatch(/convention/);
    expect(batchError({ label: 'Lot', billing: 'PARTNER', conventionReference: 'CONV-2026-01', items: [item] })).toBeNull();
    expect(entrepreneurMayPay('FORMALISATION', true)).toBe(false);
    expect(entrepreneurMayPay('TPE', true)).toBe(true);
    expect(entrepreneurMayPay('FORMALISATION', false)).toBe(true);
  });
  it('caps a batch at 50 entrepreneurs', () => {
    expect(batchError({ label: 'Lot', billing: 'ENTREPRENEUR', items: Array(51).fill(item) })).toMatch(/50/);
  });
  it('reads pasted lines', () => {
    expect(parseBatchLines('Awa; Couture; Abidjan\nKoffi;Garage;Bouaké;déjà enregistrée', true)).toEqual([
      { firstName: 'Awa', activity: 'Couture', city: 'Abidjan', intent: 'ALREADY_OPERATING', mandateConfirmed: true },
      { firstName: 'Koffi', activity: 'Garage', city: 'Bouaké', intent: 'ALREADY_REGISTERED', mandateConfirmed: true },
    ]);
  });
  it('shows progress only, and « registered » only after the official proof', () => {
    const now = Date.parse('2026-11-11T00:00:00Z');
    expect(itemStage({ status: 'INVITED', expiresAt: '2026-11-01T00:00:00Z', linked: false }, null, now)).toBe('EXPIRED');
    expect(itemStage({ status: 'LINKED', expiresAt: '2026-12-01T00:00:00Z', linked: true }, 'APPROVED', now)).toBe('IN_REVIEW');
    expect(itemStage({ status: 'LINKED', expiresAt: '2026-12-01T00:00:00Z', linked: true }, 'OFFICIAL_PROOF_RECORDED', now)).toBe('REGISTERED');
  });
});

describe('J7 / J30 / J90 follow-up', () => {
  const proof = '2026-08-01T00:00:00Z';
  it('reaches milestones once', () => {
    expect(dueMilestones(proof, new Set(), Date.parse('2026-08-05T00:00:00Z'))).toEqual([]);
    expect(dueMilestones(proof, new Set(), Date.parse('2026-09-01T00:00:00Z'))).toEqual(['D7', 'D30']);
    expect(dueMilestones(proof, new Set(['D7', 'D30']), Date.parse('2026-11-01T00:00:00Z'))).toEqual(['D90']);
  });
  it('an account used only in the first month is not active at J90 (dormant ≠ active)', () => {
    const activity = ['2026-08-10T00:00:00Z'];
    expect(activeAt(proof, 'D30', activity)).toBe(true);
    expect(activeAt(proof, 'D90', activity)).toBe(false);
    expect(activeAt(proof, 'D90', ['2026-10-15T00:00:00Z'])).toBe(true);
  });
  it('mentions subscriptions only as an option, and not to subscribers', () => {
    expect(followupMessage('D30', false, false).body).toContain('sans engagement');
    expect(followupMessage('D30', false, true).body).not.toContain('TPE');
  });
  it('feeds activation J30 and retention J90 in the dashboard, excluding tests', () => {
    const b = (id: string, is_test = false) => ({ id, country: 'CI', initial_intent: null, onboarding_channel: 'web', is_test, created_at: '2026-08-01' });
    const r = funnelReport({ events: [], businesses: [b('a'), b('b'), b('t', true)], formalizations: [], payments: [],
      followups: [{ business_id: 'a', milestone: 'D30', active: true }, { business_id: 'b', milestone: 'D30', active: false }, { business_id: 't', milestone: 'D30', active: true }, { business_id: 'a', milestone: 'D90', active: false }] });
    expect(r.rates.find(x => x.id === 'activation_30d')!.value).toBe(50);
    expect(r.rates.find(x => x.id === 'retention_90d')!.value).toBe(0);
  });
  it('counts a subscription paid by the owner’s account for the owner’s business', () => {
    const r = funnelReport({ events: [], businesses: [{ id: 'a', country: 'SN', initial_intent: null, onboarding_channel: 'web', is_test: false, created_at: '2026-08-01' }], formalizations: [],
      payments: [{ business_id: null, user_id: 'u1', product: 'TPE', status: 'PAID' }, { business_id: null, user_id: 'u1', product: 'PME', status: 'PENDING' }], memberships: [{ user_id: 'u1', business_id: 'a' }] });
    expect(r.stages.find(s => s.id === 'subscribed')!.count).toBe(1);
  });
});

describe('already registered companies', () => {
  it('only the team confirms, directly from review to official proof, with an authenticity check', () => {
    expect(formalizationNextAction('IN_REVIEW', 'EXISTING_REGISTRATION')).toBe('OFFICIAL_PROOF_RECORDED');
    expect(formalizationNextAction('IN_REVIEW')).toBeNull();
    expect(evidenceError('IN_REVIEW', 'OFFICIAL_PROOF_RECORDED', {}, true, 'EXISTING_REGISTRATION')).toMatch(/autorité émettrice/);
    expect(evidenceError('IN_REVIEW', 'OFFICIAL_PROOF_RECORDED', { authenticityConfirmed: true }, true, 'EXISTING_REGISTRATION')).toBe('');
    expect(evidenceError('IN_REVIEW', 'OFFICIAL_PROOF_RECORDED', { authenticityConfirmed: true }, true)).not.toBe('');
  });
  it('the client claim needs choice C, a reference and the certificate', () => {
    const base = { intent: 'ALREADY_REGISTERED', reference: 'CI-ABJ-2024-B-1234', hasDocument: true, alreadyFormed: false, pending: false };
    expect(claimError(base)).toBeNull();
    expect(claimError({ ...base, intent: 'NEW_ACTIVITY' })).not.toBeNull();
    expect(claimError({ ...base, hasDocument: false })).toMatch(/certificat/);
    expect(claimError({ ...base, pending: true })).toMatch(/en cours/);
  });
});

describe('CSV export', () => {
  it('neutralises spreadsheet formulas and quotes separators', () => {
    const csv = toCsv(['a', 'b'], [['=HYPERLINK("x")', 'x;y']]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('"x;y"');
  });
});
