// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
const api = vi.fn();
let userId = 'account-a';
vi.mock('./api.functions', () => ({ sankofaApi: (a: unknown) => api(a) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: userId } } } }) } },
}));
import { request, flushQueue, pendingCount } from './api';
const setOnline = (v: boolean) => Object.defineProperty(navigator, 'onLine', { value: v, configurable: true });
beforeEach(() => { localStorage.clear(); api.mockReset(); userId = 'account-a'; setOnline(true); });

describe('V5.4 mode hors ligne sécurisé : aucune répétition dangereuse', () => {
  it('utilise l’API authentifiée pour une consultation en ligne', async () => {
    api.mockResolvedValueOnce({ ok: true, result: { n: 1 } });
    expect(await request('/v2/notifications')).toEqual({ n: 1 });
    expect(api).toHaveBeenCalledWith({ data: { method: 'GET', path: '/v2/notifications', body: undefined } });
  });
  it('ne stocke plus les réponses API privées en clair dans localStorage', async () => {
    localStorage.setItem('one-offline-cache:user:account-a:/v2/session', '{"private":"old"}');
    api.mockResolvedValueOnce({ ok: true, result: { secret: 'unseen' } });
    await request('/v2/session');
    expect(localStorage.getItem('one-offline-cache:user:account-a:/v2/session')).toBeNull();
    expect(JSON.stringify(localStorage)).not.toContain('unseen');
  });
  it('refuse une lecture hors ligne non activée, au lieu de restituer un cache non chiffré', async () => {
    setOnline(false);
    await expect(request('/v2/notifications')).rejects.toThrow();
    expect(api).not.toHaveBeenCalled();
  });
  it('refuse les POST/PATCH/DELETE hors ligne et ne crée aucune file de rejeu implicite', async () => {
    setOnline(false);
    for (const method of ['POST', 'PATCH', 'DELETE']) {
      await expect(request('/v2/payments', { method, body: '{"amount":1}' })).rejects.toThrow('exige une connexion');
    }
    expect(pendingCount()).toBe(0);
    expect(api).not.toHaveBeenCalled();
  });
  it('préserve les opérations legacy non traitées sans jamais les envoyer automatiquement', async () => {
    const legacy = '[{"id":"old","userId":"account-a","method":"POST","path":"/r"}]';
    localStorage.setItem('one-offline-queue:account-a', legacy);
    expect((await flushQueue()).sent).toBe(0);
    expect(api).not.toHaveBeenCalled();
    expect(localStorage.getItem('one-offline-queue:account-a')).toBe(legacy);
  });
  it('refuse une écriture ambiguë sans jamais la répéter', async () => {
    api.mockRejectedValueOnce(new TypeError('connection lost'));
    await expect(request('/r', { method: 'POST' })).rejects.toThrow('aucune répétition automatique');
    expect((await flushQueue()).sent).toBe(0);
    expect(api).toHaveBeenCalledTimes(1);
  });
  it('ne réutilise aucun cache non chiffré entre comptes', async () => {
    api.mockResolvedValueOnce({ ok: true, result: { user: 'account-a' } });
    await request('/v2/session');
    userId = 'account-b';
    setOnline(false);
    await expect(request('/v2/session')).rejects.toThrow();
    expect(api).toHaveBeenCalledTimes(1);
  });
});
