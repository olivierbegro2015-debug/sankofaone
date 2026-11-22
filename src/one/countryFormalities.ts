// Browser-safe official creation formalities per country (54 countries), checked on official one-stop / registry /
// tax sources on 2026-11-07. Document names are the ones used by the national authority; when the authority only
// names a registration (not the printed certificate), the registration itself is listed. Options are separate
// procedures (import-export, employer registration…). Sankofa prepares and follows; the authority issues.
export type FormalityDoc = { label: string; sub?: string; option?: boolean };
export type Formality = {
  desk: string;            // short desk name, step 4 « dépôt · … »
  id: string;              // founder identity document, step 2
  acts: string;            // what Sankofa prepares, step 3
  result: string;          // short summary of the official outputs, step 5
  docs: FormalityDoc[];    // « À la fin, je reçois »
  steps: string[];         // official ordered procedure
  delay?: string;          // delay published by the authority (not a legal guarantee)
  source: string;          // official source
  confirmed: boolean;      // false = official sources incomplete, check with the authority
};

const opt = (label: string, sub?: string): FormalityDoc => (sub ? { label, sub, option: true } : { label, option: true });

export const FORMALITIES: Record<string, Formality> = {
  CI: { desk: 'CEPICI', id: 'CNI ou passeport', acts: 'statuts et bail préparés', result: 'RCCM, IDU, avis de constitution', confirmed: true, source: 'https://cepici.ci/infos-creation-entreprise',
    docs: [
      { label: 'Mon RCCM', sub: 'Registre du commerce et du crédit mobilier' }, { label: 'Mes statuts' }, { label: 'Mon contrat de bail enregistré' },
      { label: 'Mon avis de constitution' }, { label: 'Mon certificat IDU', sub: 'Identifiant unique de l’entreprise' },
      opt('Ma DFE et mon NCC', 'Déclaration fiscale d’existence · Numéro de compte contribuable'), opt('Mon code import-export'),
    ],
    steps: ['CNI ou passeport du dirigeant', 'Statuts et contrat de bail ou domiciliation', 'Dépôt au guichet unique du CEPICI', 'Immatriculation au RCCM et certificat IDU', 'Avis de constitution, puis DFE et NCC aux impôts'] },

  // ——— UEMOA / Afrique de l’Ouest francophone et lusophone ———
  SN: { desk: 'BCE de l’APIX', id: 'CNI ou passeport', acts: 'statuts préparés', result: 'RCCM, NINEA, déclaration d’existence', confirmed: true, delay: '48 h annoncées par l’APIX', source: 'https://investinsenegal.sn/services/creation-dentreprise/',
    docs: [
      { label: 'Immatriculation au RCCM', sub: 'Registre du commerce et du crédit mobilier' }, { label: 'Statuts enregistrés' },
      { label: 'NINEA', sub: 'Numéro d’identification national des entreprises et des associations' },
      { label: 'Déclaration d’existence', sub: 'Formalité fiscale faite par le BCE' },
      { label: 'Déclaration d’ouverture d’établissement' }, { label: 'Annonce légale', sub: 'Journal d’annonces légales' },
      opt('Carte d’import-export', 'Après la carte de commerçant · ministère du Commerce'),
    ],
    steps: ['Préparation des statuts et des actes', 'Dépôt du capital et signature des actes', 'Dépôt du dossier au Bureau de création d’entreprise de l’APIX', 'Enregistrement, RCCM, NINEA et déclaration d’existence', 'Annonce légale et retrait du dossier'] },
  BJ: { desk: 'APIEx', id: 'carte biométrique, CIP ou passeport', acts: 'statuts préparés', result: 'RCCM, IFU, CNSS', confirmed: true, delay: '3 heures ouvrables après paiement, selon l’APIEx', source: 'https://monentreprise.bj/informer/processus',
    docs: [
      { label: 'Extrait RCCM' }, { label: 'Statuts' }, { label: 'Attestation IFU', sub: 'Identifiant fiscal unique' },
      { label: 'Notification CNSS', sub: 'Numéro employeur' }, { label: 'Déclaration d’établissement', sub: 'Direction générale du travail' },
      { label: 'Annonce légale' }, opt('Carte d’importateur', 'Service distinct de l’APIEx'),
    ],
    steps: ['Vérification du nom, de l’adresse et de l’activité', 'Pièce d’identité, justificatif de domicile et statuts', 'Formulaire en ligne sur monentreprise.bj', 'Paiement et dépôt', 'Téléchargement du RCCM, de l’IFU, de la notification CNSS, de la déclaration DGT et de l’annonce légale'] },
  TG: { desk: 'CFE', id: 'CNI, carte consulaire ou passeport', acts: 'statuts et plan de situation', result: 'carte unique de création', confirmed: true, delay: '4 heures en moyenne, selon le CFE', source: 'https://www.cfetogo.tg/services-rendus-par-le-cfe-togo.html',
    docs: [
      { label: 'Carte unique de création d’entreprise', sub: 'Porte les numéros RCCM, NIF et employeur CNSS' }, { label: 'Statuts' },
      { label: 'Publication en ligne du CFE', sub: 'Annonce légale' },
      opt('Carte d’importateur/exportateur', 'Direction du commerce extérieur · 72 h ouvrables'),
    ],
    steps: ['Statuts signés, pièces d’identité, déclaration de non-condamnation et photo', 'Plan de situation de l’entreprise à main levée', 'Déclaration M0 ou demande en ligne', 'Dépôt et paiement au Centre de formalités des entreprises', 'Carte unique de création et publication en ligne'] },
  BF: { desk: 'CEFORE', id: 'CNIB ou passeport', acts: 'statuts et justificatif du siège', result: 'RCCM, IFU, CNSS', confirmed: true, delay: '24 à 48 h, selon le CEFORE', source: 'https://www.me.bf/wp-content/uploads/2024/01/Formalite-personne-morale.pdf',
    docs: [
      { label: 'Extrait du RCCM' }, { label: 'Statuts' },
      { label: 'Déclaration d’existence fiscale et IFU', sub: 'Identifiant financier unique' },
      { label: 'Notification employeur CNSS' }, { label: 'Annonce légale', sub: 'Site de la Maison de l’entreprise' },
      opt('Carte professionnelle de commerçant', 'CPC'),
    ],
    steps: ['Vérification du nom', 'Statuts, procès-verbal et dépôt du capital', 'Justificatif du siège : bail commercial enregistré, titre foncier, PUH ou facture, et fiche de localisation visée par les impôts', 'Formulaire M0 et paiement au CEFORE', 'RCCM, IFU, CNSS et publication'] },
  ML: { desk: 'API-Mali', id: 'carte NINA ou passeport', acts: 'statuts et bail préparés', result: 'RCCM et carte NIF', confirmed: true, delay: 'moins de 72 h après dépôt, selon l’API-Mali', source: 'https://apimali.gov.ml/creation-entreprise/',
    docs: [
      { label: 'Certificat d’immatriculation RCCM' }, { label: 'Statuts' }, { label: 'Carte NIF', sub: 'Numéro d’identification fiscale' },
      opt('Immatriculation INPS', 'Dès la première embauche'), opt('Patente import/export'),
    ],
    steps: ['Vérification du nom', 'Préparation du dossier : statuts, contrat de bail ou attestation de domiciliation', 'Dépôt à l’accueil du guichet unique de l’API-Mali', 'Paiement en ligne ou au guichet', 'Retrait du RCCM et de la carte NIF'] },
  NE: { desk: 'Maison de l’entreprise', id: 'CNI ou passeport légalisé', acts: 'statuts et bail préparés', result: 'RCCM, NIF, CNSS', confirmed: true, source: 'https://www.mde.ne/dtails-de-l-vnement/11',
    docs: [
      { label: 'Certificat d’immatriculation au RCCM' }, { label: 'Statuts' }, { label: 'NIF', sub: 'Numéro d’identification fiscale' },
      { label: 'Annonce légale publiée' }, { label: 'Notification d’affiliation à la CNSS' }, { label: 'Notification d’affiliation à l’inspection du travail' },
    ],
    steps: ['Statuts', 'Dépôt du capital : attestation bancaire ou déclaration notariée', 'Pièces d’identité, acte de naissance, casier, déclaration d’existence et bail ou titre de propriété', 'Dépôt et paiement au CFE de la Maison de l’entreprise', 'Retrait du RCCM, du NIF, des affiliations et de l’annonce légale'] },
  GW: { desk: 'CFE', id: 'BI, passeport ou carte de résidence', acts: 'estatutos préparés', result: 'certidão de registo et NIF', confirmed: true, source: 'https://guineebissau.eregulations.org/menu/5?l=pt',
    docs: [
      { label: 'Certidão de registo', sub: 'Certificat d’immatriculation' }, { label: 'Estatutos', sub: 'Statuts' },
      { label: 'NIF', sub: 'Número de identificação fiscal' }, { label: 'Publication au bulletin d’annonces légales du CFE' },
    ],
    steps: ['Nom, répartition des parts et gérance', 'Statuts : constitution simplifiée ou acte public', 'Dépôt des pièces d’identité et de la preuve du capital', 'Paiement au Centro de Formalização de Empresas', 'Certidão de registo, statuts, NIF et publication'] },
  GN: { desk: 'APIP', id: 'CNI ou passeport biométrique', acts: 'statuts et PV préparés', result: 'RCCM et NIF', confirmed: true, delay: 'moins de 72 h après libération du capital, selon l’APIP', source: 'https://apip.gov.gn/societe-a-responsabilite-limitee-sarl/',
    docs: [
      { label: 'Immatriculation au RCCM' }, { label: 'Statuts' },
      { label: 'NIF', sub: 'À activer sur eTax pour télécharger le certificat d’immatriculation' },
      { label: 'Publication en ligne sur SyNERGUI', sub: 'Annonce légale' },
    ],
    steps: ['Statuts et procès-verbal', 'Libération du capital', 'Pièces d’identité, certificats de résidence et photos', 'Dépôt et paiement au guichet unique de l’APIP', 'RCCM, NIF et publication, puis activation du NIF sur eTax'] },
  MR: { desk: 'APIM', id: 'pièce d’identité ou passeport', acts: 'statuts certifiés', result: 'registre de commerce, NIF, CNSS', confirmed: true, delay: '48 heures ouvrables après dossier complet, selon l’APIM', source: 'https://apim.gov.mr/fr/services-aux-investisseurs/creation-dentreprise/',
    docs: [
      { label: 'Extrait d’immatriculation au registre de commerce' }, { label: 'Statuts certifiés' },
      { label: 'Attestation d’immatriculation au Répertoire national des contribuables', sub: 'NIF' },
      { label: 'Immatriculation à la CNSS' }, opt('Code importateur', 'Douanes'),
    ],
    steps: ['Statuts certifiés et certificat de dépôt au tribunal', 'Preuve du capital, pièces d’identité et justificatif d’adresse', 'Formulaire unique de création d’entreprise', 'Paiement et dépôt à l’APIM ou sur Khidmaty', 'Registre de commerce, NIF et sécurité sociale'] },

  // ——— CEMAC / Afrique centrale ———
  CM: { desk: 'CFCE', id: 'CNI ou passeport', acts: 'statuts et plan de localisation', result: 'RCCM, NIU, CNPS', confirmed: true, delay: '72 h, selon l’APME', source: 'https://apme.cm/faqs/',
    docs: [
      { label: 'Certificat d’immatriculation au RCCM' }, { label: 'Attestation de création d’entreprise' }, { label: 'Statuts enregistrés' },
      { label: 'Attestation d’immatriculation', sub: 'NIU · tient lieu de carte de contribuable' }, { label: 'Titre de patente', sub: 'Exonéré' },
      { label: 'Attestation d’immatriculation à la CNPS' }, { label: 'Récépissé d’annonce légale' },
      opt('Attestation d’inscription au fichier des importateurs/exportateurs', 'Guichet unique du commerce extérieur'),
    ],
    steps: ['Authentification des statuts sous seing privé au CFCE', 'Enregistrement des statuts aux impôts', 'Demande en ligne sur MyBusiness.cm', 'Paiement au Centre de formalités de création d’entreprises', 'Retrait des documents de création'] },
  GA: { desk: 'ANPI-Gabon', id: 'CNI, carte de séjour ou passeport', acts: 'statuts, bail et plan de localisation', result: 'RCCM et NIF', confirmed: true, source: 'https://www.gni-anpigabon.com/',
    docs: [
      { label: 'Immatriculation au RCCM' }, { label: 'Statuts certifiés' }, { label: 'NIF', sub: 'Numéro d’identification fiscale' },
      { label: 'Fiche circuit FUE', sub: 'Guichet numérique de l’investissement' }, opt('Affiliation employeur CNSS'),
    ],
    steps: ['Compte sur le Guichet numérique de l’investissement', 'Formulaire et pièces : statuts, bail, plan de localisation IM03', 'Paiement en ligne', 'Traitement par les administrations', 'Notification et téléchargement des documents'] },
  CG: { desk: 'ACPCE', id: 'CNI ou passeport, NIU du dirigeant', acts: 'statuts et justificatif du siège', result: 'licence unique, RCCM, NIU', confirmed: true, source: 'https://acpce.cg/creer-une-societe/',
    docs: [
      { label: 'Licence unique d’exploitation', sub: 'Valable 3 ans, renouvelable' }, { label: 'Immatriculation au RCCM' }, { label: 'Statuts' },
      { label: 'SCIEN / SCIET', sub: 'Identifiants statistiques' }, { label: 'NIU', sub: 'Numéro d’identifiant unique' },
      { label: 'Autorisation d’exercice des activités commerciales' }, { label: 'Attestation d’immatriculation à la CNSS' },
    ],
    steps: ['Statuts : sous seing privé ou notariés selon la forme', 'Formulaire unique de l’ACPCE et pièces', 'Justificatif du siège : titre, bail enregistré ou facture', 'Paiement en ligne', 'Documents reçus par e-mail'] },
  CD: { desk: 'GUCE', id: 'pièce d’identité', acts: 'statuts notariés', result: 'RCCM, Id.Nat, NIF', confirmed: true, delay: '3 jours, selon l’ANAPI', source: 'https://anapi.cd/procedures',
    docs: [
      { label: 'Immatriculation au RCCM' }, { label: 'Statuts notariés' }, { label: 'Identification nationale', sub: 'Id.Nat' },
      { label: 'NIF', sub: 'Numéro d’identification fiscal · DGI' }, { label: 'Certificat d’affiliation CNSS' },
      { label: 'Numéros INPP et ONEM' }, { label: 'Publication au Journal officiel' }, opt('Numéro import-export', 'Via le GUICE'),
    ],
    steps: ['Statuts, déclaration de souscription et preuve de libération du capital', 'Demande adressée au directeur général du GUCE', 'Dépôt du dossier et paiement', 'Immatriculations coordonnées par le GUCE', 'Retrait des documents'] },
  CF: { desk: 'GUFE', id: 'pièce d’identité et casier', acts: 'statuts préparés', result: 'RCCM, NIF, CNSS', confirmed: true, delay: '48 heures ouvrables après dossier complet et paiement, selon le GUFE', source: 'https://gufe-rca.org/creer-mon-entreprise/procedure-de-creation/',
    docs: [
      { label: 'Immatriculation au RCCM' }, { label: 'Statuts' }, { label: 'NIF', sub: 'Numéro d’identification fiscale' },
      { label: 'Affiliation CNSS' }, { label: 'Publication au journal d’annonces légales' },
    ],
    steps: ['Constitution du dossier : formulaires, statuts, identité, casier et certificat de résidence', 'Dépôt et paiement unique au guichet', 'Retrait du RCCM, du NIF et de l’affiliation'] },
  TD: { desk: 'ANIE', id: 'CNI ou passeport certifié', acts: 'statuts, bail et plan', result: 'attestation de création, RCCM, NIF', confirmed: true, delay: '72 h, selon l’ANIE', source: 'https://anie-guce.td/informer/processus-creation',
    docs: [
      { label: 'Attestation de création d’entreprise' }, { label: 'Numéro RCCM' }, { label: 'Statuts' },
      { label: 'NIF', sub: 'Numéro d’identification fiscale · DGI' }, { label: 'Immatriculation CNPS' }, { label: 'Autorisation d’exercice' }, { label: 'Publication' },
    ],
    steps: ['Choix de la forme juridique', 'Pièces : statuts, bail ou titre de propriété, plan de localisation', 'Dépôt au guichet unique de l’ANIE ou en ligne', 'Instruction par le RCCM, la DGI et la CNPS', 'Attestation de création et identifiants'] },
  GQ: { desk: 'Ventanilla Única', id: 'pièce d’identité', acts: 'estatutos préparés', result: 'Registro Mercantil et NIF', confirmed: false, source: 'https://minhacienda-gob.com/ventanilla-unica/',
    docs: [
      { label: 'Inscripción en el Registro Mercantil', sub: 'Immatriculation au registre du commerce' }, { label: 'Estatutos', sub: 'Statuts authentifiés' },
      { label: 'NIF', sub: 'Número de identificación fiscal' },
    ],
    steps: ['Dépôt et contrôle de la demande · Unidad Técnica', 'Authentification des actes · Unidad de la Notaría', 'Inscription · Unidad de Registro Mercantil', 'Attribution du NIF · Unidad de Identificación Fiscal'] },
  KM: { desk: 'BCE de l’ANPI', id: 'pièce d’identité', acts: 'statuts et bail préparés', result: 'RCCM, NIF, patente', confirmed: true, source: 'https://anpicomores.com/pdf/processus.pdf',
    docs: [
      { label: 'RCCM' }, { label: 'Déclaration de constitution' }, { label: 'Statuts enregistrés' },
      { label: 'Récépissé de dépôt NIF' }, { label: 'Récépissé de dépôt patente' }, { label: 'Annonce légale' },
      { label: 'Formulaire d’immatriculation CNSPS', sub: 'Caisse nationale de solidarité et de prévoyance sociale' },
    ],
    steps: ['Dépôt du dossier au Bureau de création d’entreprise de l’ANPI', 'Paiement à la caisse et quittance', 'Enregistrement des statuts aux impôts', 'Greffe : RCCM et déclaration de constitution', 'NIF, annonce légale, CNSPS et patente'] },

  // ——— Afrique du Nord et Corne ———
  MA: { desk: 'CRI', id: 'CNIE ou passeport', acts: 'certificat négatif OMPIC et statuts préparés', result: 'registre de commerce, IF, ICE', confirmed: true, source: 'http://www.ompic.ma/fr/content/creation-et-vie-de-lentreprise',
    docs: [
      { label: 'Certificat négatif', sub: 'OMPIC · porte l’ICE' }, { label: 'Statuts' }, { label: 'Immatriculation au registre de commerce' },
      { label: 'Identifiant fiscal et taxe professionnelle' }, { label: 'ICE', sub: 'Identifiant commun de l’entreprise' },
      { label: 'Publication au journal d’annonces légales et au Bulletin officiel' }, { label: 'Affiliation à la CNSS' },
    ],
    steps: ['Certificat négatif auprès de l’OMPIC', 'Statuts et formalités du capital', 'Enregistrement, identifiant fiscal et taxe professionnelle', 'Immatriculation au registre de commerce', 'Publication légale et affiliation à la CNSS'] },
  DZ: { desk: 'CNRC', id: 'pièce d’identité', acts: 'statuts et bail notariés', result: 'registre du commerce et NIF', confirmed: true, delay: 'extrait du registre sous 24 h après dépôt, selon le ministère du Commerce', source: 'https://www.commerce.gov.dz/fr/modalites-dinscription-au-rc',
    docs: [
      { label: 'Extrait du registre du commerce' }, { label: 'Statuts notariés' },
      { label: 'Certificat d’existence série C n°20', sub: 'Numéro d’article fiscal' }, { label: 'NIF', sub: 'Numéro d’identification fiscale' },
      { label: 'Publication au BOAL', sub: 'Bulletin officiel des annonces légales' }, { label: 'Déclaration d’activité à la CASNOS' },
    ],
    steps: ['Réservation de la dénomination au CNRC', 'Statuts et bail chez le notaire', 'Publication au BOAL et dans un quotidien national', 'Immatriculation au CNRC', 'Impôts : déclaration d’existence G n°8, certificat C n°20 et NIF', 'Déclaration à la CASNOS'] },
  TN: { desk: 'APII', id: 'CIN ou passeport', acts: 'statuts et bail enregistré', result: 'extrait RNE et matricule fiscal', confirmed: true, source: 'https://www.registre-entreprises.tn/rne-public/',
    docs: [
      { label: 'Extrait du Registre national des entreprises', sub: 'مضمون من السجل' }, { label: 'Statuts originaux' },
      { label: 'Certificat de réservation de la dénomination', sub: 'Valable 6 mois' }, { label: 'Matricule fiscal' },
      opt('Affiliation à la CNSS', 'Dès la première embauche'),
    ],
    steps: ['Réservation de la dénomination sur le RNE', 'Attestation de dépôt de déclaration à l’APII, pour les services et l’industrie', 'Statuts, pièces d’identité et contrat de location enregistré ou attestation de domiciliation', 'Contrôle en ligne puis dépôt à l’interlocuteur unique', 'Matricule fiscal et immatriculation au RNE'] },
  LY: { desk: 'Registre du commerce', id: 'pièce d’identité', acts: 'acte constitutif', result: 'certificat du registre de commerce', confirmed: false, source: 'https://ejraat.gov.ly/procedure/45?l=en',
    docs: [{ label: 'Certificat du registre de commerce' }, { label: 'Acte constitutif' }, { label: 'Enregistrement fiscal' }, opt('Carte d’exportateur')],
    steps: ['Réservation du nom · unité des noms commerciaux', 'Acte constitutif de la société', 'Immatriculation · unité des sociétés', 'Enregistrement fiscal et adhésion à la chambre de commerce'] },
  EG: { desk: 'GAFI', id: 'pièce d’identité', acts: 'contrat constitutif', result: 'registre commercial et carte fiscale', confirmed: true, delay: '1 jour ouvrable pour la constitution, selon la GAFI', source: 'https://www.gafi.gov.eg/',
    docs: [
      { label: 'Certificat de non-confusion de dénomination' }, { label: 'Contrat constitutif' }, { label: 'Certificat de constitution', sub: 'GAFI' },
      { label: 'Registre commercial' }, { label: 'Carte fiscale' }, { label: 'Immatriculation à l’Organisation nationale d’assurance sociale' },
      opt('Carte d’inscription au registre des importateurs', 'بطاقة القيد في سجل المستوردين · GOEIC'),
    ],
    steps: ['Certificat de non-confusion du nom', 'Contrat constitutif visé et notarié', 'Certificat de constitution à la GAFI', 'Inscription au registre commercial', 'Carte fiscale', 'Immatriculation à l’assurance sociale'] },
  DJ: { desk: 'ODPIC', id: 'CIN, carte de séjour ou passeport', acts: 'statuts et bail préparés', result: 'récépissé d’immatriculation, NIF', confirmed: true, source: 'https://odpic.dj/creation-dentreprise/',
    docs: [
      { label: 'Récépissé d’immatriculation', sub: 'ODPIC · publié en ligne' }, { label: 'Certificat négatif' }, { label: 'Statuts' },
      { label: 'Attestation bancaire du capital' }, { label: 'NIF et patente' }, { label: 'Numéro CNSS' },
    ],
    steps: ['Formulaire unique, demande de nom, identités, statuts et casier à l’ODPIC', 'Dépôt du capital à la banque', 'Paiement : récépissé d’immatriculation et certificat négatif', 'Publication en ligne par l’ODPIC', 'NIF et patente à l’Hôtel des impôts', 'Immatriculation à la CNSS'] },
  SD: { desk: 'Registre du commerce', id: 'pièce d’identité', acts: 'contrat et règlement', result: 'enregistrement et TIN', confirmed: false, source: 'https://tax.gov.sd/en/tax-procedures/',
    docs: [{ label: 'Enregistrement de la société', sub: 'Registre du commerce' }, { label: 'Contrat et règlement de la société' }, { label: 'TIN', sub: 'Chambre des impôts' }],
    steps: ['Nom proposé et projet de contrat au registre', 'Accord initial', 'Siège et règlements visés par les impôts et la zakat', 'Formulaire n°12 du capital, approbation et publication', 'Enregistrement fiscal'] },
  ET: { desk: 'MoTRI', id: 'carte d’identité ou passeport', acts: 'memorandum et articles', result: 'registration certificate, TIN, licence', confirmed: true, source: 'https://motri.gov.et/en/service_category/commercial-registration/view',
    docs: [
      { label: 'Commercial Registration Certificate' }, { label: 'Memorandum and Articles of Association' },
      { label: 'TIN Certificate' }, { label: 'Business License', sub: 'Selon l’activité' },
    ],
    steps: ['Actes constitutifs authentifiés', 'Certificat TIN', 'Enregistrement commercial sur eTrade', 'Certificat de compétence si l’activité l’exige', 'Licence commerciale'] },
  ER: { desk: 'Ministère du Commerce', id: 'pièce d’identité', acts: 'statuts préparés', result: 'licence et TIN', confirmed: false, source: 'https://archive.doingbusiness.org/content/dam/doingBusiness/country/e/eritrea/ERI.pdf',
    docs: [{ label: 'Business licence' }, { label: 'Statuts' }, { label: 'TIN' }],
    steps: ['Statuts de la société', 'Demande au ministère du Commerce et de l’Industrie', 'Enregistrement fiscal'] },
  SO: { desk: 'eBusiness', id: 'pièce d’identité', acts: 'statuts préparés', result: 'enregistrement et licence', confirmed: false, source: 'https://ebusiness.gov.so/resources/how-to-register-a-business',
    docs: [{ label: 'Enregistrement de la société', sub: 'Registrar of Companies' }, { label: 'Business licence' }, opt('Licence import-export')],
    steps: ['Compte sur le portail eBusiness', 'Réservation du nom', 'Demande d’enregistrement de la société', 'Approbation de l’enregistrement', 'Licence d’activité'] },
  SS: { desk: 'Ministère de la Justice', id: 'pièce d’identité', acts: 'statuts préparés', result: 'Certificate of Incorporation et TIN', confirmed: true, source: 'https://www.eac.int/procedures-facilitation/procedures_facilitation_south_sudan',
    docs: [{ label: 'Name Approval Certificate' }, { label: 'Certificate of Incorporation' }, { label: 'TIN Certificate', sub: 'South Sudan Revenue Authority' }, opt('Employer Registration Number')],
    steps: ['Approbation du nom · ministère de la Justice', 'Constitution · ministère de la Justice', 'TIN sur eTax', 'Immatriculation employeur', 'Permis sectoriels et locaux'] },

  // ——— Afrique lusophone ———
  CV: { desk: 'Empresa no Dia', id: 'BI, CNI ou passeport et NIF', acts: 'contrat de constitution', result: 'certidão, Modelo 110, INPS', confirmed: true, delay: 'le jour même, selon Empresa no Dia', source: 'https://incv.cv/empresanodia/',
    docs: [
      { label: 'Certificado de admissibilidade de firma', sub: 'CAF' }, { label: 'Certidão do registo comercial' },
      { label: 'Contrato de constituição com estatutos' }, { label: 'Comprovativo de publicação no site da INCV' },
      { label: 'Declaração de início de actividade – Modelo 110', sub: 'DGCI' }, { label: 'Inscrição no INPS' }, { label: 'Inscrição na IGT e na DGT' },
    ],
    steps: ['Certificat d’admissibilité du nom', 'Pièces d’identité, NIF des associés et gérance', 'Constitution à la Casa do Cidadão · Empresa no Dia', 'Publication, impôts, INPS et travail'] },
  ST: { desk: 'Guiché Único', id: 'BI ou passeport et NIF', acts: 'estatuto préparé', result: 'certidão comercial et NIF', confirmed: true, delay: '3 jours, 1 jour en urgence, selon la DGRN', source: 'https://dgrn.gov.st/reg_gue.php',
    docs: [
      { label: 'Certidão de admissibilidade' }, { label: 'Escritura', sub: 'Acte constitutif' }, { label: 'Certidão comercial' },
      { label: 'Nota de registo' }, { label: 'NIF empresa' },
    ],
    steps: ['Admissibilité du nom au Guiché Único de Empresas', 'Estatuto ou pacte social, identités, NIF et siège', 'Paiement, acte constitutif et immatriculation', 'Retrait des cinq documents'] },
  AO: { desk: 'GUE', id: 'bilhete de identidade ou passeport', acts: 'estatutos préparés', result: 'certidão comercial et NIF', confirmed: true, delay: 'approbation en ligne en 48 h maximum, selon le GUE', source: 'https://gue.gov.ao/portal/empresas-e-negocio-constituicao',
    docs: [
      { label: 'Certidão do registo comercial' }, { label: 'Estatutos' }, { label: 'NIF', sub: 'Número de identificação fiscal' },
      { label: 'Publicação online', sub: 'Publication en ligne' }, opt('Inscrição no INSS'), opt('Alvará comercial', 'Selon l’activité'),
    ],
    steps: ['Saisie des informations au Guiché Único da Empresa ou en ligne', 'Constitution simplifiée ou acte public', 'Paiement, signature des statuts et approbation', 'Retrait de la certidão et des statuts, publication en ligne', 'INSS et alvará selon l’activité'] },
  MZ: { desk: 'BAU', id: 'BI, passeport ou DIRE', acts: 'acte de constitution', result: 'registo et NUIT', confirmed: true, source: 'https://www.bau.gov.mz/',
    docs: [
      { label: 'Certidão negativa', sub: 'Réservation du nom' }, { label: 'Registo da sociedade', sub: 'Immatriculation de la société' },
      { label: 'Constituição da sociedade', sub: 'Signatures reconnues' }, { label: 'NUIT', sub: 'Número único de identificação tributária' },
      opt('Cartão de importador'), opt('Cartão de exportador'),
    ],
    steps: ['Réservation du nom et certidão negativa', 'Acte de constitution avec signatures reconnues', 'Immatriculation de la société', 'NUIT à l’Autoridade Tributária', 'Inscriptions sociales et licence commerciale'] },

  // ——— Afrique anglophone de l’Ouest ———
  NG: { desk: 'CAC', id: 'NIN ou passeport', acts: 'memorandum et articles', result: 'Certificate of Incorporation et TIN', confirmed: true, source: 'https://cac.gov.ng/services/company-registration',
    docs: [
      { label: 'Certificate of Incorporation' }, { label: 'Memorandum and Articles of Association' }, { label: 'Certified Extract', sub: 'CAC' },
      { label: 'TIN', sub: 'Tax Identification Number' }, opt('SCUML Certificate', 'Activités désignées seulement'), opt('Exporter’s Certificate', 'NEPC'),
    ],
    steps: ['Recherche et réservation du nom à la CAC', 'Préinscription en ligne et pièces', 'Paiement des frais et du droit de timbre', 'Téléchargement du certificat et de l’extrait certifié', 'Vérification du TIN'] },
  GH: { desk: 'ORC', id: 'Ghana Card', acts: 'constitution préparée', result: 'Certificate of Incorporation et TIN', confirmed: true, source: 'https://orc.gov.gh/forms-fees/',
    docs: [
      { label: 'Certificate of Incorporation' }, { label: 'Company Constitution' }, { label: 'TIN', sub: 'Ghana Revenue Authority' },
      opt('Business Operating Permit', 'Assemblée locale'), opt('SSNIT employer registration', 'Dès le premier salarié'), opt('GEPA export certificate'),
    ],
    steps: ['Formulaire 3 et constitution', 'Dépôt à l’ORC avec les bénéficiaires effectifs', 'Enregistrement fiscal à la GRA', 'Permis de l’assemblée locale', 'SSNIT dès le premier salarié'] },
  LR: { desk: 'LBR', id: 'pièce d’identité', acts: 'articles of incorporation', result: 'Business Registration Certificate', confirmed: true, source: 'https://nic.gov.lr/pages/starting-a-business/',
    docs: [{ label: 'Business Registration Certificate' }, { label: 'Articles of Incorporation' }, { label: 'TIN' }, opt('NASSCORP employer registration')],
    steps: ['Réservation du nom au Liberia Business Registry', 'Formulaire RF-001, actes et identités', 'Paiement', 'Coordination du TIN et du permis', 'Business Registration Certificate'] },
  SL: { desk: 'NIB', id: 'pièce d’identité', acts: 'actes constitutifs', result: 'Certificate of Incorporation et TIN', confirmed: true, source: 'https://nib.gov.sl/business-registration-corporate-affairs/',
    docs: [{ label: 'Certificate of Incorporation' }, { label: 'Actes constitutifs' }, { label: 'TIN', sub: 'National Revenue Authority' }, opt('NASSIT employer registration', 'Dès le premier salarié')],
    steps: ['Demande de constitution au NIB', 'Certificate of Incorporation', 'TIN à la NRA', 'NASSIT employeur et salariés'] },
  GM: { desk: 'Ministère de la Justice', id: 'carte d’identité, passeport ou permis', acts: 'memorandum et articles', result: 'Certificate of Incorporation et TIN', confirmed: true, delay: 'immatriculation dans la journée, selon le ministère de la Justice', source: 'https://www.moj.gm/company-registration',
    docs: [{ label: 'Certificate of Incorporation' }, { label: 'Memorandum & Articles of Association' }, { label: 'TIN Card', sub: 'Exigée pour l’immatriculation' }, opt('SSHFC registration')],
    steps: ['Réservation du nom', 'TIN Card de la société', 'Formulaire SWR 7, statuts et identités', 'Paiement et certificats', 'SSHFC si besoin'] },

  // ——— Afrique de l’Est ———
  KE: { desk: 'BRS', id: 'carte d’identité ou passeport', acts: 'memorandum et articles', result: 'Certificate of Incorporation et KRA PIN', confirmed: true, delay: '3 à 5 jours, selon le BRS', source: 'https://brs.go.ke/fee-schedule-companies-registry/',
    docs: [
      { label: 'Certificate of Incorporation' }, { label: 'Memorandum & Articles' }, { label: 'KRA PIN Certificate' },
      opt('Single Business Permit', 'Comté'), opt('NSSF employer registration'), opt('Official Search', 'Ex-CR12'),
    ],
    steps: ['Proposition de 3 à 5 noms sur eCitizen', 'Société, dirigeants, actionnaires et capital', 'Signature des formulaires CR1, CR2, CR8 et paiement', 'Certificate of Incorporation', 'KRA PIN et permis du comté', 'NSSF'] },
  TZ: { desk: 'BRELA', id: 'numéro NIDA ou passeport', acts: 'katiba ya kampuni', result: 'Certificate of Incorporation et TIN', confirmed: true, source: 'https://www.brela.go.tz/services/registration-of-companies',
    docs: [{ label: 'Certificate of Incorporation' }, { label: 'Katiba ya Kampuni', sub: 'Constitution de la société' }, { label: 'TIN Certificate', sub: 'TRA' }, opt('Business Licence'), opt('NSSF employer registration')],
    steps: ['Compte BRELA Online Registration System', 'Type de société et informations', 'Pièces et paiement', 'Enregistrement par la BRELA', 'TIN à la TRA et licence', 'NSSF employeur'] },
  UG: { desk: 'URSB', id: 'NIN ou passeport', acts: 'memorandum et articles', result: 'Certificate of Incorporation et TIN', confirmed: true, source: 'https://ursb.go.ug/services/business-registration/',
    docs: [{ label: 'Certificate of Incorporation' }, { label: 'Memorandum and Articles of Association' }, { label: 'TIN', sub: 'Uganda Revenue Authority' }, opt('Trading Licence'), opt('NSSF employer registration')],
    steps: ['Recherche et réservation du nom à l’URSB', 'Dépôt des actes et paiement', 'Certificate of Incorporation', 'TIN non individuel à l’URA', 'Trading licence', 'NSSF employeur'] },
  RW: { desk: 'RDB', id: 'carte d’identité ou passeport', acts: 'articles of association', result: 'certificat avec TIN', confirmed: true, delay: '6 heures ouvrables, en ligne et gratuit, selon le RDB', source: 'https://org.rdb.rw/business-registration/',
    docs: [{ label: 'Certificate of domestic company registration', sub: 'Le TIN y figure comme company code' }, { label: 'Articles of Association' }, opt('RSSB number', 'Salariés · Ishema')],
    steps: ['Approbation du nom', 'Société, fondateurs et adresse en ligne au RDB', 'Certificat avec company code', 'Obligations fiscales et sectorielles', 'Salariés à la RSSB'] },
  BI: { desk: 'ADB', id: 'CNI, passeport ou carte de résidence', acts: 'statuts notariés', result: 'registre du commerce et NIF', confirmed: true, source: 'https://investburundi.bi/procedure-de-la-creation/',
    docs: [{ label: 'Immatriculation au registre du commerce' }, { label: 'Statuts notariés' }, { label: 'Certificat d’immatriculation NIF', sub: 'OBR · e-KORI' }, opt('Affiliation INSS', 'Dans les 8 jours de la première embauche')],
    steps: ['Compte en ligne à l’ADB', 'Société, identité et frais du registre du commerce', 'Immatriculation au registre du commerce', 'NIF sur e-KORI', 'Affiliation INSS'] },

  // ——— Afrique australe et océan Indien ———
  ZA: { desk: 'CIPC', id: 'ID ou passeport', acts: 'Memorandum of Incorporation', result: 'CoR14.3 et numéro fiscal SARS', confirmed: true, delay: '1 jour, selon BizPortal', source: 'https://www.cipc.co.za/wp-content/uploads/Forms/Companies/CoR14_3.pdf',
    docs: [
      { label: 'Registration Certificate', sub: 'CoR14.3' }, { label: 'Memorandum of Incorporation', sub: 'CoR15.1A' },
      { label: 'Income Tax reference number', sub: 'SARS · automatique' }, opt('UIF et Compensation Fund', 'Avec des salariés'), opt('Importer/exporter code', 'SARS RLA'),
    ],
    steps: ['Compte CIPC ou BizPortal et choix du nom', 'Dirigeants et adoption du MOI', 'Paiement et CoR14.3', 'Numéro fiscal SARS et eFiling', 'Inscriptions employeur et douane'] },
  ZM: { desk: 'PACRA', id: 'NRC ou passeport', acts: 'articles of association', result: 'Certificate of Incorporation et TPIN', confirmed: true, delay: 'constitution sous 24 h, selon le eRegistry', source: 'https://info.pacra.org.zm/what-is-a-local-company/',
    docs: [{ label: 'Certificate of Incorporation' }, { label: 'Share Capital Certificate' }, { label: 'Articles of Association' }, { label: 'TPIN', sub: 'Zambia Revenue Authority' }, opt('NAPSA employer registration')],
    steps: ['Validation du nom à la PACRA', 'Formulaire 3, articles et paiement', 'Certificats de constitution et de capital', 'TPIN à la ZRA', 'NAPSA et licences'] },
  ZW: { desk: 'Companies Registry', id: 'pièce d’identité', acts: 'memorandum et articles', result: 'Certificate of Incorporation et TIN', confirmed: true, source: 'https://www.zimra.co.zw/domestic-taxes/corporate/new-businesses',
    docs: [{ label: 'Certificate of Incorporation' }, { label: 'Memorandum and Articles of Association' }, { label: 'TIN', sub: 'ZIMRA · TaRMS' }, opt('NSSA employer registration')],
    steps: ['Nom et constitution au Companies Registry', 'Documents de constitution', 'Compte ZIMRA Self Service Portal', 'TIN et banque', 'NSSA et licences'] },
  MW: { desk: 'MBRS', id: 'numéro d’identité', acts: 'memorandum et articles', result: 'certificat et TPIN', confirmed: true, source: 'http://mbrs.gov.mw/',
    docs: [{ label: 'Certificat de constitution', sub: 'Délivré en PDF par le MBRS' }, { label: 'Memorandum and Articles of Association' }, { label: 'TPIN', sub: 'Malawi Revenue Authority' }],
    steps: ['Compte MBRS', 'Demande de constitution et bénéficiaires effectifs', 'Paiement en ligne', 'Téléchargement du certificat', 'TPIN à la MRA et licences'] },
  NA: { desk: 'BIPA', id: 'pièce d’identité ou passeport', acts: 'memorandum et articles', result: 'CM1 et TIN', confirmed: true, source: 'https://www.bipa.na/business-registration/companies/private/',
    docs: [
      { label: 'Certificate of Incorporation', sub: 'CM1' }, { label: 'Certificate to commence Business', sub: 'CM46' },
      { label: 'Memorandum and Articles of Association', sub: 'CM2 · CM44' }, { label: 'TIN', sub: 'NamRA' }, opt('SSC registration'),
    ],
    steps: ['Réservation du nom · CM5', 'Formulaires, statuts et pièces des dirigeants', 'Dépôt et paiement à la BIPA', 'TIN à la NamRA', 'SSC et licences'] },
  BW: { desk: 'CIPA', id: 'Omang ou passeport', acts: 'constitution préparée', result: 'Certificate of Incorporation et TIN', confirmed: true, source: 'https://www.cipa.co.bw/',
    docs: [{ label: 'Certificate of Incorporation' }, { label: 'Constitution' }, { label: 'TIN', sub: 'BURS' }],
    steps: ['Nom et demande sur OBRS', 'Constitution, consentements et bénéficiaires effectifs', 'Certificat', 'Formulaire BURS 1', 'Licences et douane selon l’activité'] },
  LS: { desk: 'OBFC', id: 'pièce d’identité', acts: 'articles préparés', result: 'Certificate of Incorporation et TIN', confirmed: true, source: 'https://www.gov.ls/eservice/company-registration/',
    docs: [{ label: 'Certificate of Incorporation' }, { label: 'Extract of the company' }, { label: 'Articles', sub: 'Modèle standard ou personnalisé' }, { label: 'TIN', sub: 'Revenue Services Lesotho' }, opt('Trading Licence', '5 jours')],
    steps: ['Réservation du nom', 'Formulaires 1 et 8, identités et articles', 'Certificate of Incorporation', 'TIN à la RSL', 'Trading licence'] },
  SZ: { desk: 'Registrar of Companies', id: 'pièce d’identité et TIN', acts: 'memorandum et articles', result: 'Certificate of Incorporation et TIN', confirmed: true, delay: '3 jours, selon le Registrar', source: 'https://www.gov.sz/index.php/departments-sp-1596706154?id=522',
    docs: [
      { label: 'Certificate of Incorporation' }, { label: 'Memorandum & Articles of Association' }, { label: 'Forms J & C' },
      { label: 'Trading Licence' }, { label: 'TIN', sub: 'Eswatini Revenue Service' }, opt('ENPF employer registration'),
    ],
    steps: ['Réservation du nom', 'Statuts, déclaration de conformité, identités et TIN des dirigeants', 'Dépôt et paiement au Registrar', 'Trading licence', 'TIN de la société et ENPF'] },
  MG: { desk: 'EDBM', id: 'CIN, passeport ou carte de résident', acts: 'statuts et bail préparés', result: 'RCS, NIF, carte statistique', confirmed: true, source: 'https://edbm.mg/creation-de-societe/',
    docs: [
      { label: 'Extrait du RCS', sub: 'Registre du commerce et des sociétés' }, { label: 'Statuts' }, { label: 'Carte fiscale', sub: 'NIF' },
      { label: 'Carte statistique', sub: 'INSTAT' }, { label: 'Avis de constitution' }, opt('Immatriculation employeur CNaPS'),
    ],
    steps: ['Statuts signés, identités et bail avec plan visé par le fokontany', 'Dépôt au guichet unique de l’EDBM', 'Immatriculation fiscale et statistique', 'Immatriculation au RCS et avis de constitution', 'CNaPS et autorisations d’activité'] },
  MU: { desk: 'CBRD', id: 'pièce d’identité', acts: 'constitution si besoin', result: 'Certificate of Incorporation et BRN', confirmed: true, source: 'https://companies.govmu.org/cbrd/incorporation-of-a-domestic-company/',
    docs: [{ label: 'Certificate of Incorporation' }, { label: 'Business Registration Card', sub: 'BRN' }, { label: 'TAN', sub: 'Mauritius Revenue Authority' }, opt('Employer registration', 'MRA · dans les 14 jours')],
    steps: ['Vérification du nom', 'Formulaire 1 et consentements 7, 8, 9', 'Certificate of Incorporation', 'Business Registration Card et impôts', 'Inscription employeur'] },
  SC: { desk: 'Registration Division', id: 'pièce d’identité', acts: 'articles of association', result: 'Certificate of Incorporation et TIN', confirmed: true, delay: '3 jours ouvrables, selon la Registration Division', source: 'https://registrationdivision.gov.sc/our-services/company-business-name/',
    docs: [{ label: 'Certificate of Incorporation' }, { label: 'Articles of Association' }, { label: 'Business licence', sub: 'Seychelles Licensing Authority' }, { label: 'TIN', sub: 'Seychelles Revenue Commission' }, opt('SPF employer number')],
    steps: ['Dépôt des actes à la Registration Division', 'Certificate of Incorporation', 'Licence auprès de la SLA', 'Enregistrement à la SRC', 'Numéro employeur SPF'] },
};

/** Neutral formality for a code without a verified row: never another country's (Ivorian) documents. */
export const GENERIC_FORMALITY: Formality = { desk: 'registre national', id: 'pièce d’identité', acts: 'statuts', result: 'document officiel de création', confirmed: false, source: '',
  docs: [{ label: 'Mon document officiel de création', sub: 'délivré par l’autorité du pays' }], steps: [] };
/** Country codes are matched case-insensitively (« sn » = « SN »); an unknown code gets the neutral row, never Côte d'Ivoire. */
export const formality = (code = 'CI'): Formality => FORMALITIES[code.toUpperCase()] ?? GENERIC_FORMALITY;
