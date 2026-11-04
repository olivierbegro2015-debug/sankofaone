import { createFileRoute, Link } from '@tanstack/react-router';
import { getTrackingStatus } from '@/one/tracking.functions';

export const Route = createFileRoute('/suivi/$token')({
  loader: ({ params }) => getTrackingStatus({ data: { token: params.token } }),
  head: () => ({ meta: [
    { title: 'Suivi de dossier — Sankofa One' },
    { name: 'description', content: 'Vérifie le statut d’un dossier et l’authenticité d’un document Sankofa One.' },
    { property: 'og:title', content: 'Suivi de dossier — Sankofa One' },
    { property: 'og:description', content: 'Statut sécurisé d’un dossier Sankofa One par QR code.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' },
  ] }),
  component: Suivi,
});

function Suivi() {
  const r = Route.useLoaderData();
  const d = (x: string) => new Date(x).toLocaleDateString('fr-FR', { dateStyle: 'long' });
  return <main className="mx-auto max-w-xl p-6 min-h-screen bg-background text-foreground">
    <h1 className="text-2xl font-bold mb-4">Suivi de dossier Sankofa One</h1>
    {!r.ok ? <p role="alert" className="text-destructive">Ce QR code n’est pas valide ou le document n’existe plus.</p> : <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg border border-border p-4">
      <dt className="font-semibold">Entreprise</dt><dd>{r.business}</dd>
      <dt className="font-semibold">Document</dt><dd>{r.document} (v{r.version})</dd>
      <dt className="font-semibold">Catégorie</dt><dd>{r.category}</dd>
      <dt className="font-semibold">Ajouté le</dt><dd>{d(r.createdAt)}</dd>
      <dt className="font-semibold">Statut du dossier</dt><dd>{r.status ? `${r.status} (${d(r.statusAt!)})` : 'Aucun dossier de formalisation'}</dd>
      <dt className="font-semibold">Empreinte</dt><dd><code>{r.checksum}…</code></dd>
    </dl>}
    <p className="mt-4 text-sm text-muted-foreground">Ce statut est un suivi interne Sankofa One ; il ne remplace pas une attestation officielle.</p>
    <Link to="/" className="mt-4 inline-block underline">Retour à l’accueil</Link>
  </main>;
}
