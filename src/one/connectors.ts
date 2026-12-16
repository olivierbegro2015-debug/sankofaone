// Browser-safe registry of Ivorian administrative partners. Links are informational;
// API adapters stay dormant until a signed agreement provides credentials (env vars).
export type PartnerId = 'CEPICI' | 'ETRIBCOM' | 'EJUSTICE' | 'ONECI' | 'LAPOSTE';
export type Partner = {
  id: PartnerId; name: string; role: string; url: string; urlConfirmed: boolean;
  uses: string[]; envBase: string; envKey: string; agreement: string;
};
/** Public ONECI e-service: online request for a birth certificate extract. Plain link, no API access. */
export const ONECI_BIRTH_URL = 'https://e-services.oneci.ci/#/birth';
/** Public e-Justice service (Ministère de la Justice): online request for a criminal record extract. Plain link, checked 16 Dec. 2026. */
export const EJUSTICE_RECORD_URL = 'https://e-justice.ci/requests/cj';
export const PARTNERS: Partner[] = [
  { id: 'CEPICI', name: 'CEPICI — Guichet unique', role: 'Création d’entreprise, RCCM, immatriculation', url: 'https://www.cepici.gouv.ci', urlConfirmed: true,
    uses: ['Dépôt du dossier de création', 'Suivi du statut', 'Récupération du RCCM / IDU'], envBase: 'CEPICI_API_URL', envKey: 'CEPICI_API_KEY', agreement: 'Adresse et clé d’accès à l’API fournies par le CEPICI' },
  { id: 'ETRIBCOM', name: 'e-TribCom — Tribunal de commerce d’Abidjan', role: 'RCCM : inscriptions modificatives (modification d’entreprise) au greffe', url: 'https://etribcomweb.tcabidjan.ci/', urlConfirmed: true,
    uses: ['Transmission d’une demande de modification préparée (dirigeant, siège, capital, cession, dissolution)', 'Réception des accusés, demandes de compléments et décisions du greffe'], envBase: 'ETRIBCOM_API_URL', envKey: 'ETRIBCOM_API_KEY', agreement: 'Convention avec le Tribunal de commerce d’Abidjan (aucune API publique documentée à ce jour)' },
  { id: 'EJUSTICE', name: 'e-Justice — Ministère de la Justice', role: 'Casier judiciaire, actes du tribunal de commerce', url: 'https://www.e-justice.ci', urlConfirmed: true,
    uses: ['Demande d’extrait de casier judiciaire du dirigeant', 'Vérification RCCM au greffe'], envBase: 'EJUSTICE_API_URL', envKey: 'EJUSTICE_API_KEY', agreement: 'Accord d’accès Ministère de la Justice' },
  { id: 'ONECI', name: 'ONECI', role: 'Identité : CNI, état civil', url: 'https://www.oneci.ci', urlConfirmed: true,
    uses: ['Vérification de la CNI du dirigeant (avec consentement)'], envBase: 'ONECI_API_URL', envKey: 'ONECI_API_KEY', agreement: 'Agrément ONECI + autorisation ARTCI (données personnelles)' },
  { id: 'LAPOSTE', name: 'La Poste de Côte d’Ivoire', role: 'Domiciliation, boîte postale, envoi recommandé', url: 'https://www.laposte.ci', urlConfirmed: false,
    uses: ['Domiciliation / boîte postale du siège', 'Envoi recommandé des actes'], envBase: 'LAPOSTE_API_URL', envKey: 'LAPOSTE_API_KEY', agreement: 'Contrat de service La Poste CI' },
];
