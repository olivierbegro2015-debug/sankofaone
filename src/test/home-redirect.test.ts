import { describe, expect, it } from 'vitest';
import { COUNTRIES } from '@/one/countries';
import { PLATFORM_COUNTRY_CODES, homeRedirectTarget } from '@/lib/homeRedirect';

const base = { method: 'GET', url: 'https://sankofaone.com/', cookie: null, secFetchDest: 'document', accept: 'text/html,application/xhtml+xml', country: 'SN' };

describe('home redirect', () => {
  it('sends an anonymous visitor of "/" straight to their country page', () => {
    expect(homeRedirectTarget(base)).toBe('/pays/sn');
  });
  it('falls back to Côte d’Ivoire outside the platform countries', () => {
    expect(homeRedirectTarget({ ...base, country: 'FR' })).toBe('/pays/ci');
    expect(homeRedirectTarget({ ...base, country: null })).toBe('/pays/ci');
  });
  it('never redirects a signed-in browser, a link with parameters, a preview or a non-page request', () => {
    expect(homeRedirectTarget({ ...base, cookie: 'a=b; sk_auth=1' })).toBeNull();
    expect(homeRedirectTarget({ ...base, url: 'https://sankofaone.com/?espace=1' })).toBeNull();
    expect(homeRedirectTarget({ ...base, url: 'https://sankofaone.com/pays/ci' })).toBeNull();
    expect(homeRedirectTarget({ ...base, secFetchDest: 'iframe' })).toBeNull();
    expect(homeRedirectTarget({ ...base, url: 'https://id-preview--abc.lovable.app/' })).toBeNull();
    expect(homeRedirectTarget({ ...base, method: 'POST' })).toBeNull();
    expect(homeRedirectTarget({ ...base, accept: 'application/json' })).toBeNull();
  });
  it('knows the same 54 countries as the app', () => {
    expect([...PLATFORM_COUNTRY_CODES].sort()).toEqual(COUNTRIES.map(c => c.code).sort());
  });
  it('envoie Google vers la page pays avec photo même sans Accept text/html', () => {
    expect(homeRedirectTarget({ ...base, accept: '*/*', userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' })).toBe('/pays/sn');
    expect(homeRedirectTarget({ ...base, method: 'HEAD', userAgent: 'Googlebot' })).toBe('/pays/sn');
  });
});

describe('arrivée depuis Google avec repères de suivi', async () => {
  const { homeRedirectTarget } = await import('@/lib/homeRedirect');
  const base = { method: 'GET', cookie: null, secFetchDest: 'document', accept: 'text/html', country: 'CI' };
  it('gclid / utm : page pays immédiate, repères conservés', () => {
    expect(homeRedirectTarget({ ...base, url: 'https://www.sankofaone.com/?gclid=abc&utm_source=google' })).toBe('/pays/ci?gclid=abc&utm_source=google');
  });
  it('un autre paramètre garde le parcours normal', () => {
    expect(homeRedirectTarget({ ...base, url: 'https://www.sankofaone.com/?invite=x' })).toBeNull();
  });
});

describe('remembered country choice', () => {
  const base = { method: 'GET', url: 'https://www.sankofaone.com/', secFetchDest: 'document', accept: 'text/html', country: 'CI' };
  it('chosen SN wins over detected CI', () => {
    expect(homeRedirectTarget({ ...base, cookie: 'sk_country=SN' })).toBe('/pays/sn');
  });
  it('ignores a non-platform choice', () => {
    expect(homeRedirectTarget({ ...base, cookie: 'sk_country=FR' })).toBe('/pays/ci');
  });
});
