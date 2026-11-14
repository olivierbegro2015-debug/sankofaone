import { Welcome } from '@/one/Welcome';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { COUNTRIES } from '@/one/countries';
import { organizationJsonLd } from '@/lib/seo';
import { countryPageMeta } from '@/one/countrySeo';

export const Route = createFileRoute('/pays/$code')({
  loader: ({ params }) => {
    const country = COUNTRIES.find(c => c.code === params.code.toUpperCase());
    if (!country) throw notFound();
    return { code: country.code };
  },
  head: ({ loaderData }) => {
    const c = COUNTRIES.find(x => x.code === loaderData?.code);
    // Written in the country's official language, like the page itself (Google and browser tab).
    const meta = c ? countryPageMeta(c.code, c.name) : null;
    const title = meta ? meta.title : 'Pays introuvable — Sankofa One';
    const description = meta ? meta.description : 'Pays non disponible sur Sankofa One.';
    return {
      meta: [{ title }, { name: 'description', content: description }, { property: 'og:title', content: title }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }],
      // Brand card for Google (organisation and site only, nothing invented).
      scripts: c ? [{ type: 'application/ld+json', children: organizationJsonLd() }] : [],
    };
  },
  notFoundComponent: () => <div className="cp"><p>Pays introuvable.</p><Link to="/">Accueil</Link></div>,
  component: CountryPage,
});

function CountryPage() {
  const { code } = Route.useLoaderData();
  return <Welcome country={code} />;
}
