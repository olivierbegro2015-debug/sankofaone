// SCI, GIE, succursale and bureau de représentation (browser-safe, versioned, sourced).
// Côte d'Ivoire: CEPICI published checklists. The 16 other OHADA states: the OHADA basis applies directly
// (AUSCGIE révisé 2014), the national one-stop shop is listed and every structure-specific detail stays « à confirmer ».
// Nothing here is an official form, tariff or registration; official proof is recorded only by staff.
export const STRUCTURES_VERSION = 'STRUCT-OHADA-2026-11-12';
export type StructureCode = 'SCI' | 'GIE' | 'SUCCURSALE' | 'BUREAU_REP' | 'FILIALE_ETR';
export const STRUCTURE_CODES: readonly StructureCode[] = ['SCI', 'GIE', 'SUCCURSALE', 'BUREAU_REP', 'FILIALE_ETR'];
export const isStructure = (v: unknown): v is StructureCode => STRUCTURE_CODES.includes(v as StructureCode);

export type Source = { label: string; url: string };
export type StructureSpec = {
  code: StructureCode; name: string; short: string; who: string; law: string;
  /** OHADA basis: available in every member state. SCI depends on national civil law. */
  ohadaBasis: boolean;
  personality: string;
  /** Pieces published by CEPICI (Côte d'Ivoire). Only the identity document blocks the dossier. */
  ciPieces: string[];
  ciFees: string[];
  ciSources: Source[];
  notes: string[];
  uncertainties: string[];
  /** Set only when a Legalis Africa lawyer has validated the piece list (name + ISO date). Without it the list is provisional. */
  lawyerValidation?: { reviewer: string; date: string } | null;
  /** The piece list was assembled by Sankofa from general checklists and must be validated by a lawyer before final use. */
  needsLawyerValidation?: boolean;
};

const OHADA_ACT: Source = { label: 'Acte uniforme révisé relatif au droit des sociétés commerciales et du GIE (2014)', url: 'https://www.ohada.org/en/commercial-companies-and-economic-interest-groups/' };

