// Mandat de formalités : tâches confiées à LEGALIS AFRICA, déduites seulement du dossier (browser-safe, testé).
export const SEAT_TENURES = ['PROPRIETAIRE', 'HEBERGE', 'DOMICILIE'] as const;
export type SeatTenure = (typeof SEAT_TENURES)[number];

/** Pièce qui justifie le siège selon la façon dont l'entreprise occupe son local. */
export function seatProofLabel(data: Record<string, unknown>): string {
  if (data['hasLandlord'] === 'oui') return 'Contrat de bail signé avec le bailleur';
  switch (data['seatTenure']) {
    case 'PROPRIETAIRE': return 'Titre de propriété du local (ou acte qui le prouve)';
    case 'HEBERGE': return 'Attestation d’hébergement signée par la personne qui héberge, avec sa pièce d’identité';
    case 'DOMICILIE': return 'Contrat de domiciliation';
    default: return 'Justificatif du siège / domiciliation';
  }
}

export function mandateTasks(country: string, form: string, data: Record<string, unknown>): string[] {
  const desk = country === 'CI' ? 'au CEPICI (guichet unique)' : 'au guichet compétent du pays';
  const t = [
    `Déposer en mon nom le dossier de création ${form === 'EI' ? 'de mon entreprise individuelle' : `de la société (${form})`} ${desk} et au registre du commerce (RCCM).`,
    'Signer les formulaires de dépôt et payer, avec les sommes que je fournis, les frais officiels indiqués sur le devis.',
    'Retirer les documents officiels délivrés et me les remettre.',
  ];
  if (data['circuit'] === 'notarie') t.push('Transmettre les pièces au notaire choisi pour les actes qu’il doit établir.');
  if (data['dfeRequested'] === 'oui') t.push('Faire la déclaration fiscale d’existence (DFE) auprès des impôts.');
  if (data['importExportRequested'] === 'oui') t.push('Demander le code import-export.');
  if (data['seatTenure'] === 'DOMICILIE' || (data['domiciliationMonths'] && String(data['domiciliationMonths']) !== '0')) t.push('Signer le contrat de domiciliation du siège pour la durée choisie.');
  return t;
}
export const MANDATE_LIMITS = 'Ce mandat ne permet pas d’emprunter, de vendre un bien, d’ouvrir un compte bancaire ni de signer un autre acte en mon nom. Il prend fin à la remise des documents officiels ou sur simple demande écrite de ma part.';
