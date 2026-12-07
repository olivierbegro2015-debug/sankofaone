// Browser-safe registry of every external service SANKOFA ONE may connect to (outbound), by family.
// A service is ACTIVE only when its credentials exist server-side; national administrations stay LINK_ONLY until a
// signed agreement and official documentation exist. Nothing here calls, simulates or claims an official API.
import { COUNTRIES } from './countries';
import { FORMALITIES } from './countryFormalities';
import { PARTNERS } from './connectors';
import { NATIONAL_CONFIGS } from './entrepreneurStatus';
import type { ApiFamily } from './apiAccess';
import { OUTBOUND } from './outbound';

export type IntegrationState = 'ACTIVE' | 'TEST' | 'READY' | 'LINK_ONLY' | 'PLANNED';
export const INTEGRATION_STATE_LABEL: Record<IntegrationState, string> = {
  ACTIVE: 'Branché', TEST: 'En test (sandbox), aucun encaissement réel', READY: 'Prêt, identifiants attendus', LINK_ONLY: 'Lien officiel seulement', PLANNED: 'Prévu, accord à signer',
};
export type Integration = {
  id: string; family: Exclude<ApiFamily, 'MOBILE'>; name: string; countries: string[] | 'ALL';
  purpose: string; url?: string; urlConfirmed: boolean;
  /** true when SANKOFA ONE already contains the code that talks to this service. */
  adapter: boolean;
  /** Server environment variables that must all exist for the service to count as connected. */
  env: string[];
  /** What must be signed or opened before activation. */
  prerequisite: string;
  /** Data sent to the service; client data only with the client's consent. */
  data: string;
  /** Sandbox-only adapter: configured credentials mean « en test », never live. */
  testOnly?: boolean;
};

