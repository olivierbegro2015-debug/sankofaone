import { describe, expect, it } from 'vitest';
import { dataSaverActive, parseDataSaverChoice, slowConnection } from '@/one/dataSaver';

describe('data saver', () => {
  it('reads the saved choice from the cookie value', () => {
    expect(parseDataSaverChoice('1')).toBe('on');
    expect(parseDataSaverChoice('0')).toBe('off');
    expect(parseDataSaverChoice(undefined)).toBe('auto');
    expect(parseDataSaverChoice('yes')).toBe('auto');
  });
  it('an explicit choice wins over the phone and the network', () => {
    expect(dataSaverActive('off', { saveDataHeader: true, conn: { effectiveType: '2g' } })).toBe(false);
    expect(dataSaverActive('on', { conn: { effectiveType: '4g' } })).toBe(true);
  });
  it('without a choice, follows the phone data saver or a slow network', () => {
    expect(dataSaverActive('auto', { saveDataHeader: true })).toBe(true);
    expect(dataSaverActive('auto', { conn: { saveData: true, effectiveType: '4g' } })).toBe(true);
    expect(dataSaverActive('auto', { conn: { effectiveType: '3g' } })).toBe(true);
    expect(dataSaverActive('auto', { conn: { effectiveType: '4g' } })).toBe(false);
    expect(slowConnection(undefined)).toBe(false);
  });
});
