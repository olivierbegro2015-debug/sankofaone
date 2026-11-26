import { describe, expect, it, vi } from 'vitest';
import { syncHomeHint } from '@/one/fastStart';
import { homeRedirectTarget } from '@/lib/homeRedirect';

// Rule: a signed-in visitor sent from "/" to the country page stays there; the page must never bounce back to "/".
describe('home page never reloads in a loop', () => {
  it('server sends a signed-in browser from "/" to the country page', () => {
    const t = homeRedirectTarget({ method: 'GET', url: 'https://www.sankofaone.com/', cookie: 'sk_auth=1', secFetchDest: 'document', accept: 'text/html', country: 'CI' });
    expect(t).toBe('/pays/ci');
  });
  it('a signed-in browser arriving on the country page after that redirect is not sent back to "/"', () => {
    let cookie = 'sk_auth=1; sk_home=1';
    const replace = vi.fn();
    const store: Record<string, string> = { 'sb-abc-auth-token': '{}' };
    vi.stubGlobal('document', { get cookie() { return cookie; }, set cookie(v: string) { const [kv] = v.split(';'); const [k] = kv!.split('='); cookie = cookie.split('; ').filter(x => !x.startsWith(`${k}=`)).concat(kv!.endsWith('=') ? [] : [kv!]).join('; '); } });
    vi.stubGlobal('localStorage', { get length() { return Object.keys(store).length; }, key: (i: number) => Object.keys(store)[i] ?? null });
    vi.stubGlobal('location', { pathname: '/pays/ci', protocol: 'https:', replace });
    vi.stubGlobal('window', { top: null }); (globalThis as { window: { top: unknown } }).window.top = (globalThis as { window: unknown }).window;
    vi.stubGlobal('addEventListener', vi.fn());
    syncHomeHint();
    expect(replace).not.toHaveBeenCalled();
    expect(cookie).not.toContain('sk_home=1');
    vi.unstubAllGlobals();
  });
});
