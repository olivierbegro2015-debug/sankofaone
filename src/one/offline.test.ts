// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
const api = vi.fn();
let userId = 'account-a';
vi.mock('./api.functions', () => ({ sankofaApi: (a: unknown) => api(a) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: userId } } } }) } } }));
import { request, flushQueue, pendingCount, QueuedOffline } from './api';
const setOnline = (v: boolean) => Object.defineProperty(navigator, 'onLine', { value: v, configurable: true });
beforeEach(() => { localStorage.clear(); api.mockReset(); userId = 'account-a'; setOnline(true); });
describe('mode hors ligne', () => {
  it('relit la dernière donnée enregistrée sans connexion', async () => {
    api.mockResolvedValueOnce({ ok: true, result: { n: 1 } });
    await request('/x');
    setOnline(false); api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await request('/x')).toEqual({ n: 1 });
  });
  it('met en attente puis envoie au retour du réseau', async () => {
    setOnline(false);
    await expect(request('/r', { method: 'POST', body: '{"a":1}' })).rejects.toBeInstanceOf(QueuedOffline);
    expect(pendingCount()).toBe(1);
    setOnline(true); api.mockResolvedValueOnce({ ok: true, result: {} });
    expect((await flushQueue()).sent).toBe(1);
    expect(pendingCount()).toBe(0);
    expect(api).toHaveBeenCalledWith({ data: { method: 'POST', path: '/r', body: { a: 1 } } });
  });
  it('does not show one account cached session to another account', async () => {
    api.mockResolvedValueOnce({ ok: true, result: { private: 'A' } });
    await request('/v2/session');
    userId = 'account-b'; setOnline(false); api.mockRejectedValueOnce(new TypeError('offline'));
    await expect(request('/v2/session')).rejects.toThrow('aucune donnée');
  });
  it('does not replay another account queued action', async () => {
    setOnline(false); await expect(request('/r', { method: 'POST' })).rejects.toBeInstanceOf(QueuedOffline);
    userId = 'account-b'; setOnline(true);
    expect((await flushQueue()).sent).toBe(0); expect(api).not.toHaveBeenCalled();
  });
  it('retains actions rejected by a temporary server error', async () => {
    setOnline(false); await expect(request('/r', { method: 'POST' })).rejects.toBeInstanceOf(QueuedOffline);
    setOnline(true); api.mockResolvedValueOnce({ ok: false, status: 500, message: 'retry' });
    expect((await flushQueue()).sent).toBe(0); expect(pendingCount()).toBe(1);
  });
  it('does not queue ambiguous writes after a lost response', async () => {
    api.mockRejectedValueOnce(new TypeError('connection lost'));
    await expect(request('/r', { method: 'POST' })).rejects.toThrow('peut-être');
    expect(pendingCount()).toBe(0);
  });
  it('does not automatically repeat an interrupted queued action', async () => {
    setOnline(false); await expect(request('/r', { method: 'POST' })).rejects.toBeInstanceOf(QueuedOffline);
    setOnline(true); api.mockRejectedValueOnce(new TypeError('lost response'));
    await flushQueue(); await flushQueue();
    expect(api).toHaveBeenCalledTimes(1); expect(pendingCount()).toBe(1);
  });
});
