import { Welcome } from '@/one/Welcome';
import { createFileRoute, Link, notFound, useLocation } from '@tanstack/react-router';
import { COUNTRIES } from '@/one/countries';
import { canonicalUrl, organizationJsonLd, shareImageUrl } from '@/lib/seo';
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
    const title = meta ? meta.title : 'Pays introuvable — SANKOFA ONE';
    const description = meta ? meta.description : 'Pays non disponible sur SANKOFA ONE.';
    return {
      meta: [
        { title }, { name: 'description', content: description }, { property: 'og:title', content: title }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' },
        // Share preview: the country's own home photo (1200x630 copy), on the primary domain.
        ...(c ? [
          { property: 'og:url', content: canonicalUrl(`/pays/${c.code}`) ?? '' },
          { property: 'og:image', content: shareImageUrl(c.code) }, { property: 'og:image:width', content: '1200' }, { property: 'og:image:height', content: '630' },
          { name: 'twitter:card', content: 'summary_large_image' }, { name: 'twitter:image', content: shareImageUrl(c.code) },
        ] : [{ name: 'twitter:card', content: 'summary' }]),
      ],
      // Brand card for Google (organisation and site only, nothing invented).
      scripts: c ? [{ type: 'application/ld+json', children: organizationJsonLd() }] : [],
    };
  },
  notFoundComponent: () => <div className="cp"><p>Pays introuvable.</p><Link to="/">Accueil</Link></div>,
  component: CountryPage,
});

function CountryPage() {
  const { code } = Route.useLoaderData();
  const search = useLocation({ select: location => location.searchStr });
  return <Welcome key={`${code}:${search}`} country={code} />;
}
