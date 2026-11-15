import { beforeAll, describe, expect, it } from 'vitest';
import { parseVerifyToken, sha256Bytes } from '@/one/verification';
import { verificationToken, verificationUrl, verifyVerificationToken } from '@/one/verification.server';

const ID = '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
beforeAll(() => { process.env['TRACKING_SECRET'] = 'test-secret-for-verification'; delete process.env['SANKOFA_PUBLIC_URL']; });

describe('signed document verification QR', () => {
  it('points to the primary public address', async () => {
    expect(await verificationUrl('d', ID)).toMatch(/^https:\/\/www\.sankofaone\.com\/verifier\/d\.3f2b1c4d-/);
  });
  it('accepts its own token and rejects a forged or switched one', async () => {
    const t = await verificationToken('d', ID);
    expect(await verifyVerificationToken(t)).toEqual({ kind: 'd', id: ID });
    expect(await verifyVerificationToken(t.replace(/^d\./, 'p.'))).toBeNull();
    expect(await verifyVerificationToken(`d.${ID}.AAAAAAAAAAAAAAAAAAAAAA`)).toBeNull();
    expect(parseVerifyToken('d.not-a-uuid.x')).toBeNull();
  });
  it('hashes the visitor file locally with SHA-256', async () => {
    expect(await sha256Bytes(new TextEncoder().encode('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