const ci = ['CI'];
const STATIC: Integration[] = [
  // V5.2: future CEPICI e-GUFE one-stop shop. Mode OFF by default; no interface contract has been published.
  { id: 'EGUFE', family: 'ADMINISTRATION', name: 'e-GUFE (CEPICI, à venir)', countries: ci, purpose: 'Transmission des dossiers complets et réception des actes, une fois le guichet ouvert', url: 'https://www.cepici.ci/actualite-page-details/278', urlConfirmed: true, adapter: false, env: ['EGUFE_MODE', 'EGUFE_API_URL', 'EGUFE_API_KEY'], prerequisite: 'Convention avec le CEPICI, contrat d’interface officiel et habilitation', data: 'Dossier complet et pièces, avec l’accord du client' },
  // Paiement
  { id: 'JOONAPAY', family: 'PAYMENT', name: 'JoonaPay', countries: 'ALL', purpose: 'Encaissement des frais Sankofa (formalisation, abonnements, réservations)', adapter: true, urlConfirmed: false, env: ['JOONAPAY_BASE_URL', 'JOONAPAY_CLIENT_KEY', 'JOONAPAY_SECRET_KEY', 'JOONAPAY_WEBHOOK_SECRET'], prerequisite: 'Compte marchand JoonaPay validé', data: 'Montant fixé par le serveur, référence de paiement' },
  { id: 'CINETPAY', family: 'PAYMENT', name: 'CinetPay (API v1)', countries: ci, purpose: 'Paiement mobile Orange Money, MTN, Moov et Wave via CinetPay', url: 'https://api.cinetpay.net', urlConfirmed: true, adapter: true, testOnly: true, env: ['CINETPAY_API_KEY', 'CINETPAY_API_PASSWORD', 'CINETPAY_RELAY_URL', 'CINETPAY_RELAY_TOKEN'], prerequisite: 'Relais à adresse IP fixe autorisé chez CinetPay, puis validation expresse d’Olivier avant tout encaissement réel', data: 'Montant fixé par le serveur, référence de paiement' },
  { id: 'ORANGE_MONEY', family: 'PAYMENT', name: 'Orange Money', countries: ['CI', 'SN', 'ML', 'BF', 'GN', 'CM', 'CD', 'MG', 'NE', 'CF', 'BW', 'LR', 'SL', 'GW'], purpose: 'Paiement mobile', url: 'https://developer.orange.com/', urlConfirmed: true, adapter: false, env: ['ORANGE_MONEY_CLIENT_ID', 'ORANGE_MONEY_CLIENT_SECRET', 'ORANGE_MONEY_MERCHANT_KEY'], prerequisite: 'Encaissé dès maintenant via JoonaPay ; branchement direct seulement avec un contrat marchand', data: 'Montant, référence de paiement' },
  { id: 'MTN_MOMO', family: 'PAYMENT', name: 'MTN Mobile Money', countries: ['CI', 'CM', 'BJ', 'CG', 'GN', 'GH', 'UG', 'RW', 'ZM', 'ZA', 'LR', 'SZ', 'GW'], purpose: 'Paiement mobile', url: 'https://momodeveloper.mtn.com/', urlConfirmed: true, adapter: false, env: ['MTN_MOMO_SUBSCRIPTION_KEY', 'MTN_MOMO_API_USER', 'MTN_MOMO_API_KEY'], prerequisite: 'Encaissé dès maintenant via JoonaPay ; branchement direct seulement avec un contrat marchand', data: 'Montant, référence de paiement' },
  { id: 'WAVE', family: 'PAYMENT', name: 'Wave Business', countries: ['CI', 'SN', 'ML', 'BF', 'UG', 'GM'], purpose: 'Paiement Wave (Checkout API) ; confirmation par /api/public/wave-webhook', url: 'https://docs.wave.com/', urlConfirmed: true, adapter: true, env: ['WAVE_API_KEY', 'WAVE_WEBHOOK_SECRET'], prerequisite: 'Compte Wave Business validé, clé API « Checkout », webhook déclaré, puis interrupteur wave_payments ouvert par Olivier', data: 'Montant, référence de paiement' },
  { id: 'MOOV_MONEY', family: 'PAYMENT', name: 'Moov Money', countries: ['CI', 'BJ', 'TG', 'BF', 'NE', 'ML', 'GA', 'TD', 'CF'], purpose: 'Paiement mobile', urlConfirmed: false, adapter: false, env: ['MOOV_MONEY_API_KEY'], prerequisite: 'Encaissé dès maintenant via JoonaPay ; branchement direct seulement avec un contrat marchand', data: 'Montant, référence de paiement' },
  { id: 'BANK_CARD', family: 'PAYMENT', name: 'Carte bancaire (agrégateur)', countries: 'ALL', purpose: 'Paiement par carte', urlConfirmed: false, adapter: false, env: ['CARD_ACQUIRER_API_KEY'], prerequisite: 'Contrat d’acquisition avec une banque ou un agrégateur', data: 'Montant, référence de paiement' },
  // Comptabilité, banque, assurance
  { id: 'ACCOUNTING_EXPORT', family: 'FINANCE', name: 'Logiciels comptables (SYSCOHADA)', countries: 'ALL', purpose: 'Export des factures et du journal de caisse vers le logiciel du comptable', urlConfirmed: false, adapter: false, env: [], prerequisite: 'Accès comptable accordé par le dirigeant (rôle assistant)', data: 'Factures et journal de l’entreprise, avec l’accord du dirigeant' },
  { id: 'BANKS', family: 'FINANCE', name: 'Banques partenaires', countries: 'ALL', purpose: 'Ouverture de compte, attestation de dépôt du capital, relevés', urlConfirmed: false, adapter: false, env: [], prerequisite: 'Convention bancaire et accord du client pour chaque transmission', data: 'Dossier de l’entreprise, avec l’accord du dirigeant' },
  { id: 'MICROFINANCE', family: 'FINANCE', name: 'Microfinance et financement', countries: 'ALL', purpose: 'Dossiers de financement', urlConfirmed: false, adapter: false, env: [], prerequisite: 'Convention avec l’institution agréée', data: 'Dossier de financement, avec l’accord du dirigeant' },
  { id: 'INSURANCE', family: 'FINANCE', name: 'Assurances', countries: 'ALL', purpose: 'Devis multirisque, responsabilité civile, santé', urlConfirmed: false, adapter: false, env: [], prerequisite: 'Mandat de courtage ou convention avec l’assureur', data: 'Informations du devis, avec l’accord du dirigeant' },
  // Partenaires et messagerie
  { id: 'WHATSAPP', family: 'MESSAGING', name: 'WhatsApp Business', countries: 'ALL', purpose: 'Assistant, codes de connexion et alertes', adapter: true, urlConfirmed: false, env: ['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN'], prerequisite: 'Numéro WhatsApp Business connecté et modèle d’authentification approuvé', data: 'Numéro et messages de la conversation' },
  { id: 'EMAIL', family: 'MESSAGING', name: 'E-mail', countries: 'ALL', purpose: 'Messages de compte et notifications', adapter: true, urlConfirmed: false, env: ['LOVABLE_SEND_URL'], prerequisite: 'Domaine d’envoi vérifié', data: 'Adresse e-mail et message' },
  { id: 'MAPS', family: 'PARTNER', name: 'Google Maps', countries: ci, purpose: 'Plan de localisation indicatif du local', adapter: true, urlConfirmed: false, env: ['GOOGLE_MAPS_API_KEY'], prerequisite: 'Clé Google Maps avec facturation', data: 'Adresse du local' },
  { id: 'PARTNER_FIRMS', family: 'PARTNER', name: 'Notaires, avocats, comptables, courtiers', countries: 'ALL', purpose: 'Applications des cabinets partenaires branchées sur l’API SANKOFA ONE', adapter: true, urlConfirmed: false, env: [], prerequisite: 'Partenaire vérifié, clé d’accès émise par l’équipe et accord de chaque client', data: 'Seulement les entreprises qui ont donné leur accord' },
  { id: 'MARKETPLACES', family: 'PARTNER', name: 'Places de marché', countries: 'ALL', purpose: 'Publication des offres et commandes', adapter: true, urlConfirmed: false, env: [], prerequisite: 'Clé d’accès émise par l’équipe', data: 'Informations publiques de l’entreprise' },
];

