/**
 * Back-office alerts (browser-safe, deterministic): which client events the Legalis Africa team is told about,
 * and which admins receive them. Only `ALL` admins see every country; a country admin sees only that country.
 * Channels: in-app notification at once, e-mail through the scheduled sweep. WhatsApp only for confirmed payments,
 * to the owner's number, through an approved Meta template; never SMS.
 */
import { adminScope } from './adminScope';
import { cleanParam } from './whatsappAlerts';

export const STAFF_ALERTS_VERSION = 'STAFF-ALERTS-2026-11-20';
export type StaffPriority = 'HIGH' | 'NORMAL';
export type StaffAlert = { title: string; priority: StaffPriority };

/** Client-side events only: actions done by the team itself never alert the team. */
const AUDIT_ALERTS: Record<string, StaffAlert> = {
  BUSINESS_CREATED_DRAFT: { title: 'Nouvelle entreprise en création', priority: 'NORMAL' },
  FORMALIZATIONS_CREATED: { title: 'Nouveau dossier de création ouvert', priority: 'NORMAL' },
  FORMALIZATIONS_OFFLINE_SYNCED: { title: 'Dossier de création envoyé depuis le mode hors connexion', priority: 'NORMAL' },
  FORMALIZATIONS_IN_REVIEW: { title: 'Dossier de création déposé : à vérifier', priority: 'HIGH' },
  FORMALIZATION_OFFICIAL_PROOF_RECORDED: { title: 'Preuve officielle enregistrée : contrôle de l’équipe', priority: 'HIGH' },
  REGISTRATION_CLAIM_SUBMITTED: { title: 'Entreprise déjà immatriculée à vérifier', priority: 'HIGH' },
  REGISTRATION_CLAIM_DISPUTED: { title: 'Contestation d’immatriculation', priority: 'HIGH' },
  FORMALIZATION_CEPICI_API_FAILED: { title: 'Échec de l’envoi automatique au CEPICI', priority: 'HIGH' },
  INTEGRATION_FAILED: { title: 'Échec d’un envoi automatique', priority: 'HIGH' },
  CORPORATE_CHANGE_REQUESTED: { title: 'Modification d’entreprise demandée', priority: 'HIGH' },
  CORPORATE_CHANGE_DECISION_ATTACHED: { title: 'Décision signée jointe : modification à appliquer', priority: 'HIGH' },
  CONTRACTS_IN_REVIEW: { title: 'Contrat à relire', priority: 'NORMAL' },
  TAX_PROFILE_SUBMITTED: { title: 'Profil fiscal à vérifier', priority: 'NORMAL' },
  APPOINTMENT_REQUESTED: { title: 'Rendez-vous expert demandé', priority: 'HIGH' },
  APPOINTMENT_CANCELLED: { title: 'Rendez-vous expert annulé', priority: 'NORMAL' },
  SERVICE_ORDERED: { title: 'Nouvelle commande de service', priority: 'HIGH' },
  SERVICE_ORDER_CANCELLED: { title: 'Commande de service annulée', priority: 'NORMAL' },
  TRAVEL_REQUESTED: { title: 'Demande de billet d’avion', priority: 'NORMAL' },
  ETRIBCOM_REQUESTED: { title: 'Demande e-TribCom', priority: 'NORMAL' },
  SIGNATURE_REVIEW_EXCEPTION: { title: 'Signature à examiner', priority: 'HIGH' },
  DESK_DOSSIER_OPENED: { title: 'Dossier ouvert au guichet', priority: 'NORMAL' },
  DESK_PAYMENT_RECORDED: { title: 'Paiement enregistré au guichet', priority: 'NORMAL' },
  EF_CASE_OPENED: { title: 'Dossier d’états financiers ouvert', priority: 'NORMAL' },
};

export const staffAlertFor = (action: string): StaffAlert | null => AUDIT_ALERTS[action] ?? null;
export const STAFF_ALERT_ACTIONS = Object.keys(AUDIT_ALERTS);

