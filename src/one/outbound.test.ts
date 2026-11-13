import { describe, expect, it, vi } from 'vitest';
import { OUTBOUND, validReference } from './outbound';
import { outboundCall, outboundConfigured, outboundPing } from './outbound.server';
import { INTEGRATIONS, integrationState } from './integrations';
import { alertFor } from './alerts';
import { eventForAction } from './apiAccess';

const env = { ONECI_API_URL: 'https://api.oneci.test/v1', ONECI_API_KEY: 'k', SN_DESK_API_URL: 'https://desk.sn.test', SN_DESK_API_KEY: 'k2' };
const ok = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body)));

describe('adaptateurs API préparés', () => {
  it('chaque administration et partenaire financier a un adaptateur prêt', () => {
    const admins = INTEGRATIONS.filter(i => i.family === 'ADMINISTRATION');
    expect(admins.every(i => i.adapter)).toBe(true);
    for (const id of ['CI_ONECI', 'CI_EJUSTICE', 'CI_LAPOSTE', 'CI_DGI', 'CI_PME', 'EGUFE', 'SN_DESK', 'BANKS', 'MICROFINANCE', 'INSURANCE']) {
      const i = INTEGRATIONS.find(x => x.id === id)!;
      expect(integrationState(i, () => false)).toBe('READY');
      expect(integrationState(i, () => true)).toBe('ACTIVE');
    }
  });
  it('reste inactif sans adresse ni clé', async () => {
    expect(outboundConfigured('CI_ONECI', {})).toBe(false);
    await expect(outboundCall('CI_ONECI', 'verify-identity', { idempotencyKey: 'x' }, {})).rejects.toThrow('non activé');
  });
  it('envoie en POST avec clé d’idempotence et lit la référence', async () => {
    const f = ok({ id: 'ONE-1', status: 'RECEIVED' });
    const r = await outboundCall('CI_ONECI', 'verify-identity', { idempotencyKey: 'b1:CI_ONECI:verify-identity:', payload: { name: 'A' } }, env, f as unknown as typeof fetch);
    expect(r.reference).toBe('ONE-1');
    const [url, init] = f.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe('https://api.oneci.test/v1/identity/verifications');
    expect((init.headers as Record<string, string>)['idempotency-key']).toBe('b1:CI_ONECI:verify-identity:');
  });
  it('suit un dossier en GET et refuse une référence douteuse', async () => {
    const f = ok({ status: 'IN_PROGRESS' });
    await outboundCall('SN_DESK', 'status', { reference: 'SN-22', idempotencyKey: 'x' }, env, f as unknown as typeof fetch);
    expect(String((f.mock.calls[0] as unknown as [URL])[0])).toBe('https://desk.sn.test/dossiers/SN-22');
    await expect(outboundCall('SN_DESK', 'status', { reference: '../admin', idempotencyKey: 'x' }, env)).rejects.toThrow('invalide');
  });
  it('refuse le HTTP simple et signale un refus du service', async () => {
    await expect(outboundPing('CI_ONECI', { ...env, ONECI_API_URL: 'http://x' })).rejects.toThrow('HTTPS');
    const f = vi.fn(async () => new Response(JSON.stringify({ message: 'clé invalide' }), { status: 401 }));
    await expect(outboundCall('CI_ONECI', 'verify-identity', { idempotencyKey: 'x' }, env, f as unknown as typeof fetch)).rejects.toThrow('401');
  });
  it('toute transmission de données client exige l’accord', () => {
    for (const a of Object.values(OUTBOUND)) for (const o of a.ops) if (o.method === 'POST') expect(o.consent).toBe(true);
    expect(validReference('A.B-1')).toBe(true);
    expect(validReference('a/b')).toBe(false);
  });
  it('les appels journalisés ne déclenchent ni alerte client ni webhook partenaire', () => {
    for (const a of ['INTEGRATION_SENT', 'INTEGRATION_CHECKED', 'INTEGRATION_FAILED']) { expect(alertFor(a)).toBeNull(); expect(eventForAction(a)).toBeNull(); }
  });
});
