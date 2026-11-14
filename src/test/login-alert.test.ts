import { describe, expect, it } from 'vitest';
import { deviceLabel, loginAlertNeeded } from '@/one/loginAlert';
import { parseFindings, reportLevel } from '@/one/securityCheck';

const chromeAndroid = 'Mozilla/5.0 (Linux; Android 14; SM-A146P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36';
describe('sign-in alerts', () => {
  it('names the browser and system', () => { expect(deviceLabel(chromeAndroid)).toBe('Chrome · Android'); });
  it('does not alert on the very first device of an account', () => { expect(loginAlertNeeded([], 'h1', 'CI')).toBe('NONE'); });
  it('alerts on a new device', () => { expect(loginAlertNeeded([{ device_hash: 'h1', country: 'CI' }], 'h2', 'CI')).toBe('NEW_DEVICE'); });
  it('alerts on a known device from a new country', () => { expect(loginAlertNeeded([{ device_hash: 'h1', country: 'CI' }], 'h1', 'FR')).toBe('NEW_COUNTRY'); });
  it('stays quiet on a known device and country', () => { expect(loginAlertNeeded([{ device_hash: 'h1', country: 'CI' }], 'h1', 'CI')).toBe('NONE'); });
});
describe('daily security check', () => {
  it('is ALERT as soon as one finding is an alert, WARN otherwise, OK when empty', () => {
    expect(reportLevel(parseFindings([{ level: 'WARN', key: 'a' }, { level: 'ALERT', key: 'b' }]))).toBe('ALERT');
    expect(reportLevel(parseFindings([{ level: 'WARN', key: 'a' }]))).toBe('WARN');
    expect(reportLevel(parseFindings([]))).toBe('OK');
    expect(reportLevel(parseFindings('garbage'))).toBe('OK');
  });
});
