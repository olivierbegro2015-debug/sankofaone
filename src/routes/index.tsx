import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';

const OneApp = lazy(() => import('../one/OneApp'));

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'Sankofa One — Votre entreprise, un seul espace' },
      { name: 'description', content: 'Créer, gérer, sécuriser et développer votre entreprise. Sankofa One par Legalis Africa, pour les entrepreneurs en Côte d’Ivoire.' },
      { property: 'og:title', content: 'Sankofa One — Votre entreprise, un seul espace' },
      { property: 'og:description', content: 'Créer, gérer, sécuriser et développer votre entreprise avec Sankofa One par Legalis Africa.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  component: Index,
});

const Boot = () => <div className="one-boot" role="status"><span className="one-wordmark">SANKOFA <b>one</b></span><p>Ouverture de votre espace…</p></div>;

function Index() {
  return <ClientOnly fallback={<Boot />}><Suspense fallback={<Boot />}><OneApp /></Suspense></ClientOnly>;
}
