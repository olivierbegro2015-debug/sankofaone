import { describe, expect, it, vi } from 'vitest';
vi.mock('./api.functions', () => ({ sankofaApi: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: vi.fn() } } }));
const { isCacheableRead } = await import('./api');
const id = '1dafa66d-3f05-437e-8534-7617a37a598e';

describe('lectures gardées en mémoire', () => {
  it('garde en mémoire les lectures fréquentes', () => {
    expect(isCacheableRead('GET', '/v2/session')).toBe(true);
    expect(isCacheableRead('GET', `/v2/businesses/${id}/workspace`)).toBe(true);
    expect(isCacheableRead('GET', '/v2/admin/review')).toBe(true);
    expect(isCacheableRead('GET', `/v2/admin/dossier-documents/${id}`)).toBe(true);
  });
  it('ne garde jamais un téléchargement journalisé ni une écriture', () => {
    expect(isCacheableRead('GET', `/v2/admin/dossier-documents/${id}/${id}/download`)).toBe(false);
    expect(isCacheableRead('POST', '/v2/admin/review')).toBe(false);
    expect(isCacheableRead('GET', `/v2/businesses/${id}/documents/${id}/download`)).toBe(false);
  });
});
