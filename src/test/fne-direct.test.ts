import { describe, expect, it } from 'vitest';
import { fneApiUrl, parseFneResponse } from '@/one/eInvoice';

describe('envoi direct FNE', () => {
  it('accepte seulement une adresse https de la DGI', () => {
    expect(fneApiUrl('https://www.services.fne.dgi.gouv.ci/ws/')).toBe('https://www.services.fne.dgi.gouv.ci/ws');
    expect(fneApiUrl('http://www.services.fne.dgi.gouv.ci/ws')).toBeNull();
    expect(fneApiUrl('https://dgi.gouv.ci.evil.com/ws')).toBeNull();
    expect(fneApiUrl('https://54.247.95.108/ws')).toBe('https://54.247.95.108/ws');
    expect(fneApiUrl('http://54.247.95.108/ws/')).toBe('http://54.247.95.108/ws');
    expect(fneApiUrl('https://54.247.95.109/ws')).toBeNull();
    expect(fneApiUrl('http://54.247.95.108/autre')).toBeNull();
    expect(fneApiUrl('https://fne-test.example.com/ws')).toBeNull();
  });
  it('ne garde un numéro que s’il vient de la FNE', () => {
    expect(parseFneResponse({ reference: '9606123E25000000019', token: 'https://fne.dgi.gouv.ci/verification/abc' })).toEqual({ reference: '9606123E25000000019', verificationUrl: 'https://fne.dgi.gouv.ci/verification/abc', warning: null });
    expect(parseFneResponse({ message: 'ok' })).toBeNull();
  });
});
