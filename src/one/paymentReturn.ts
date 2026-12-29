// What the address says when someone comes back from the payment page (`/?paiement=…`).
// Display only: the payment status always comes from the server, which re-checks it with the provider.

/** Company that started the payment, kept for this tab so the return shows the right one. */
export const RETURN_BUSINESS_KEY = 'sankofa.paiement-entreprise';

export function paymentReturn(search: string): 'done' | 'failed' | null {
  const value = new URLSearchParams(search).get('paiement');
  if (!value) return null;
  return value === 'echec' || value === 'annule' ? 'failed' : 'done';
}
