// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
const api = vi.fn();
vi.mock('./api.functions', () => ({ sankofaApi: (a: unknown) => api(a) }));
import { request, flushQueue, pendingCount, QueuedOffline } from './api';
const setOnline = (v: boolean) => Object.defineProperty(navigator, 'onLine', { value: v, configurable: true });
beforeEach(() => { localStorage.clear(); api.mockReset(); setOnline(true); });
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
});