/** Ivorian administrations already listed with their agreements (CEPICI, e-Justice, ONECI, La Poste). */
const CI_ADMIN: Integration[] = [
  ...PARTNERS.map(p => ({ id: `CI_${p.id}`, family: 'ADMINISTRATION' as const, name: p.name, countries: ci, purpose: p.role, url: p.url, urlConfirmed: p.urlConfirmed, adapter: p.id === 'CEPICI' || p.id === 'ETRIBCOM', env: p.id === 'ETRIBCOM' ? [p.envBase, p.envKey, 'ETRIBCOM_WEBHOOK_SECRET'] : [p.envBase, p.envKey], prerequisite: p.agreement, data: p.uses.join(' ; ') })),
  { id: 'CI_DGI', family: 'ADMINISTRATION', name: 'DGI — e-Impôts et FNE', countries: ci, purpose: 'Déclarations fiscales et facture normalisée électronique', url: 'https://e-impots.gouv.ci', urlConfirmed: true, adapter: false, env: ['DGI_API_URL', 'DGI_API_KEY'], prerequisite: 'Agrément DGI (aucune API publique confirmée)', data: 'Aucune transmission sans agrément' },
  { id: 'CI_PME', family: 'ADMINISTRATION', name: 'Côte d’Ivoire PME', countries: ci, purpose: 'Déclaration du statut d’entreprenant', url: NATIONAL_CONFIGS['CI']!.officialUrl, urlConfirmed: true, adapter: false, env: ['CIPME_API_URL', 'CIPME_API_KEY'], prerequisite: 'Convention écrite et documentation officielle (aucune API e-Entreprenant confirmée)', data: 'Aucune transmission sans convention et accord du déclarant' },
];

/** One-stop shops of the other countries, from the verified national formalities (link only). */
const DESKS: Integration[] = COUNTRIES.filter(c => c.code !== 'CI' && FORMALITIES[c.code]).map(c => {
  const f = FORMALITIES[c.code]!;
  return { id: `${c.code}_DESK`, family: 'ADMINISTRATION' as const, name: f.desk, countries: [c.code], purpose: `Création d’entreprise · ${c.name}`, url: f.source, urlConfirmed: f.confirmed, adapter: false, env: [], prerequisite: 'Convention avec le guichet national et documentation officielle', data: 'Aucune transmission automatique' };
});

/** Services with a prepared outbound adapter (src/one/outbound.ts) use its credentials and count as adapter-ready. */
const withAdapter = (i: Integration): Integration => { const a = OUTBOUND[i.id]; return a ? { ...i, adapter: true, env: [...a.env], data: a.ops.some(o => o.consent) ? 'Données du dossier, seulement avec l’accord écrit du client' : i.data } : i; };
export const INTEGRATIONS: Integration[] = [...CI_ADMIN, ...DESKS, ...STATIC].map(withAdapter);

/** Deterministic state from the presence of credentials (booleans only, never the values). */
export function integrationState(i: Integration, envPresent: (name: string) => boolean): IntegrationState {
  const configured = i.env.length > 0 && i.env.every(envPresent);
  if (i.family === 'ADMINISTRATION') return configured && i.adapter ? 'ACTIVE' : i.adapter ? 'READY' : 'LINK_ONLY';
  if (i.env.length === 0) return i.adapter ? 'ACTIVE' : 'PLANNED';
  if (configured && i.adapter) return i.testOnly ? 'TEST' : 'ACTIVE';
  return i.adapter ? 'READY' : 'PLANNED';
}
export const integrationsFor = (country: string) => INTEGRATIONS.filter(i => i.countries === 'ALL' || i.countries.includes(country));
