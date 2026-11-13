// Pure sitemap builder: lists only public pages (never API, private or tokenised routes) so search engines find the site.
import { PUBLIC_PAGES } from './botAccess';
import { PLATFORM_COUNTRY_CODES } from './homeRedirect';

/** "/" redirects anonymous visitors to their country page, so it is not listed itself. */
export function sitemapPaths(): string[] {
  const pages = PUBLIC_PAGES.filter(p => p !== '/');
  const countries = [...PLATFORM_COUNTRY_CODES].map(c => `/pays/${c.toLowerCase()}`).sort();
  return [...countries, ...pages];
}

export function buildSitemap(origin: string): string {
  const base = origin.replace(/\/+$/, '');
  const urls = sitemapPaths().map(p => `  <url><loc>${base}${p}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
