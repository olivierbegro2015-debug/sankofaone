// Les 13 fonctions du CDC-060 qui passent par un partenaire (conventions considérées signées, consigne d'Olivier).
// Parcours : demande du client → traitement par Legalis Africa ou le partenaire → suivi. Aucune API officielle simulée,
// aucune preuve ni réponse d'autorité générée : le résultat officiel est enregistré seulement quand il est reçu.
export type PartnerService = { code: string; space: 'create' | 'manage' | 'secure' | 'grow'; title: string; partner: string; pieces: string[] };
export const PARTNER_SERVICES: PartnerService[] = [
  { code: 'F09', space: 'create', title: 'Créer mon entreprise à distance (diaspora)', partner: 'Legalis Africa, mandataire habilité', pieces: ['Passeport ou CNI', 'Justificatif de résidence', 'Procuration signée'] },
  { code: 'F10', space: 'create', title: 'Domicilier mon siège social', partner: 'Centre de domiciliation partenaire', pieces: ['CNI du dirigeant', 'Projet de statuts'] },
  { code: 'F11', space: 'create', title: 'Ouvrir une filiale, une succursale ou un bureau', partner: 'Legalis Africa', pieces: ['Statuts de la société mère', 'Extrait RCCM de la société mère', 'Décision d’ouverture'] },
  { code: 'F15', space: 'grow', title: 'Mon logo et ma présence en ligne', partner: 'Agence de création partenaire', pieces: ['Nom de l’entreprise', 'Activité', 'Couleurs souhaitées'] },
  { code: 'F19', space: 'manage', title: 'Encaisser en caisse (point de vente)', partner: 'Prestataire de caisse partenaire', pieces: ['Liste des articles et prix', 'Moyens de paiement acceptés'] },
  { code: 'F27', space: 'manage', title: 'Faire mes déclarations fiscales et sociales', partner: 'Cabinet comptable Legalis Africa', pieces: ['Ventes et dépenses du mois', 'Identifiant fiscal', 'Bulletins de paie si salariés'] },
  { code: 'F28', space: 'manage', title: 'Gérer plusieurs sociétés ou devises', partner: 'Cabinet comptable Legalis Africa', pieces: ['Liste des sociétés ou établissements', 'Devises utilisées'] },
  { code: 'F39', space: 'secure', title: 'Audit juridique, fiscal, comptable et social', partner: 'Legalis Africa', pieces: ['Statuts', 'Derniers états financiers', 'Contrats principaux'] },
  { code: 'F53', space: 'grow', title: 'Monter mon dossier d’appel d’offres', partner: 'Legalis Africa', pieces: ['Dossier de consultation', 'Attestations fiscales et sociales', 'RCCM'] },
  { code: 'F57', space: 'grow', title: 'Être suivi par un CGA ou une structure d’accompagnement', partner: 'CGA ou structure partenaire', pieces: ['RCCM', 'Chiffre d’affaires estimé'] },
  { code: 'F58', space: 'grow', title: 'M’implanter dans un autre pays', partner: 'Legalis Africa et cabinet du pays', pieces: ['Pays visé', 'Statuts actuels', 'Projet d’activité'] },
  { code: 'F59', space: 'grow', title: 'Vendre à l’export', partner: 'Transitaire ou chambre de commerce partenaire', pieces: ['Produits', 'Pays de destination', 'Code import-export'] },
  { code: 'F60', space: 'grow', title: 'Trouver des investisseurs', partner: 'Réseau d’investisseurs partenaire', pieces: ['Présentation du projet', 'Derniers chiffres', 'Montant recherché'] },
];
/** Message WhatsApp prérempli, sans aucune donnée privée. */
export function serviceRequestText(s: PartnerService, business?: string) {
  return `Bonjour, je souhaite le service « ${s.title} » (${s.code})${business ? ` pour ${business}` : ''}. Pièces que je peux fournir : ${s.pieces.join(', ')}.`;
}
