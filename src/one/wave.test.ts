import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { parseWaveSignature, waveStatus } from './wave';
import { verifyWaveSignature } from './wave.server';
import { pickProvider } from './cinetpay';

const base = { cinetpayReady: false, cinetpaySwitch: false, isAdmin: false, joonapayReady: true };
describe('Wave Business', () => {
  it('reste éteint tant que l’interrupteur est fermé (sauf essai admin)', () => {
    expect(pickProvider({ ...base, waveReady: true, waveSwitch: false })).toBe('joonapay');
    expect(pickProvider({ ...base, waveReady: true, waveSwitch: false, isAdmin: true })).toBe('wave');
    expect(pickProvider({ ...base, waveReady: true, waveSwitch: true, amount: 20000 })).toBe('wave');
    expect(pickProvider({ ...base, waveReady: false, waveSwitch: true })).toBe('joonapay');
  });
  it('payé seulement si succeeded, XOF et montant exact', () => {
    expect(waveStatus({ payment_status: 'succeeded', currency: 'XOF', amount: '20000' }, 20000)).toBe('PAID');
    expect(waveStatus({ payment_status: 'succeeded', currency: 'XOF', amount: '100' }, 20000)).toBe('PENDING');
    expect(waveStatus({ payment_status: 'succeeded', currency: 'EUR', amount: '20000' }, 20000)).toBe('PENDING');
    expect(waveStatus({ payment_status: 'cancelled' }, 20000)).toBe('FAILED');
  });
  it('vérifie la signature Wave et refuse les vieilles ou fausses', async () => {
    const now = 1_765_000_000_000, t = String(now / 1000), raw = '{"type":"checkout.session.completed"}';
    const v1 = createHmac('sha256', 'sec').update(t + raw).digest('hex');
    expect(await verifyWaveSignature(raw, `t=${t},v1=${v1}`, 'sec', now)).toBe(true);
    expect(await verifyWaveSignature(raw + ' ', `t=${t},v1=${v1}`, 'sec', now)).toBe(false);
    expect(await verifyWaveSignature(raw, `t=${t},v1=${v1}`, 'sec', now + 600_000)).toBe(false);
    expect(parseWaveSignature('nope')).toBeNull();
  });
});
