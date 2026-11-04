import { describe, it, expect, beforeAll } from 'vitest';
import { trackingToken, verifyTrackingToken } from './trackingToken.server';
beforeAll(() => { process.env['TRACKING_SECRET'] = 'test-secret-value-1234567890'; });
const id = '123e4567-e89b-42d3-a456-426614174000';
describe('jeton de suivi QR', () => {
  it('accepte un jeton signé', async () => { expect(await verifyTrackingToken(await trackingToken(id))).toBe(id); });
  it('refuse un jeton modifié ou fabriqué', async () => {
    const t = await trackingToken(id);
    expect(await verifyTrackingToken(t.replace(id, '123e4567-e89b-42d3-a456-426614174001'))).toBeNull();
    expect(await verifyTrackingToken(`${id}.${'A'.repeat(32)}`)).toBeNull();
  });
});
