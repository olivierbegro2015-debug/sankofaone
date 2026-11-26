// Pure rule: should a request for "/" or "/pays" go immediately to the visitor's country page?
// Only for anonymous browsers (no session hint cookie), plain "/" with no query, outside editor previews.
const PLATFORM_COUNTRIES = new Set(['CI', 'SN', 'BJ', 'TG', 'BF', 'ML', 'NE', 'GW', 'CM', 'GA', 'CG', 'CD', 'CF', 'TD', 'GQ', 'GN', 'KM', 'MA', 'DZ', 'TN', 'LY', 'EG', 'MR', 'NG', 'GH', 'LR', 'SL', 'GM', 'CV', 'ST', 'KE', 'TZ', 'UG', 'RW', 'BI', 'ET', 'ER', 'DJ', 'SO', 'SS', 'SD', 'AO', 'ZM', 'ZW', 'MW', 'MZ', 'NA', 'BW', 'ZA', 'LS', 'SZ', 'MG', 'MU', 'SC']);
export const PLATFORM_COUNTRY_CODES: ReadonlySet<string> = PLATFORM_COUNTRIES;

const PREVIEW_HOST = /(^|\.)lovableproject(-dev)?\.com$|(^|\.)beta\.lovable\.dev$|^(id-preview|preview)(-[a-z0-9]+)?--/;

/** Ad and search-result tags (Google, Meta, Bing) that must not stop the country redirect; they are kept on the target. */
export const TRACKING_PARAM = /^(utm_[a-z]+|gclid|gbraid|wbraid|gad_source|gad_campaignid|srsltid|fbclid|msclkid)$/i;
export function onlyTrackingParams(search: string): boolean {
  const keys = [...new URLSearchParams(search).keys()];
  return keys.every(k => TRACKING_PARAM.test(k));
}

const SEARCH_BOTS = /(Googlebot|Google-InspectionTool|GoogleOther|Storebot-Google|bingbot|DuckDuckBot|YandexBot|Applebot)/i;

export function homeRedirectTarget(input: { method: string; url: string; cookie: string | null; secFetchDest: string | null; accept: string | null; country: string | null; userAgent?: string | null }): string | null {
  if (input.method !== 'GET' && input.method !== 'HEAD') return null;
  let url: URL;
  try { url = new URL(input.url); } catch { return null; }
  const countryEntry = url.pathname === '/pays' || url.pathname === '/pays/';
  if (!countryEntry && (url.pathname !== '/' || !onlyTrackingParams(url.search))) return null;
  if (PREVIEW_HOST.test(url.hostname) || url.hostname === 'localhost' || input.secFetchDest === 'iframe') return null;
  // Search engines may fetch "/" with Accept */*: they must still land on the country page with its photo.
  const searchBot = SEARCH_BOTS.test(input.userAgent ?? '');
  if (!searchBot && !(input.accept ?? '').includes('text/html')) return null;
  if (!countryEntry && /(?:^|;\s*)sk_auth=1(?:;|$)/.test(input.cookie ?? '')) return null;
  // An explicit country choice remembered on this device wins over the detected country.
  const chosen = /(?:^|;\s*)sk_country=([A-Za-z]{2})(?:;|$)/.exec(input.cookie ?? '')?.[1]?.toUpperCase();
  const c = chosen && PLATFORM_COUNTRIES.has(chosen) ? chosen : (input.country ?? '').toUpperCase();
  return `/pays/${(PLATFORM_COUNTRIES.has(c) ? c : 'CI').toLowerCase()}${url.search}`;
}
