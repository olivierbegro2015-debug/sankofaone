// @vitest-environment jsdom
// V5.4 : plus de copie en clair ni de rejeu automatique (REC-001, REC-003).
import { describe, it, expect, vi, beforeEach } from 'vitest';
const api = vi.fn();
let userId = 'account-a';
vi.mock('./api.functions', () => ({ sankofaApi: (a: unknown) => api(a) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: userId } } } }) } } }));
import { ApiRequestError, deleteLegacyAction, legacyActions, request } from './api';
const setOnline = (v: boolean) => Object.defineProperty(navigator, 'onLine', { value: v, configurable: true });
beforeEach(() => { localStorage.clear(); api.mockReset(); userId = 'account-a'; setOnline(true); });

describe('mode hors ligne V5.4', () => {
  it('ne relit aucune réponse privée en clair sans connexion', async () => {
    api.mockResolvedValueOnce({ ok: true, result: { private: 'A' } });
    await request('/v2/session');
    expect(Object.keys(localStorage).some(k => k.startsWith('one-offline-cache'))).toBe(false);
    setOnline(false);
    await expect(request('/v2/session')).rejects.toMatchObject({ status: 0, code: 'OFFLINE' });
    expect(api).toHaveBeenCalledTimes(1);
  });
  it('ne met aucune écriture en file automatique', async () => {
    setOnline(false);
    await expect(request('/r', { method: 'POST', body: '{"a":1}' })).rejects.toBeInstanceOf(ApiRequestError);
    expect(Object.keys(localStorage).filter(k => k.startsWith('one-offline-queue'))).toEqual([]);
    expect(api).not.toHaveBeenCalled();
  });
  it('signale un résultat inconnu quand la connexion coupe pendant une écriture', async () => {
    api.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(request('/r', { method: 'POST', body: '{}' })).rejects.toMatchObject({ code: 'UNKNOWN_RESULT' });
  });
  it('supprime les anciennes copies en clair V5.3', async () => {
    localStorage.setItem('one-offline-cache:account-a:/v2/session', '{"secret":1}');
    localStorage.setItem('one-offline-queue', '[]');
    api.mockResolvedValueOnce({ ok: true, result: {} });
    await request('/x');
    expect(localStorage.getItem('one-offline-cache:account-a:/v2/session')).toBeNull();
    expect(localStorage.getItem('one-offline-queue')).toBeNull();
  });
  it('garde les anciennes actions pour revue, sans contenu ni rejeu, et seulement pour leur compte', async () => {
    localStorage.setItem('one-offline-queue:account-a', JSON.stringify([{ id: 'q1', userId: 'account-a', method: 'POST', path: '/v2/businesses/b/invoices', body: { secret: 1 }, at: '2026-01-01T00:00:00Z' }]));
    api.mockResolvedValue({ ok: true, result: {} });
    await request('/x');
    expect(api).toHaveBeenCalledTimes(1);
    const list = legacyActions('account-a');
    expect(list).toHaveLength(1); expect(list[0]).not.toHaveProperty('body');
    expect(legacyActions('account-b')).toEqual([]);
    deleteLegacyAction('account-a', 'q1');
    expect(legacyActions('account-a')).toEqual([]);
  });
  it('transmet le statut, le code et les détails d’un conflit serveur', async () => {
    api.mockResolvedValueOnce({ ok: false, status: 409, code: 'REVISION_CONFLICT', message: 'conflit', details: { serverRevision: 4 } });
    await expect(request('/r', { method: 'PATCH', body: '{}' })).rejects.toMatchObject({ status: 409, code: 'REVISION_CONFLICT', details: { serverRevision: 4 } });
  });
});
