import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRIMARY_PUBLIC_URL, publicBaseUrl } from './publicUrl';

describe('adresse publique du site', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('utilise https://sankofaone.com par défaut', () => {
    vi.stubEnv('SANKOFA_PUBLIC_URL', '');
    expect(PRIMARY_PUBLIC_URL).toBe('https://sankofaone.com');
    expect(publicBaseUrl()).toBe('https://sankofaone.com');
  });

  it('refuse une adresse de prévisualisation et garde sankofaone.com', () => {
    vi.stubEnv('SANKOFA_PUBLIC_URL', 'https://id-preview--abc.lovable.app');
    expect(publicBaseUrl()).toBe('https://sankofaone.com');
  });
});
