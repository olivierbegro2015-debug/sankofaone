import { describe, expect, it } from 'vitest';
import { attributionDecision, campaignCodeFrom, campaignInputError, campaignLink, campaignStats, canManageCampaign, isCampaignCode, keepFirstCampaign, CAMPAIGN_WINDOW_DAYS } from '@/one/campaigns';
import { sanitizeIntake } from '@/one/intake';

const DAY = 864e5;
const T0 = Date.parse('2026-11-01T10:00:00Z');

describe('Omnicanal lot 2 — campagnes', () => {
  it('the window is 30 days', () => { expect(CAMPAIGN_WINDOW_DAYS).toBe(30); });

  it('codes are 8 random characters, without ambiguous letters', () => {
    const code = campaignCodeFrom(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 255]));
    expect(isCampaignCode(code)).toBe(true);
    expect(code).not.toMatch(/[01ilo]/);
    expect(isCampaignCode('ABCDEFGH')).toBe(false);
  });

  it('the QR link carries only the country page and the code', () => {
    const link = campaignLink('https://www.sankofaone.com/', 'CI', 'abcd2345');
    expect(link).toBe('https://www.sankofaone.com/pays/ci?campagne=abcd2345');
  });

  it('a country admin manages only their country; the global admin manages all', () => {
    expect(canManageCampaign({ global: false, countries: ['CI'] }, 'CI')).toBe(true);
    expect(canManageCampaign({ global: false, countries: ['CI'] }, 'SN')).toBe(false);
    expect(canManageCampaign({ global: true, countries: [] }, 'SN')).toBe(true);
  });

  it('a campaign needs a name, a country and a channel (no SMS channel)', () => {
    expect(campaignInputError({ name: 'Affiches Adjamé', country: 'CI', channel: 'AFFICHE' })).toBeNull();
    expect(campaignInputError({ name: 'A', country: 'CI', channel: 'AFFICHE' })).not.toBeNull();
    expect(campaignInputError({ name: 'Test', country: 'CI', channel: 'SMS' })).not.toBeNull();
  });

  it('the first campaign seen stays for 30 days, then a new one can replace it', () => {
    expect(keepFirstCampaign({}, 'aaaa2222', T0)).toEqual({ campaign: 'aaaa2222', campaignAt: T0 });
    expect(keepFirstCampaign({ campaign: 'aaaa2222', campaignAt: T0 }, 'bbbb3333', T0 + 29 * DAY)).toEqual({ campaign: 'aaaa2222', campaignAt: T0 });
    expect(keepFirstCampaign({ campaign: 'aaaa2222', campaignAt: T0 }, 'bbbb3333', T0 + 31 * DAY)).toEqual({ campaign: 'bbbb3333', campaignAt: T0 + 31 * DAY });
  });

  it('a signup counts only if the account was created after the arrival and within 30 days', () => {
    const base = { capturedAtMs: T0, nowMs: T0 + 2 * DAY, campaign: { active: true }, alreadyAttributed: false };
    expect(attributionDecision({ ...base, accountCreatedAtMs: T0 + DAY })).toEqual({ ok: true });
    expect(attributionDecision({ ...base, accountCreatedAtMs: T0 - 5 * DAY })).toEqual({ ok: false, reason: 'ACCOUNT_BEFORE' });
    expect(attributionDecision({ ...base, nowMs: T0 + 40 * DAY, accountCreatedAtMs: T0 + 31 * DAY })).toEqual({ ok: false, reason: 'EXPIRED' });
  });

  it('a cut campaign, an unknown code or a second campaign never counts', () => {
    const base = { capturedAtMs: T0, accountCreatedAtMs: T0 + DAY, nowMs: T0 + 2 * DAY };
    expect(attributionDecision({ ...base, campaign: { active: false }, alreadyAttributed: false })).toEqual({ ok: false, reason: 'INACTIVE' });
    expect(attributionDecision({ ...base, campaign: null, alreadyAttributed: false })).toEqual({ ok: false, reason: 'UNKNOWN' });
    expect(attributionDecision({ ...base, campaign: { active: true }, alreadyAttributed: true })).toEqual({ ok: false, reason: 'ALREADY' });
  });

  it('a date in the future is refused', () => {
    expect(attributionDecision({ capturedAtMs: T0 + DAY, accountCreatedAtMs: T0 + DAY, nowMs: T0, campaign: { active: true }, alreadyAttributed: false })).toEqual({ ok: false, reason: 'FUTURE' });
  });

  it('figures: signups, dossiers opened by those accounts, confirmed payments only', () => {
    const stats = campaignStats({
      attributions: [{ campaign_id: 'c1', user_id: 'u1' }, { campaign_id: 'c1', user_id: 'u2' }],
      owners: [{ user_id: 'u1', business_id: 'b1' }, { user_id: 'u2', business_id: 'b2' }],
      formalizations: [{ business_id: 'b1' }],
      payments: [{ user_id: 'u1', status: 'PAID' }, { user_id: 'u2', status: 'PENDING' }, { user_id: 'u9', status: 'PAID' }],
    });
    expect(stats.get('c1')).toEqual({ signups: 2, dossiers: 1, paid: 1 });
  });

  it('the device keeps the arrival date and the sent flag', () => {
    const i = sanitizeIntake({ correlationId: '3f1d2c4b-1a2b-4c3d-8e9f-0a1b2c3d4e5f', channel: 'web', campaign: 'aaaa2222', campaignAt: T0, campaignSent: true, name: 'Awa' });
    expect(i).toMatchObject({ campaign: 'aaaa2222', campaignAt: T0, campaignSent: true });
    expect(JSON.stringify(i)).not.toContain('Awa');
  });
});
