// Pure rule used by securityMiddleware (src/start.ts): a page asked over plain http on a Sankofa One address
// is sent to the same address over https. Only the edge's x-forwarded-proto header is trusted, so a request
// that reached the app over https can never loop.
const HTTPS_HOSTS = new Set(['www.sankofaone.com', 'sankofaone.com', 'sankofaone.lovable.app']);

export function httpsRedirectTarget(url: string, forwardedProto: string | null | undefined): string | null {
  const u = new URL(url);
  if (!HTTPS_HOSTS.has(u.hostname.toLowerCase())) return null;
  const proto = (forwardedProto ?? '').split(',')[0]?.trim().toLowerCase();
  if (proto !== 'http') return null;
  u.protocol = 'https:';
  u.port = '';
  return u.toString();
}
