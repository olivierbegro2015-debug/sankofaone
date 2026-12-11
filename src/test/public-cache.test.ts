import { describe, expect, it } from 'vitest';
import { publicCacheControl } from '@/lib/publicCache';
const base = { method: 'GET', path: '/pays/ci', search: '', authenticated: false, cookie: null, saveData: null, status: 200, contentType: 'text/html; charset=utf-8', setsCookie: false };
describe('cache public des pages', () => {
  it('met en cache une page pays pour un visiteur sans cookie', () => { expect(publicCacheControl(base)).toMatch(/s-maxage=300/); });
  it('jamais avec un cookie (session, langue, pays)', () => { expect(publicCacheControl({ ...base, cookie: 'sb=1' })).toBeNull(); });
  it('jamais si la réponse pose un cookie', () => { expect(publicCacheControl({ ...base, setsCookie: true })).toBeNull(); });
  it('jamais en mode économie de données', () => { expect(publicCacheControl({ ...base, saveData: 'on' })).toBeNull(); });
  it('jamais pour une page privée ou une API', () => { expect(publicCacheControl({ ...base, path: '/espace' })).toBeNull(); expect(publicCacheControl({ ...base, path: '/api/public/x' })).toBeNull(); });
  it('jamais pour une identité sans cookie', () => { expect(publicCacheControl({ ...base, authenticated: true })).toBeNull(); });
  it('jamais pour un lien de connexion ou personnalisé', () => { expect(publicCacheControl({ ...base, search: '?mode=signin' })).toBeNull(); });
  it('jamais pour une page dont le pays ne figure pas dans le chemin', () => { expect(publicCacheControl({ ...base, path: '/offres' })).toBeNull(); });
});
