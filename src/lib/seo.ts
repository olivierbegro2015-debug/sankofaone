// Search-engine helpers: one canonical address per public page (primary domain, lowercase country code) so Google
// does not split /pays/ET, /pays/et, sankofaone.com and sankofaone.lovable.app into competing duplicates.
import { PUBLIC_PAGES } from './botAccess';
import { PLATFORM_COUNTRY_CODES } from './homeRedirect';
import { PRIMARY_PUBLIC_URL } from '@/one/publicUrl';

/** "/" sends every anonymous visitor to a country page; Google indexes the Côte d'Ivoire page as the home page. */
const HOME_CANONICAL = '/pays/ci';

/** Canonical path of a public page, or null for private, tokenised or unknown pages (no canonical tag). */
export function canonicalPath(pathname: string): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === '/') return HOME_CANONICAL;
  const country = /^\/pays\/([A-Za-z]{2})$/.exec(path)?.[1]?.toUpperCase();
  if (country) return PLATFORM_COUNTRY_CODES.has(country) ? `/pays/${country.toLowerCase()}` : null;
  return PUBLIC_PAGES.includes(path) ? path : null;
}

export function canonicalUrl(pathname: string): string | null {
  const p = canonicalPath(pathname);
  return p ? `${PRIMARY_PUBLIC_URL}${p}` : null;
}

/** Organisation + site description for Google's brand results (no invented ratings, addresses or claims). */
export function organizationJsonLd(): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${PRIMARY_PUBLIC_URL}/#organization`, name: 'Sankofa One', alternateName: 'Sankofa One par Legalis Africa', url: PRIMARY_PUBLIC_URL, logo: `${PRIMARY_PUBLIC_URL}/icon-512.png`, parentOrganization: { '@type': 'Organization', name: 'Legalis Africa' } },
      { '@type': 'WebSite', '@id': `${PRIMARY_PUBLIC_URL}/#website`, name: 'Sankofa One', url: PRIMARY_PUBLIC_URL, inLanguage: 'fr', publisher: { '@id': `${PRIMARY_PUBLIC_URL}/#organization` } },
    ],
  });
}
