import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense, useEffect } from 'react';
import logo from '@/assets/sankofa-one-logo-bright.webp';
import { getVisitorCountry } from '@/one/geo.functions';
import { COUNTRY_CHOICE_KEY } from '@/one/countryChoice';
import { COUNTRIES } from '@/one/countries';
import { TRACKING_PARAM } from '@/lib/homeRedirect';

const OneApp = lazy(() => import('../one/OneApp'));

export const Route = createFileRoute('/')({
  // Visitor's country from the edge network (no personal data), so anonymous visitors go straight to their country page.
  // Only the server-rendered HTML uses it (inline redirect script); client navigations (e.g. right after sign-in) skip the round trip.
  loader: async () => ({ geo: typeof window === 'undefined' ? await getVisitorCountry().catch(() => null) : null }),
  head: () => ({
    meta: [
      { title: 'Sankofa One — Ton entreprise, un seul espace' },
      { name: 'description', content: 'Créer, gérer, sécuriser et développer ton entreprise. Sankofa One par Legalis Africa, pour les entrepreneurs en Côte d’Ivoire.' },
      { property: 'og:title', content: 'Sankofa One — Ton entreprise, un seul espace' },
      { property: 'og:description', content: 'Créer, gérer, sécuriser et développer ton entreprise avec Sankofa One par Legalis Africa.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  component: Index,
});

/**
 * Runs as soon as the page's HTML is read, before the application loads: a visitor without a session
 * (and without a link that targets the client space) is sent straight to their country page.
 * Framed previews keep their session in the editor, so they use the normal in-app flow instead.
 */
export function homeRedirectScript(geo: string | null): string {
  const code = geo && /^[A-Z]{2}$/.test(geo) ? geo : '';
  const allowed = COUNTRIES.map(x => x.code);
  return `(function(){try{var l=location;if(window.top!==window||l.pathname!=='/'||l.hash)return;var q=l.search.slice(1);if(q&&q.split('&').some(function(p){return !${TRACKING_PARAM}.test(decodeURIComponent(p.split('=')[0]))}))return;for(var i=0;i<localStorage.length;i++){if(/^sb-.*-auth-token$/.test(localStorage.key(i)||''))return;}var c='';try{c=localStorage.getItem(${JSON.stringify(COUNTRY_CHOICE_KEY)})||''}catch(e){}if(!/^[A-Z]{2}$/.test(c)||${JSON.stringify(allowed)}.indexOf(c)<0)c=${JSON.stringify(code)};if(!c){try{c=sessionStorage.getItem('sankofa.country')||''}catch(e){}}if(!/^[A-Z]{2}$/.test(c))c='CI';l.replace('/pays/'+c.toLowerCase()+l.search);}catch(e){}})();`;
}

function Boot() {
  const { geo } = Route.useLoaderData();
  return <div className="c5 c5-boot" role="status" aria-label="Sankofa One" style={{ minHeight: '100vh', display: 'grid', placeContent: 'center' }}>
    <script dangerouslySetInnerHTML={{ __html: homeRedirectScript(geo) }} />
    <img src={logo} alt="Sankofa One" width={1146} height={226} style={{ width: 220, height: 'auto' }} />
    <noscript><p><a href="/pays/ci">Sankofa One Côte d’Ivoire</a></p></noscript>
  </div>;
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
    const s = await request<{ businesses: { id: string }[] }>('/v2/session');
    const first = s.businesses[0]?.id;
    if (first) await request(`/v2/businesses/${first}/workspace`);
  }).catch(() => { /* OneApp makes its own reads and shows any error */ });
}

function Index() {
  useEffect(() => { warmClientSpace(); }, []);
  return <ClientOnly fallback={<Boot />}><Suspense fallback={<Boot />}><OneApp /></Suspense></ClientOnly>;
}