export const STRUCTURES: Record<StructureCode, StructureSpec> = {
  SCI: {
    code: 'SCI', name: 'Société civile immobilière (SCI)', short: 'SCI',
    who: 'Plusieurs personnes qui détiennent et gèrent ensemble un bien immobilier (maison, terrain, immeuble de rapport)',
    law: 'Droit civil national : la société civile est hors du champ de l’AUSCGIE (art. 1 et 6)', ohadaBasis: false,
    personality: 'Personne morale à compter de son immatriculation, selon le droit national (à confirmer)',
    ciPieces: [
      'Pièce d’identité des gérants et des associés',
      'Statuts signés (2 originaux)',
      'Procès-verbal ou décision de nomination du gérant (2 originaux)',
      'Déclaration de souscription et de versement, s’il y a lieu',
      'Extrait de casier judiciaire du gérant (moins de 3 mois) ou engagement à le fournir sous 75 jours',
      'Liste certifiée des gérants',
      'Bail, titre de propriété ou contrat de domiciliation, avec plan de localisation',
      'Formulaire unique personne morale signé et mandat, s’il y a lieu',
    ],
    ciFees: ['RCCM : 10 000 FCFA', 'Attestation de dépôt au greffe : 5 000 FCFA', 'Enregistrement du procès-verbal : 25 000 FCFA', 'Bail : 2,5 % du loyer sur la durée du contrat, plus timbre de 500 FCFA par page', 'Frais de notaire en plus, s’il y a lieu'],
    ciSources: [
      { label: 'CEPICI — pièces « SCI commerciale », capital inférieur à 10 millions', url: 'https://cepici.africa/admin/pdf/codeinvestir/1767863809.pdf' },
      { label: 'CEPICI — tarifs « SCI commerciale »', url: 'https://cepici.africa/admin/pdf/codeinvestir/1767863845.pdf' },
      { label: 'Tribunal de commerce d’Abidjan — guide e-TribCom (immatriculation d’une SCI)', url: 'https://etribcomweb.tcabidjan.ci/manuel/guide-etribcom.pdf' },
    ],
    notes: ['Le CEPICI publie un parcours « SCI commerciale » ; le parcours d’une SCI purement civile est à confirmer avec le guichet.', 'Au-delà de 10 millions de FCFA de capital, une autre liste du CEPICI s’applique.'],
    uncertainties: ['Texte civil ivoirien applicable aux sociétés civiles (articles exacts) à confirmer', 'Délai réel propre à la SCI à confirmer'],
  },
  GIE: {
    code: 'GIE', name: 'Groupement d’intérêt économique (GIE)', short: 'GIE',
    who: 'Plusieurs entreprises ou professionnels qui mettent en commun des moyens (achats, transport, vente) sans fusionner',
    law: 'AUSCGIE révisé, art. 869 à 885', ohadaBasis: true,
    personality: 'Personne morale dès l’immatriculation au RCCM (art. 872) ; capital facultatif (art. 871) ; membres tenus des dettes sur leur patrimoine propre, solidairement sauf accord du créancier (art. 873-874)',
    ciPieces: [
      'Pièce d’identité des administrateurs, des membres et des dirigeants',
      'Contrat constitutif du GIE et procès-verbal, s’il y a lieu (art. 876)',
      'Bail ou titre de propriété du siège, avec plan de localisation',
      'Engagement de fournir le casier judiciaire des dirigeants sous 75 jours',
      'Liste certifiée des dirigeants',
      'Formulaire unique personne morale et mandat légalisé, s’il y a lieu',
    ],
    ciFees: ['Tarifs publiés par le CEPICI selon le capital (sans capital ou jusqu’à 10 millions / au-delà) : montants à confirmer'],
    ciSources: [
      { label: 'CEPICI — pièces GIE sans capital', url: 'https://sftp.225invest.ci/CEPICI/DOCUMENTS/GIE_SANS__CAPITAL.pdf' },
      { label: 'CEPICI / 225invest — tarifs des formalités', url: 'https://www.225invest.ci/fr/vos_services/show-service-details.xhtml?id=1' },
      OHADA_ACT,
    ],
    notes: ['Le GIE facilite l’activité de ses membres ; il n’a pas pour but premier de réaliser des bénéfices pour lui-même (art. 869-870).'],
    uncertainties: ['Montant actuel des frais CEPICI pour un GIE à confirmer', 'Délai réel propre au GIE à confirmer'],
  },
  SUCCURSALE: {
    code: 'SUCCURSALE', name: 'Succursale d’une société', short: 'Succursale',
    who: 'Une société (étrangère ou nationale) qui ouvre un établissement autonome dans le pays, sans créer une nouvelle société',
    law: 'AUSCGIE révisé, art. 116 à 120', ohadaBasis: true,
    personality: 'Pas de personnalité juridique distincte : la société mère reste engagée ; immatriculation au RCCM obligatoire',
    ciPieces: [
      'Pièce d’identité du représentant de la succursale',
      'Statuts et extrait d’immatriculation de la société mère (traduction en français par un traducteur agréé, s’il y a lieu)',
      'Pièces des dirigeants et associés de la société mère, s’il y a lieu',
      'Décision d’ouverture : nom, activité, représentant et ses pouvoirs, adresse (nombre d’originaux à confirmer)',
      'Extrait de casier judiciaire du représentant ou engagement autorisé',
      'Liste certifiée des dirigeants',
      'Bail ou titre de propriété, avec plan de localisation',
      'Formulaire unique et mandat exprès',
    ],
    ciFees: ['RCCM : 10 000 FCFA', 'Attestation de dépôt : 5 000 FCFA', 'Enregistrement du procès-verbal : 18 000 FCFA', 'Bail : 2,5 % du loyer, plus timbre de 500 FCFA par page', 'Publication, CNPS et IDU : gratuits selon la fiche'],
    ciSources: [{ label: 'CEPICI — pièces et tarifs « Succursale »', url: 'https://sftp.225invest.ci/CEPICI/DOCUMENTS/SUCCURSALE.pdf' }, OHADA_ACT],
    notes: ['Société mère étrangère : la succursale doit être apportée à une société de droit d’un État OHADA dans les 2 ans, sauf dispense par arrêté du ministre du Commerce (2 ans, non renouvelable) (art. 120).', 'Enregistre le bail et la décision d’ouverture avant le dépôt en ligne.'],
    uncertainties: ['La fiche CEPICI demande 1 original de la décision d’ouverture dans sa liste et 5 dans ses notes : à confirmer', 'Délai réel propre à la succursale à confirmer'],
  },
  BUREAU_REP: {
    code: 'BUREAU_REP', name: 'Bureau de représentation (ou de liaison)', short: 'Bureau de représentation',
    who: 'Une société étrangère qui veut prospecter, faire connaître ses produits ou suivre ses partenaires, sans vendre sur place',
    law: 'AUSCGIE révisé, art. 120-1 à 120-5', ohadaBasis: true,
    personality: 'Activité préparatoire ou auxiliaire seulement, sans autonomie de gestion ni personnalité juridique ; immatriculation au RCCM obligatoire (art. 120-4)',
    ciPieces: [
      'Pièce d’identité du représentant',
      'Statuts et preuve d’immatriculation de la société mère (traduction en français par un traducteur agréé, s’il y a lieu)',
      'Décision d’ouverture en 2 originaux : nom, objet, représentant et ses pouvoirs, adresse',
      'Extrait de casier judiciaire du représentant ou engagement autorisé',
      'Liste certifiée des dirigeants',
      'Bail, titre de propriété ou contrat de domiciliation, avec plan de localisation',
      'Formulaire unique personne morale et mandat, s’il y a lieu',
    ],
    ciFees: ['Tarif CEPICI du bureau de représentation : à confirmer (ne pas appliquer celui de la succursale)'],
    ciSources: [{ label: 'CEPICI — pièces « Bureau de représentation »', url: 'https://cepici.africa/admin/pdf/codeinvestir/1767864448.pdf' }, OHADA_ACT],
    notes: ['Si le bureau commence une activité commerciale, il doit demander sa transformation en succursale dans les 30 jours (art. 120-5).', 'Aucune autorisation générale du ministère du Commerce n’est indiquée par le CEPICI ; une autorisation de secteur peut rester nécessaire.'],
    uncertainties: ['Tarif actuel à confirmer', 'Délai réel propre au bureau à confirmer'],
  },
  FILIALE_ETR: {
    needsLawyerValidation: true, lawyerValidation: null,
    code: 'FILIALE_ETR', name: 'Filiale d’une société étrangère', short: 'Filiale étrangère',
    who: 'Une société étrangère qui crée dans le pays une nouvelle société (SARL, SAS ou SA) dont elle est associée',
    law: 'AUSCGIE révisé (règles de la forme choisie : SARL, SAS ou SA)', ohadaBasis: true,
    personality: 'Société distincte, avec sa propre personnalité juridique, immatriculée au RCCM ; la société mère est associée',
    // Confirmed against the CEPICI « personne morale » checklists (SARL / SCI), clause « Si personne morale associée ».
    ciPieces: [
      'Pièce d’identité du dirigeant et des associés personnes physiques (avec filiation, sinon extrait de naissance)',
      'Extrait du RCCM de la société mère ou document d’immatriculation tenant lieu',
      'Statuts de la société mère',
      'Pièce d’identité du ou des représentants légaux de la société mère',
      'Traduction en français par un traducteur agréé de tout document en langue étrangère',
      'Statuts originaux de la filiale signés par les associés (2 exemplaires)',
      'Procès-verbal d’assemblée générale ou de décisions (2 exemplaires)',
      'Déclaration de souscription et de versement (DSV, ou DNSV si acte notarié), ou DRC si apport en nature',
      'Casier judiciaire de moins de 3 mois du dirigeant né dans le ressort du tribunal d’Abidjan, sinon déclaration sur l’honneur complétée sous 75 jours',
      'Bail commercial original, ou titre de propriété, attestation de propriété ou contrat de domiciliation',
      'Formulaire unique personne morale',
    ],
    ciFees: ['Frais CEPICI de la forme choisie (SARL, SAS ou SA) selon le capital : à confirmer au dépôt'],
    ciSources: [
      { label: 'CEPICI — pièces SARL sous seing privé (capital < 10 M)', url: 'https://cepici.africa/admin/pdf/codeinvestir/1767864266.pdf' },
      { label: 'CEPICI — pièces SARL notariée (capital > 10 M)', url: 'https://cepici.africa/admin/pdf/codeinvestir/1767862539.pdf' },
      { label: 'CEPICI — listes par forme', url: 'https://cepici.africa/creation-entreprise' },
      OHADA_ACT,
    ],
    notes: ['Pièces vérifiées dans les listes CEPICI « personne morale » : la filiale suit la liste de sa forme (SARL, SAS ou SA) et ajoute les pièces de la société mère associée.'],
    uncertainties: [
      'Aucune fiche CEPICI propre à la « filiale étrangère » : liste exacte pour une SAS ou une SA à vérifier sur la fiche de cette forme',
      'Décision de la société mère autorisant la création et pouvoir de son représentant : non listés par le CEPICI, souvent demandés, à confirmer',
      'Légalisation ou apostille des documents de la société mère : à confirmer',
      'Nombre d’exemplaires et frais selon le capital : à confirmer au dépôt',
    ],
  },
};

