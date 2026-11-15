import { describe, expect, it } from 'vitest';
import { sha256Hex, toHex } from '@/one/hash';

describe('shared SHA-256 helpers', () => {
  it('hashes a string like the standard test vector', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('gives the same hash for the string and its UTF-8 bytes', async () => {
    expect(await sha256Hex(new TextEncoder().encode('Sankofa One – é'))).toBe(await sha256Hex('Sankofa One – é'));
  });
  it('pads every byte to two hex characters', () => {
    expect(toHex(new Uint8Array([0, 10, 255]).buffer)).toBe('000aff');
  });
});
