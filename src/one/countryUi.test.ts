import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './countries';
import { fiscalId } from './fiscalId';
import { aiLabel } from './djeliPersona';
import { countryTheme } from './countryTheme';
import { maskPhone, normalizePhone, sendAllowed, SMS_RESEND_DELAY_MS } from './smsFactor';

describe('country-specific presentation', () => {
  it('names the tax identifier per country', () => {
    expect(fiscalId('CI').short).toBe('NCC');
    expect(fiscalId('SN').short).toBe('NINEA');
    expect(fiscalId('BF').short).toBe('IFU');
    expect(fiscalId('CM').short).toBe('NIU');
    expect(fiscalId('KE').short).toBe('KRA PIN');
    for (const c of COUNTRIES) expect(fiscalId(c.code).short.length).toBeGreaterThan(1);
  });
  it('labels the assistant « <local name> Sankofa One IA »', () => {
    expect(aiLabel('CI')).toBe('Djeli Sankofa One IA');
    expect(aiLabel('MA')).toBe('Rawi Sankofa One IA');
    expect(aiLabel('GH')).toBe('Okyeame Sankofa One IA');
  });
  it('derives different accent colours from each flag', () => {
    expect(countryTheme('CI')['--c5-accent']).not.toBe(countryTheme('MA')['--c5-accent']);
    expect(countryTheme('KE')['--c5-accent']).not.toContain('#000000');
  });
});

describe('SMS second factor rules', () => {
  it('accepts international numbers only', () => {
    expect(normalizePhone('+225 07 07 12 34 56')).toBe('+2250707123456');
    expect(normalizePhone('00225 0707123456')).toBe('+2250707123456');
    expect(normalizePhone('0707123456')).toBeNull();
  });
  it('masks the phone number', () => { expect(maskPhone('+2250707123456')).toBe('+225 •••• 56'); });
  it('waits 30 seconds between codes and allows at most 5 per 15 minutes', () => {
    const now = 1_000_000_000;
    expect(sendAllowed([now - SMS_RESEND_DELAY_MS + 1000], now).ok).toBe(false);
    expect(sendAllowed([now - 60_000], now).ok).toBe(true);
    expect(sendAllowed([1, 2, 3, 4, 5].map(i => now - i * 60_000), now).ok).toBe(false);
  });
});