/** National one-stop shops of the OHADA states (general entry point; acceptance of each structure stays to confirm except where stated). */
export type DeskInfo = { desk: string; url: string; confirmed: Partial<Record<StructureCode, string>> };
export const OHADA_DESKS: Record<string, DeskInfo> = {
  CI: { desk: 'CEPICI — guichet unique, puis greffe du tribunal de commerce compétent (RCCM)', url: 'https://www.cepici.gouv.ci', confirmed: { SCI: 'Parcours « SCI commerciale » publié', GIE: 'Fiche GIE publiée', SUCCURSALE: 'Fiche succursale publiée', BUREAU_REP: 'Fiche bureau de représentation publiée' } },
  BJ: { desk: 'APIEx — guichet unique (monentreprise.bj)', url: 'https://monentreprise.bj', confirmed: {} },
  BF: { desk: 'CEFORE — Maison de l’Entreprise', url: 'https://creerentreprise.me.bf/', confirmed: { GIE: 'GIE listé, y compris sans capital' } },
  CM: { desk: 'CFCE — Centre de formalités de création d’entreprises (APME)', url: 'https://apme.cm/faqs/', confirmed: {} },
  CF: { desk: 'GUFE — Guichet unique de formalités des entreprises', url: 'https://gufe-rca.org/', confirmed: {} },
  KM: { desk: 'ANPI — Agence nationale de promotion des investissements', url: 'https://eregulations.investcomoros.net/Contacts/6?l=fr', confirmed: {} },
  CG: { desk: 'ACPCE — Agence congolaise pour la création des entreprises', url: 'https://acpce.cg/', confirmed: { SUCCURSALE: 'Création de succursale proposée' } },
  GA: { desk: 'ANPI-Gabon — Guichet numérique de l’investissement', url: 'https://www.gni-anpigabon.com/', confirmed: {} },
  GN: { desk: 'APIP — guichet unique de création d’entreprise', url: 'https://apip.gov.gn/guichet-unique-de-la-creation-dentreprise/', confirmed: {} },
  GW: { desk: 'Centro de Formalização de Empresas (CFE)', url: 'https://guineebissau.eregulations.org/menu/5?l=pt', confirmed: {} },
  GQ: { desk: 'Ventanilla Única Empresarial', url: 'https://minhacienda-gob.com/ventanilla-unica', confirmed: {} },
  ML: { desk: 'API-Mali — guichet unique', url: 'https://apimali.gov.ml/creation-entreprise/', confirmed: {} },
  NE: { desk: 'Maison de l’Entreprise — Centre de formalités des entreprises', url: 'http://www.demarches.gouv.ne/index.php/espace-entreprise/vie-d-entrepise/83-formalite-de-la-creation-d-une-entreprise', confirmed: {} },
  CD: { desk: 'GUCE — Guichet unique de création d’entreprise (orientation ANAPI)', url: 'https://anapi.cd/creation-dentreprise', confirmed: { GIE: 'GIE reconnu' } },
  SN: { desk: 'APIX — Bureau d’appui à la création d’entreprise', url: 'https://investinsenegal.sn/services/creation-dentreprise/', confirmed: { GIE: 'GIE listé', SCI: 'Société civile listée (règles propres à la SCI à confirmer)' } },
  TD: { desk: 'ANIE — guichet unique', url: 'https://anie.td/', confirmed: {} },
  TG: { desk: 'CFE — Centre de formalités des entreprises', url: 'https://www.cfetogo.tg/', confirmed: {} },
};
export const OHADA_STATES = Object.keys(OHADA_DESKS);

