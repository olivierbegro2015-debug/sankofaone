import { describe, expect, it } from 'vitest';
import { CHANNEL_DEFAULTS, DIAL_CODES, isWaEmail, waEmail, countryOfPhone, nextDeliveryStatus, otpSendAllowed, toE164, whatsappAvailability } from './authOtp';
import { COUNTRIES } from './countries';

const ready = { ...CHANNEL_DEFAULTS, enabled: true, countries: ['CI'], testMode: false };

describe('WhatsApp security code rules', () => {
  it('knows the dialling code of all 54 countries', () => {
    expect(COUNTRIES.filter(c => !DIAL_CODES[c.code]).map(c => c.code)).toEqual([]);
  });
  it('keeps the leading 0 of 10-digit Ivorian numbers and drops trunk zeros elsewhere', () => {
    expect(toE164('07 07 12 34 56', 'CI')).toBe('+2250707123456');
    expect(toE164('0803 123 4567', 'NG')).toBe('+2348031234567');
    expect(toE164('+221 77 123 45 67', 'CI')).toBe('+221771234567');
    expect(toE164('abc', 'CI')).toBeNull();
  });
  it('finds the country of a number', () => {
    expect(countryOfPhone('+2250707123456')).toBe('CI');
    expect(countryOfPhone('+27821234567')).toBe('ZA');
  });
  it('waits 30 seconds between two codes', () => {
    const now = 1_000_000;
    expect(otpSendAllowed({ user: [now - 10_000], phone: [], ip: [] }, now)).toEqual({ ok: false, waitSeconds: 20 });
    expect(otpSendAllowed({ user: [now - 31_000], phone: [], ip: [] }, now)).toEqual({ ok: true });
  });
  it('allows at most 5 codes per number in 15 minutes, even across accounts', () => {
    const now = 10_000_000;
    const five = [1, 2, 3, 4, 5].map(i => now - i * 60_000);
    expect(otpSendAllowed({ user: [], phone: five, ip: [] }, now).ok).toBe(false);
    expect(otpSendAllowed({ user: [], phone: five.slice(0, 4), ip: [] }, now).ok).toBe(true);
  });
  it('is never available without configuration, and only in opened countries', () => {
    expect(whatsappAvailability(ready, { configured: false, phone: '+2250707123456', sentThisMonth: 0 })).toEqual({ ok: false, reason: 'not_configured' });
    expect(whatsappAvailability(ready, { configured: true, phone: '+221771234567', sentThisMonth: 0 })).toEqual({ ok: false, reason: 'country' });
    expect(whatsappAvailability(ready, { configured: true, phone: '+2250707123456', sentThisMonth: 0 })).toEqual({ ok: true });
  });
  it('restricts test mode to listed numbers', () => {
    const test = { ...ready, testMode: true, testNumbers: ['+2250707123456'] };
    expect(whatsappAvailability(test, { configured: true, phone: '+2250101010101', sentThisMonth: 0 })).toEqual({ ok: false, reason: 'test_mode' });
    expect(whatsappAvailability(test, { configured: true, phone: '+2250707123456', sentThisMonth: 0 }).ok).toBe(true);
  });
  it('stops new activations at the monthly cap but still sends sign-in codes', () => {
    const capped = { ...ready, monthlyMessageCap: 100 };
    expect(whatsappAvailability(capped, { configured: true, phone: '+2250707123456', sentThisMonth: 100 })).toEqual({ ok: false, reason: 'budget' });
    expect(whatsappAvailability(capped, { configured: true, phone: '+2250707123456', sentThisMonth: 100, essential: true }).ok).toBe(true);
  });
  it('only moves delivery states forward; failed is final', () => {
    expect(nextDeliveryStatus('delivered', 'sent')).toBe('delivered');
    expect(nextDeliveryStatus('accepted', 'read')).toBe('read');
    expect(nextDeliveryStatus('failed', 'delivered')).toBe('failed');
  });
  it('number-only accounts get an unreachable reserved address that is recognised and hidden', () => {
    expect(waEmail('+2250707123456')).toBe('wa-2250707123456@whatsapp.sankofa-one.invalid');
    expect(isWaEmail('wa-2250707123456@whatsapp.sankofa-one.invalid')).toBe(true);
    expect(isWaEmail('olivier@legalisafrica1.com')).toBe(false);
  });
});