const PRODUCT_FR: Record<string, string> = { FORMALISATION: 'Honoraires de création', TPE: 'Abonnement TPE (1 mois)', PME: 'Abonnement PME (1 mois)', TPE_AN: 'Abonnement TPE (1 an)', PME_AN: 'Abonnement PME (1 an)', UPGRADE: 'Passage TPE → PME', MODIFICATION: 'Modification d’entreprise', CORPORATE_CHANGE: 'Modification d’entreprise' };
const PROVIDER_FR: Record<string, string> = { wave: 'Wave', cinetpay: 'CinetPay', joonapay: 'JoonaPay' };
export const paymentAlert = (product: string): StaffAlert => ({ title: `Paiement confirmé : ${PRODUCT_FR[product] ?? product}`, priority: 'HIGH' });
export const partnerAlert = (): StaffAlert => ({ title: 'Nouvelle candidature partenaire à vérifier', priority: 'HIGH' });
export const youthCardAlert = (): StaffAlert => ({ title: 'Carte Jeune à vérifier', priority: 'NORMAL' });
/** Paiement Carte Jeunes confirmé après son annulation (attente > 1 h) : rien n'est débloqué, l'équipe rembourse. */
export const refundDueAlert = (): StaffAlert => ({ title: 'Paiement reçu après annulation : remboursement à faire', priority: 'HIGH' });
export const refundAlertKey = (paymentId: string) => `refund:${paymentId}`;

export type StaffMember = { userId: string; scopes: string[] };
/** Admins who may see this country: global (`ALL`) admins always, country admins only for their own country. */
export function staffRecipients(staff: StaffMember[], country: string | null | undefined): string[] {
  const c = String(country ?? '').toUpperCase();
  return [...new Set(staff.filter(s => { const sc = adminScope(s.scopes); return sc.global || (/^[A-Z]{2}$/.test(c) && sc.countries.includes(c)); }).map(s => s.userId))];
}

/** One readable line, never personal data beyond the company name. */
export const staffAlertBody = (company: string | null | undefined, country: string | null | undefined) =>
  [company?.trim() || 'Entreprise sans nom', country ? String(country).toUpperCase() : null].filter(Boolean).join(' · ').slice(0, 300);

/** Company, amount and payment service of a confirmed payment, for the team (no client personal data). */
export const paymentAlertBody = (company: string | null | undefined, country: string | null | undefined, amount: unknown, currency: string | null | undefined, provider: string | null | undefined) =>
  [staffAlertBody(company, country), typeof amount === 'number' && Number.isFinite(amount) ? `${amount.toLocaleString('fr-FR')} ${!currency || currency === 'XOF' ? 'FCFA' : currency}` : null,
    provider ? `payé par ${PROVIDER_FR[provider] ?? provider}` : null].filter(Boolean).join(' · ').slice(0, 300);

/**
 * Owner's choice (29 Dec. 2026, « les 2 ») : chaque paiement confirmé arrive aussi sur WhatsApp à son numéro Wave,
 * par un modèle Meta de catégorie UTILITY (le texte ci-dessous est celui soumis à Meta ; chaque envoi est payant).
 */
export const PAYMENT_WA_ALERT = {
  to: '2250777346136', template: 'sankofa_paiement_equipe_v1', language: 'fr',
  body: 'SANKOFA ONE, équipe Legalis Africa : un paiement vient d’être confirmé. Entreprise : {{1}}. Offre choisie : {{2}}. Montant reçu : {{3}}. Ouvre le back-office de SANKOFA ONE pour voir le détail et agir si nécessaire.',
} as const;

export function paymentWaParams(company: string | null | undefined, product: string, amount: unknown, currency: string | null | undefined, provider: string | null | undefined): string[] {
  const money = typeof amount === 'number' && Number.isFinite(amount) ? `${amount.toLocaleString('fr-FR')} ${!currency || currency === 'XOF' ? 'FCFA' : currency}` : '';
  const by = provider ? `payé par ${PROVIDER_FR[provider] ?? provider}` : '';
  return [company?.trim() || 'Entreprise sans nom', PRODUCT_FR[product] ?? product, [money, by].filter(Boolean).join(', ')].map(cleanParam);
}

export const auditAlertKey = (auditId: string) => `staff:audit:${auditId}`;
export const paymentAlertKey = (paymentId: string) => `staff:payment:${paymentId}`;
export const partnerAlertKey = (applicationId: string) => `staff:partner:${applicationId}`;
export const youthAlertKey = (linkId: string, requestedAt: string) => `staff:youth:${linkId}:${requestedAt}`.slice(0, 180);
