// Pure, browser-safe decision for automated agents (used by securityMiddleware in src/start.ts).
// - Ordinary visitors are never affected.
// - Training / copying crawlers (GPTBot, ClaudeBot, CCBot, HTTrack…) stay blocked everywhere except /robots.txt.
// - ChatGPT live browsing and search agents (ChatGPT-User, OAI-SearchBot) may read GET/HEAD public pages and the
//   static assets those pages need, from an explicit allowlist; everything else (API, /lovable, server functions,
//   private, tokenised or admin routes) stays refused.

export const BLOCKED_AGENTS = /(GPTBot|ClaudeBot|Claude-Web|anthropic-ai|PerplexityBot|CCBot|Bytespider|Meta-ExternalAgent|Amazonbot|cohere-ai|Diffbot|ImagesiftBot|HTTrack|Wget|scrapy|python-requests)/i;
export const PUBLIC_READ_AGENTS = /(ChatGPT-User|OAI-SearchBot)/i;

/** Exact public pages readable by ChatGPT-User / OAI-SearchBot (country pages are matched separately). */
export const PUBLIC_PAGES: readonly string[] = [
  '/', '/simulateur', '/pays', '/entreprenant', '/osc', '/partenaires', '/whatsapp', '/mentions-legales',
  '/confidentialite', '/cgu', '/cgv', '/developpeurs', '/djeli', '/annuaire', '/olivier-begro', '/guichet-numerique', '/assistant-ia', '/boussole', '/data-deletion', '/tutoriels', '/offres',
];
const COUNTRY_PAGE = /^\/pays\/[A-Za-z]{2}$/;
/** Static files needed to display public pages (built bundles, CDN media, icons, manifest). */
const ASSET_PREFIXES = ['/assets/', '/__l5e/assets-v1/', '/og/'];
const ROOT_FILES = new Set(['/favicon.png', '/favicon.ico', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest', '/robots.txt', '/sitemap.xml']);

const normalize = (path: string): string => (path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path);

export function isPublicReadPath(rawPath: string): boolean {
  const path = normalize(rawPath);
  if (path.includes('..')) return false;
  if (PUBLIC_PAGES.includes(path) || COUNTRY_PAGE.test(path) || ROOT_FILES.has(path)) return true;
  return ASSET_PREFIXES.some(p => path.startsWith(p));
}

export type BotDecision = 'allow' | 'deny';

export function botAccess(userAgent: string | null | undefined, method: string, rawPath: string): BotDecision {
  const ua = userAgent ?? '';
  const path = normalize(rawPath);
  if (path === '/robots.txt') return 'allow';
  // Platform callbacks (/lovable/*) keep their previous exemption from the crawler list (their callers' user agents are
  // not ours to judge); only the ChatGPT reading agents are refused there.
  if (path === '/lovable' || path.startsWith('/lovable/')) return PUBLIC_READ_AGENTS.test(ua) ? 'deny' : 'allow';
  if (BLOCKED_AGENTS.test(ua)) return 'deny';
  if (PUBLIC_READ_AGENTS.test(ua)) {
    const m = method.toUpperCase();
    return (m === 'GET' || m === 'HEAD') && isPublicReadPath(path) ? 'allow' : 'deny';
  }
  return 'allow';
}
