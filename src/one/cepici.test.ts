import { describe, it, expect, vi } from 'vitest';
import { cepiciConfigured, cepiciSubmit } from './cepici.server';
const payload = { dossierId: 'd1', businessName: 'Atelier', legalForm: 'SARLU', city: 'Abidjan', activity: 'Couture', documents: [] };
const env = { CEPICI_API_URL: 'https://api.cepici.test/v1', CEPICI_API_KEY: 'k' };
describe('API CEPICI', () => {
  it('reste inactive sans identifiants', async () => {
    expect(cepiciConfigured({})).toBe(false);
    await expect(cepiciSubmit(payload, {})).rejects.toThrow('non activée');
  });
  it('dépose et retourne la référence, avec clé d’idempotence', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ reference: 'CEP-2026-001', receivedAt: '2026-11-04T20:00:00Z' })));
    const r = await cepiciSubmit(payload, env, f as unknown as typeof fetch);
    expect(r.reference).toBe('CEP-2026-001');
    const [url, init] = f.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe('https://api.cepici.test/v1/deposits');
    expect((init.headers as Record<string, string>)['idempotency-key']).toBe('d1');
  });
  it('refuse une URL non HTTPS et une réponse sans référence', async () => {
    await expect(cepiciSubmit(payload, { ...env, CEPICI_API_URL: 'http://x' })).rejects.toThrow('HTTPS');
    const f = vi.fn(async () => new Response('{}'));
    await expect(cepiciSubmit(payload, env, f as unknown as typeof fetch)).rejects.toThrow('sans référence');
  });
  it('signale un refus du CEPICI', async () => {
    const f = vi.fn(async () => new Response('no', { status: 422 }));
    await expect(cepiciSubmit(payload, env, f as unknown as typeof fetch)).rejects.toThrow('422');
  });
});

import { cepiciStatus } from './cepici.server';
import { INTEGRATIONS, integrationState } from './integrations';
describe('suivi API CEPICI', () => {
  it('lit le statut d’un dépôt en lecture seule', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ status: 'IN_PROGRESS', updatedAt: '2026-11-13T10:00:00Z' })));
    const r = await cepiciStatus('CEP-2026-001', env, f as unknown as typeof fetch);
    expect(r.status).toBe('IN_PROGRESS');
    const [url, init] = f.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe('https://api.cepici.test/v1/deposits/CEP-2026-001');
    expect(init.method).toBeUndefined();
  });
  it('un statut inconnu reste UNKNOWN', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ status: 'IMMATRICULE_OK' })));
    expect((await cepiciStatus('X1', env, f as unknown as typeof fetch)).status).toBe('UNKNOWN');
  });
  it('refuse une référence douteuse et reste inactif sans identifiants', async () => {
    await expect(cepiciStatus('../admin', env)).rejects.toThrow('invalide');
    await expect(cepiciStatus('X1', {})).rejects.toThrow('non activée');
  });
  it('apparaît « prêt, identifiants attendus » puis « branché » avec la clé', () => {
    const i = INTEGRATIONS.find(x => x.id === 'CI_CEPICI')!;
    expect(integrationState(i, () => false)).toBe('READY');
    expect(integrationState(i, () => true)).toBe('ACTIVE');
  });
});
