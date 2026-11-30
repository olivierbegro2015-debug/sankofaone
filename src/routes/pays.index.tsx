import { createFileRoute, redirect } from '@tanstack/react-router';
import { createIsomorphicFn } from '@tanstack/react-start';
import { COUNTRIES } from '@/one/countries';
import { arrivalCountry, chosenCountry } from '@/one/countryChoice';
import { getVisitorCountry } from '@/one/geo.functions';

const TITLE = 'Sankofa One — Accueil de ton pays';
const DESCRIPTION = 'Retrouve Sankofa One dans ton pays pour créer, gérer, sécuriser et développer ton entreprise.';

// Also covers editor previews and client navigation, which skip the HTTP middleware.
const readArrivalCountry = createIsomorphicFn()
  .server(async () => {
    const { getRequest, getCookie } = await import('@tanstack/react-start/server');
    const req = getRequest() as Request & { cf?: { country?: string } };
    return arrivalCountry({ chosen: getCookie('sk_country') ?? null, detected: req.headers.get('cf-ipcountry') || req.cf?.country || null }, code => COUNTRIES.some(c => c.code === code));
  })
  .client(async () => {
    const chosen = chosenCountry();
    if (chosen && COUNTRIES.some(c => c.code === chosen)) return chosen;
    const detected = await getVisitorCountry().catch(() => null);
    return arrivalCountry({ chosen, detected }, code => COUNTRIES.some(c => c.code === code));
  });

export const Route = createFileRoute('/pays/')({
  beforeLoad: async ({ location }) => {
    const country = await readArrivalCountry();
    throw redirect({ href: `/pays/${country.toLowerCase()}${location.searchStr}`, statusCode: 302 });
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: 'description', content: DESCRIPTION },
      { property: 'og:title', content: TITLE },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
});
