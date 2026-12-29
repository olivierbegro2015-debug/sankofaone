import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense, useEffect } from 'react';
import { BootScreen } from '@/one/v5/BootScreen';
import { getVisitorCountry } from '@/one/geo.functions';
import { COUNTRY_CHOICE_KEY } from '@/one/countryChoice';
import { COUNTRIES } from '@/one/countries';
import { TRACKING_PARAM } from '@/lib/homeRedirect';

const loadOneApp = () => import('../one/OneApp');
// Route configuration is imported on every page. Only rendering Index may download the client space.
const OneApp = lazy(loadOneApp);

export const Route = createFileRoute('/')({
  // Visitor's country from the edge network (no personal data), so anonymous visitors go straight to their country page.
  // Only the server-rendered HTML uses it (inline redirect script); client navigations (e.g. right after sign-in) skip the round trip.
  loader: async () => ({ geo: typeof window === 'undefined' ? await getVisitorCountry().catch(() => null) : null }),
  head: () => ({
    meta: [
      { title: 'SANKOFA ONE — Création d’entreprise en Côte d’Ivoire et en Afrique' },
      { name: 'description', content: 'Créer une entreprise en Côte d’Ivoire et en Afrique : simulateur gratuit, préparation des documents et suivi du dossier avec SANKOFA ONE par Legalis Africa.' },
      { property: 'og:title', content: 'SANKOFA ONE — Création d’entreprise en Côte d’Ivoire et en Afrique' },
      { property: 'og:description', content: 'Simule la création de ton entreprise, prépare tes documents et suis ton dossier en Côte d’Ivoire et en Afrique avec Legalis Africa.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  component: Index,
});

/**
 * Runs as soon as the page's HTML is read, before the application loads: every visitor, signed in or not
 * (unless the link targets the client space with a query or hash) is sent straight to their country page.
 * Framed previews keep their session in the editor, so they use the normal in-app flow instead.
 */
export function homeRedirectScript(geo: string | null): string {
  const code = geo && /^[A-Z]{2}$/.test(geo) ? geo : '';
  const allowed = COUNTRIES.map(x => x.code);
  return `(function(){try{var l=location;if(window.top!==window||l.pathname!=='/'||l.hash)return;var q=l.search.slice(1);if(q&&q.split('&').some(function(p){return !${TRACKING_PARAM}.test(decodeURIComponent(p.split('=')[0]))}))return;var c='';try{c=localStorage.getItem(${JSON.stringify(COUNTRY_CHOICE_KEY)})||''}catch(e){}if(!/^[A-Z]{2}$/.test(c)||${JSON.stringify(allowed)}.indexOf(c)<0)c=${JSON.stringify(code)};if(!c){try{c=sessionStorage.getItem('sankofa.country')||''}catch(e){}}if(!/^[A-Z]{2}$/.test(c))c='CI';l.replace('/pays/'+c.toLowerCase()+l.search);}catch(e){}})();`;
}

function Boot() {
  const { geo } = Route.useLoaderData();
  // Same frame as the client space while its code downloads (top bar + menu placeholders), never a logo-only page.
  return <><script dangerouslySetInnerHTML={{ __html: homeRedirectScript(geo) }} /><BootScreen country={geo} /></>;
}

/**
 * V6: a returning signed-in visitor's account and first company are requested while the client-space code is still
 * downloading (same in-memory reads OneApp makes, merged by request(); nothing is stored on the device).
 */
function warmClientSpace() {
  try {
    if (!Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k))) return;
  } catch { return; }
  void import('../one/api').then(async ({ request }) => {
    const s = await request<{ businesses: { id: string; role?: string }[] }>('/v2/session');
    const first = s.businesses[0];
    // A cashier's company is not readable (carnet only): nothing to warm.
    if (first && first.role !== 'CASHIER') await request(`/v2/businesses/${first.id}/workspace`);
  }).catch(() => { /* OneApp makes its own reads and shows any error */ });
}

function Index() {
  useEffect(() => { warmClientSpace(); }, []);
  return <ClientOnly fallback={<Boot />}><Suspense fallback={<Boot />}><OneApp /></Suspense></ClientOnly>;
}
