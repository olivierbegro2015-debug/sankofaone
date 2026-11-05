import { describe, it, expect } from 'vitest';
import { verifyJoonapaySignature, joonapayStatus } from './joonapay.server';
const sign = async (b: string, s: string) => { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(s), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(b))), x => x.toString(16).padStart(2, '0')).join(''); };
describe('joonapay', () => {
  it('accepts a valid signature and rejects a tampered body', async () => {
    const sig = await sign('{"a":1}', 'sec');
    expect(await verifyJoonapaySignature('{"a":1}', sig, 'sec')).toBe(true);
    expect(await verifyJoonapaySignature('{"a":2}', sig, 'sec')).toBe(false);
    expect(await verifyJoonapaySignature('{"a":1}', null, 'sec')).toBe(false);
  });
  it('marks paid only for the full expected XOF amount', () => {
    expect(joonapayStatus({ payment_status: 'PAID', paid_amount: 5000, currency: 'XOF' }, 5000)).toBe('PAID');
    expect(joonapayStatus({ payment_status: 'PAID', paid_amount: 4000, currency: 'XOF' }, 5000)).toBe('PENDING');
    expect(joonapayStatus({ status: 'EXPIRED' }, 5000)).toBe('FAILED');
  });
});
