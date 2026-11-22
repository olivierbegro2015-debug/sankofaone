import { describe, expect, it } from 'vitest';
import { httpsRedirectTarget } from '@/lib/httpsRedirect';

describe('HTTPS forcé', () => {
  it('renvoie une page demandée en http vers la même adresse en https', () => {
    expect(httpsRedirectTarget('http://www.sankofaone.com/pays/ci?x=1', 'http')).toBe('https://www.sankofaone.com/pays/ci?x=1');
  });
  it('ne redirige jamais une demande déjà en https', () => {
    expect(httpsRedirectTarget('http://www.sankofaone.com/pays/ci', 'https')).toBeNull();
  });
  it('ne touche pas à l’aperçu ni au poste local', () => {
    expect(httpsRedirectTarget('http://localhost:8080/', 'http')).toBeNull();
    expect(httpsRedirectTarget('http://id-preview--abc.lovable.app/', 'http')).toBeNull();
  });
});
