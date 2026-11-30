// Questions and read-only views shared by chat and the authenticated confirmation screen.
import type { Field, WaDraft } from './whatsappNative';
import { APPOINTMENT_PROFESSIONS, APPOINTMENT_MODES, appointmentError } from './appointments';
import { CLAIM_RELATIONS } from './v52/existingCompany';
import { productError } from './marketplace';
export const PARITY_FEATURES = ['overview', 'record-action', 'products', 'experts', 'registration'] as const;
export const WA_READ_GROUPS = { ACTIVITY: 'Mon activité', FILES: 'Mes dossiers et documents', ACCOUNT: 'Mon compte', SERVICES: 'Experts et services' };
export const WA_READ_VIEWS: Record<string, Record<string, string>> = {
  ACTIVITY: { CASH: 'Recettes, dépenses et solde du livre', INVOICES: 'Mes factures', DEADLINES: 'Mes échéances', FISCAL: 'Mon profil fiscal' },
  FILES: { FORMALIZATIONS: 'Suivi des dossiers', DOCUMENTS: 'Mon coffre documentaire', CONTRACTS: 'Mes contrats', REGISTRY: 'Associés et décisions', CHANGES: 'Mes modifications', FINANCING: 'Mes financements et opportunités', WATCH: 'Veille juridique publiée' },
  ACCOUNT: { SUBSCRIPTION: 'Mon abonnement', CONNECTIONS: 'Applications autorisées', NOTIFICATIONS: 'Mes notifications', EXPORT: 'Exporter les données de cette entreprise' },
  SERVICES: { APPOINTMENTS: 'Mes rendez-vous', TRAVEL: 'Mes voyages', PRODUCTS: 'Mes produits publiés', MARKETPLACE: 'Services des partenaires validés', ORDERS: 'Mes commandes' },
};
export type WaReadResult = { kind: 'wa-read'; title: string; rows: { label: string; value: string }[]; note: string; download?: { filename: string; content: string } };
const labels = (fr: string): Field['label'] => [fr, fr, fr, fr, fr];
const field = (key: string, label: string, type?: Field['type']): Field => ({ key, label: labels(label), ...(type ? { type, min: 0 } : {}) });
const choice = (key: string, label: string, values: Record<string, string>): Field => ({ ...field(key, label), choices: Object.entries(values).map(([value, label]) => ({ value, label })) });
export function parityFields(d: WaDraft): Field[] | null {
  const v = d.values;
  if (d.feature === 'overview') return [choice('readGroup', 'Que veux-tu consulter ?', WA_READ_GROUPS), ...(v['readGroup'] ? [choice('readView', 'Choisis une information', WA_READ_VIEWS[String(v['readGroup'])] ?? {})] : [])];
  if (d.feature === 'record-action') {
    const actions: Record<string, string> = { ...(['invoices', 'contracts', 'permits'].includes(String(v['recordKind'])) ? { SUBMIT: 'Soumettre pour contrôle', DRAFT: 'Reprendre en brouillon' } : {}), ...(v['recordKind'] === 'financing' ? { PREPARE: 'Marquer la préparation terminée' } : {}), ...(v['recordKind'] === 'opportunities' ? { PROGRESS: 'En cours', WON: 'Opportunité gagnée', LOST: 'Opportunité perdue', DRAFT: 'Reprendre en brouillon' } : {}), ...(v['recordKind'] === 'obligations' ? { PROGRESS: 'En cours', OPEN: 'À faire' } : {}), RENAME: 'Changer le titre' };
    return [choice('recordKind', 'Quel dossier ?', { invoices: 'Facture', contracts: 'Contrat', permits: 'Autorisation', financing: 'Financement', opportunities: 'Opportunité', obligations: 'Échéance', registry: 'Registre' }), field('recordTitle', 'Nom exact du dossier'), choice('recordAction', 'Que veux-tu faire ?', actions), ...(v['recordAction'] === 'RENAME' ? [field('newTitle', 'Nouveau titre')] : [])];
  }
  if (d.feature === 'products') return [field('name', 'Nom du produit ou service à publier'), { ...field('description', 'Description (- si aucune)'), optional: true }, { ...field('price', 'Prix annoncé (FCFA, - si non indiqué)', 'number'), optional: true }];
  if (d.feature === 'registration') return [field('reference', 'Numéro d’immatriculation sur le certificat'), choice('relation', 'Quelle est ta qualité ?', Object.fromEntries(CLAIM_RELATIONS))];
  if (d.feature === 'experts') return [choice('appointmentAction', 'Ton rendez-vous', { REQUEST: 'Demander un rendez-vous', CANCEL: 'Annuler un rendez-vous' }), ...(v['appointmentAction'] === 'CANCEL' ? [field('appointmentTopic', 'Sujet exact du rendez-vous à annuler')] : v['appointmentAction'] === 'REQUEST' ? [choice('profession', 'Quel expert ?', Object.fromEntries(APPOINTMENT_PROFESSIONS.map(p => [p, p.replace(/_/g, ' ')]))), field('topic', 'Décris ton besoin'), choice('mode', 'Comment le rencontrer ?', APPOINTMENT_MODES), choice('slotCount', 'Combien de créneaux proposes-tu ?', { '1': 'Un', '2': 'Deux', '3': 'Trois' }), ...Array.from({ length: Math.min(3, Math.max(0, Number(v['slotCount'] ?? 0))) }, (_, i) => field(`slot${i}`, `Créneau ${i + 1} avec fuseau (ex. 2026-12-02T10:00:00+00:00)`))] : [])];
  return null;
}
export function parityBody(d: WaDraft): Record<string, unknown> {
  if (d.feature === 'experts') return { profession: d.values['profession'], topic: d.values['topic'], mode: d.values['mode'], slots: Array.from({ length: Math.min(3, Math.max(0, Number(d.values['slotCount'] ?? 0))) }, (_, i) => String(d.values[`slot${i}`] ?? '')) };
  return { ...d.values };
}
export function parityError(d: WaDraft, now: number): string | null {
  if (d.feature === 'overview' && !WA_READ_VIEWS[String(d.values['readGroup'])]?.[String(d.values['readView'])]) return 'Choisis une information disponible.';
  if (d.feature === 'products') return productError({ name: String(d.values['name'] ?? ''), description: String(d.values['description'] ?? ''), price: d.values['price'] === '' ? null : Number(d.values['price']) });
  if (d.feature === 'experts' && d.values['appointmentAction'] === 'REQUEST') {
    const r = parityBody(d) as { profession: string; topic: string; mode: string; slots: string[] };
    if (r.slots.some(s => !/T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(s))) return 'Indique la date, l’heure et le fuseau du créneau.';
    return appointmentError(r, now);
  }
  return null;
}