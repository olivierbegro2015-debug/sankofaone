import { createFileRoute } from '@tanstack/react-router';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';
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
  return <PublicShell>
    <C5Head eyebrow="Sankofa One · Vérification" title="Suivi de dossier" />
    <section className="c5-panel pg-narrow" style={{ display: 'grid', gap: 12 }}>
    {!r.ok ? <p role="alert" className="pg-error">Ce QR code n’est pas valide ou le document n’existe plus.</p> : <dl className="pg-summary">
      <dt>Entreprise</dt><dd>{r.business}</dd>
      <dt>Document</dt><dd>{r.document} (v{r.version})</dd>
      <dt>Catégorie</dt><dd>{r.category}</dd>
      <dt>Ajouté le</dt><dd>{d(r.createdAt)}</dd>
      <dt>Statut du dossier</dt><dd>{r.status ? `${r.status} (${d(r.statusAt!)})` : 'Aucun dossier de formalisation'}</dd>
      <dt>Empreinte</dt><dd><code>{r.checksum}…</code></dd>
    </dl>}
    <p className="c5-note">Ce statut est un suivi interne Sankofa One ; il ne remplace pas une attestation officielle.</p>
    </section>
  </PublicShell>;
}
