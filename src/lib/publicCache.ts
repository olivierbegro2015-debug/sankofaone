// Courte mise en cache à la périphérie des pages publiques pour les visiteurs sans cookie (premier passage).
// La page ne dépend alors que de l'adresse : préférences, session et économie de données passent par cookie
// ou par l'en-tête Save-Data, tous deux exclus. Jamais pour une réponse qui pose un cookie.
const PUBLIC_PATHS = [/^\/pays\/[a-z]{2}$/, /^\/offres$/, /^\/tutoriels$/, /^\/cgu$/, /^\/cgv$/, /^\/confidentialite$/, /^\/mentions-legales$/, /^\/partenaires$/, /^\/concepteur$/];

export function publicCacheControl(input: { method: string; path: string; cookie: string | null; saveData: string | null; status: number; contentType: string | null; setsCookie: boolean; search: string; authenticated: boolean }): string | null {
  if (input.method !== 'GET' || input.status !== 200 || input.setsCookie) return null;
  // Identity can arrive without cookies. Query parameters can open sign-in or tokenised flows.
  if (input.authenticated || input.search) return null;
  if (input.cookie && input.cookie.trim()) return null;
  if (input.saveData && /on/i.test(input.saveData)) return null;
  if (!/^text\/html/i.test(input.contentType ?? '')) return null;
  // Only country pages have an explicit country in the path; other pages can vary by arrival context.
  if (!/^\/pays\/[a-z]{2}$/.test(input.path) || !PUBLIC_PATHS.some(r => r.test(input.path))) return null;
  return 'public, max-age=0, s-maxage=300, stale-while-revalidate=600';
}