/** Is this structure offered for this country? Only the 17 OHADA states. */
export const structureOffered = (_code: StructureCode, country: string) => Boolean(OHADA_DESKS[country.toUpperCase()]);

export type StructureView = {
  spec: StructureSpec; country: string; desk: DeskInfo; legalBasis: string; status: 'CONFIRMED' | 'TO_CONFIRM';
  pieces: string[]; fees: string[]; sources: Source[]; notes: string[]; uncertainties: string[];
};

/** What Sankofa One shows for a structure in a country. Ivorian CEPICI checklists and tariffs are never shown elsewhere. */
export function structureView(code: StructureCode, country: string): StructureView | null {
  const c = country.toUpperCase();
  const desk = OHADA_DESKS[c];
  if (!desk) return null;
  const spec = STRUCTURES[code];
  const ci = c === 'CI';
  const confirmed = desk.confirmed[code];
  const legalBasis = spec.ohadaBasis ? `${spec.law} (droit uniforme OHADA, applicable directement)` : ci ? spec.law : 'Droit civil national de ce pays : texte applicable à confirmer avec un juriste local';
  return {
    spec, country: c, desk, legalBasis,
    status: ci || confirmed ? 'CONFIRMED' : 'TO_CONFIRM',
    pieces: ci ? spec.ciPieces : genericPieces(code),
    fees: ci ? spec.ciFees : ['Frais officiels du guichet national : à confirmer (aucun tarif ivoirien appliqué)'],
    sources: ci ? spec.ciSources : [{ label: desk.desk, url: desk.url }, ...(spec.ohadaBasis ? [OHADA_ACT] : [])],
    notes: ci ? spec.notes : [...(confirmed ? [confirmed] : []), ...spec.notes.filter(n => !/CEPICI|ministre du Commerce \(2 ans|bail et la décision/.test(n)), ...(code === 'SUCCURSALE' ? ['Société mère étrangère : apport à une société de droit OHADA dans les 2 ans, sauf dispense ministérielle (art. 120).'] : [])],
    uncertainties: ci ? spec.uncertainties : ['Liste officielle des pièces, frais et délais du guichet national à confirmer', ...(spec.ohadaBasis ? [] : ['Existence et régime de la société civile immobilière dans ce pays à confirmer'])],
  };
}

/** Pieces that follow from the OHADA text itself (outside Côte d'Ivoire, the national list is to confirm). */
function genericPieces(code: StructureCode): string[] {
  const id = 'Pièce d’identité du dirigeant ou du représentant';
  if (code === 'GIE') return [id, 'Contrat constitutif du GIE (AUSCGIE art. 876)', 'Justificatif du siège', 'Liste des membres et des dirigeants'];
  if (code === 'SUCCURSALE') return [id, 'Statuts et extrait d’immatriculation de la société mère', 'Décision d’ouverture de la succursale', 'Justificatif de l’adresse de la succursale'];
  if (code === 'BUREAU_REP') return [id, 'Statuts et preuve d’immatriculation de la société mère', 'Décision d’ouverture du bureau (objet, représentant, adresse)', 'Justificatif de l’adresse du bureau'];
  if (code === 'FILIALE_ETR') return [id, 'Statuts et preuve d’immatriculation de la société mère', 'Décision de la société mère de créer la filiale', 'Statuts de la filiale', 'Justificatif du siège'];
  return [id, 'Statuts de la société civile', 'Titre de propriété ou bail du bien concerné', 'Justificatif du siège'];
}

/** Can the piece list be used as a final dossier? Only when no lawyer validation is required or one is recorded. */
export const piecesListFinal = (code: StructureCode): boolean => {
  const spec = STRUCTURES[code];
  return !spec.needsLawyerValidation || Boolean(spec.lawyerValidation?.reviewer && spec.lawyerValidation?.date);
};
