import { createFileRoute } from '@tanstack/react-router';

// Page de retour CinetPay (GET ou POST) : renvoie seulement vers l'application, jamais ailleurs.
// Aucun statut n'est lu ici : la confirmation vient de la notification revérifiée chez CinetPay.
const target = (url: URL) => {
  const tx = url.searchParams.get('tx') ?? '';
  const h = url.searchParams.get('h');
  const hash = h === 'support' ? '#support' : h === 'documents' ? '#documents' : h === 'settings' ? '#settings' : '';
  return `/?paiement=${/^SNK(?:\d+|[0-9A-F]{28})$/.test(tx) ? tx : 'retour'}${hash}`;
};
const redirect = (request: Request) => new Response(null, { status: 303, headers: { Location: target(new URL(request.url)) } });

export const Route = createFileRoute('/api/public/cinetpay-return')({
  server: { handlers: { GET: async ({ request }) => redirect(request), POST: async ({ request }) => redirect(request) } },
});
