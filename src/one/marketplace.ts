// Règles partagées de la place de marché : prestations des experts partenaires et boutiques des entreprises clientes.
export const MAX_SERVICES_PER_PARTNER = 20;
export const MAX_PRODUCTS_PER_BUSINESS = 30;
export const ORDER_STATUS = { AWAITING_PAYMENT: 'Frais de réservation à payer', PAID: 'Payée — en attente de l’expert', ACCEPTED: 'Acceptée par l’expert', DELIVERED: 'Livrée', CANCELLED: 'Annulée' } as const;

export function serviceError(s: { title: string; description: string; price: number; delayDays: number }): string | null {
  if (s.title.trim().length < 3 || s.title.trim().length > 120) return 'Titre : 3 à 120 caractères.';
  if (s.description.trim().length < 10 || s.description.trim().length > 1500) return 'Description : 10 à 1500 caractères.';
  if (!Number.isInteger(s.price) || s.price < 1000 || s.price > 100_000_000) return 'Prix : nombre entier d’au moins 1 000 FCFA.';
  if (!Number.isInteger(s.delayDays) || s.delayDays < 1 || s.delayDays > 365) return 'Délai : 1 à 365 jours.';
  return null;
}

export function productError(p: { name: string; description: string; price: number | null }): string | null {
  if (p.name.trim().length < 2 || p.name.trim().length > 120) return 'Nom : 2 à 120 caractères.';
  if (p.description.length > 800) return 'Description : 800 caractères maximum.';
  if (p.price !== null && (!Number.isInteger(p.price) || p.price < 0 || p.price > 100_000_000)) return 'Prix invalide.';
  return null;
}
