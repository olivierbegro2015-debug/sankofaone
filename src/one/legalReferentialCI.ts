// Référentiel juridique Côte d'Ivoire du module de modification (SARL / SARLU), d'après l'avis
// « SANKOFA-CONTROLE-ACTES-2026-11 » v2/v3 transmis par Legalis Africa le 28 nov. 2026.
// Browser-safe et déterministe. Une règle « À confirmer » bloque la validation définitive du modèle concerné.
import type { ChangeType } from './corporateChange';
import { ciQuestionRules } from './legalRulesCI';

export const CI_REFERENTIAL_VERSION = 'SANKOFA-CONTROLE-ACTES-2026-11 v4 — avis du 29 novembre';
export const CI_LEGAL_BASIS = 'AUSCGIE révisé du 30 janvier 2014 ; AUDCG du 15 décembre 2010 ; ordonnance ivoirienne n° 2015-770 du 9 décembre 2015 (abroge l’ordonnance n° 2014-161) ; CGI et Livre de procédures fiscales';

export type RuleStatus = 'CERTAIN' | 'TO_CONFIRM';
export type LegalAnswer = { id: string; type: ChangeType; question: string; answer: string; sources: string; status: RuleStatus };

/** Réponses aux 25 questions (Q1–Q25) ; « TO_CONFIRM » = point resté ouvert dans l'avis. */
export const CI_ANSWERS: LegalAnswer[] = [
  { id: 'Q1', type: 'NOM', question: 'Recherche du nom au RCCM et à l’OAPI ?', answer: 'Deux contrôles : disponibilité au RCCM, et recherche d’antériorité OAPI (directement ou via l’OIPI), mesure de sécurisation et non formalité du greffe. Jamais de disponibilité certifiée sans vérification effective.', sources: 'AUSCGIE art. 14 et 16 ; Accord de Bangui annexes III et V', status: 'CERTAIN' },
  { id: 'Q2', type: 'NOM', question: 'Droits d’enregistrement et de timbre ?', answer: 'Droit fixe de 25 000 FCFA pour un PV sans opération à droit proportionnel ; timbre selon nature et dimensions des documents ; frais à la charge de la société.', sources: 'CGI art. 703, 703-35 et 835', status: 'TO_CONFIRM' },
  { id: 'Q3', type: 'NOM', question: 'Notaire obligatoire ?', answer: 'Non systématiquement : acte sous seing privé possible pour les dossiers éligibles ; contrôle de la forme des statuts d’origine (art. 10) et circuit notarial si la situation l’exige.', sources: 'Ordonnance n° 2015-770 ; AUSCGIE art. 10', status: 'CERTAIN' },
  { id: 'Q4', type: 'NOM', question: 'Pièces supplémentaires du greffe ?', answer: 'PV d’AGE ou décision de l’associé unique, statuts mis à jour, RCCM antérieur, formulaire de modification, PV de dépôt, publication légale, enregistrement fiscal, pièce d’identité, procuration. Exemplaires et légalisations à paramétrer par greffe.', sources: 'AUDCG art. 52 ; fiche du Tribunal de commerce d’Abidjan', status: 'TO_CONFIRM' },
  { id: 'Q5', type: 'ACTIVITE', question: 'Activités réglementées ?', answer: 'Référentiel national indicatif (voir CI_REGULATED_ACTIVITIES), non exhaustif : chaque activité doit être reliée à son texte sectoriel, sa licence et son autorité.', sources: 'AUSCGIE art. 21 ; portail e-Licences du CEPICI', status: 'TO_CONFIRM' },
  { id: 'Q6', type: 'ACTIVITE', question: 'Conséquence fiscale ?', answer: 'Possible (code d’activité, DFE, régime, TVA, patente, taxes sectorielles) sans changement automatique de régime : tâche de mise à jour fiscale générée.', sources: 'LPF art. 146', status: 'CERTAIN' },
  { id: 'Q7', type: 'ACTIVITE', question: 'Droits d’enregistrement et de timbre ?', answer: 'Même principe que Q2 ; montant définitif par acte.', sources: 'CGI art. 703 et 835', status: 'TO_CONFIRM' },
  { id: 'Q8', type: 'ACTIVITE', question: 'Acte notarié ?', answer: 'Même réponse que Q3.', sources: 'Ordonnance n° 2015-770 ; AUSCGIE art. 10', status: 'CERTAIN' },
  { id: 'Q9', type: 'ACTIVITE', question: 'Pièces supplémentaires ?', answer: 'Pièces de Q4 + autorisations sectorielles, justificatifs professionnels, description de l’activité, pièces de modification de la DFE ; liste dynamique selon l’activité.', sources: 'AUDCG art. 52', status: 'CERTAIN' },
  { id: 'Q10', type: 'REDUCTION', question: 'Capital minimum d’une SARL ?', answer: 'Capital librement fixé ; part d’au moins 5 000 FCFA. Le minimum supplétif OHADA de 1 000 000 FCFA ne s’applique pas en Côte d’Ivoire (sauf secteur réglementé).', sources: 'AUSCGIE art. 311 ; ordonnance n° 2015-770', status: 'CERTAIN' },
  { id: 'Q11', type: 'REDUCTION', question: 'Journaux d’annonces légales et certificat de non-opposition ?', answer: 'Hors pertes : 30 jours d’opposition après l’avis ; aucun remboursement avant. Liste des journaux habilités et délivrance du certificat à confirmer ; jamais de certificat généré au nom du greffe.', sources: 'AUSCGIE art. 370', status: 'TO_CONFIRM' },
  { id: 'Q12', type: 'REDUCTION', question: 'Remboursement imposable ?', answer: 'Il peut l’être : analyse IRVM obligatoire, validation fiscale avant tout remboursement, aucune exonération automatique.', sources: 'CGI art. 180-3 et 187', status: 'CERTAIN' },
  { id: 'Q13', type: 'REDUCTION', question: 'Droits d’enregistrement ?', answer: 'Réduction motivée par des pertes : 25 000 FCFA ; opération qualifiée de partage : 1 % ; vente : tarif de la vente ; timbre à part.', sources: 'CGI art. 703-20 et 748 ; barème DGI', status: 'CERTAIN' },
  { id: 'Q14', type: 'REDUCTION', question: 'Notaire obligatoire ?', answer: 'Règle de Q3, avec contrôle renforcé en cas d’immeubles ou d’attributions en nature.', sources: 'AUSCGIE art. 10', status: 'CERTAIN' },
  { id: 'Q15', type: 'REDUCTION', question: 'Pièces du greffe ?', answer: 'Rapport du gérant, états financiers approuvés (pertes), tableau du capital avant/après, rapport du CAC, publication, justificatif des oppositions, acte de réalisation définitive.', sources: 'AUSCGIE art. 264, 366 à 372', status: 'CERTAIN' },
  { id: 'Q16', type: 'DISSOLUTION', question: 'Fin des fonctions du gérant ?', answer: 'Décision expresse des associés de mettre fin aux fonctions du gérant à la prise de fonctions du liquidateur, avec remise des documents.', sources: 'AUSCGIE art. 203, 206, 224 et 230', status: 'CERTAIN' },
  { id: 'Q17', type: 'DISSOLUTION', question: 'Déclarations de cessation ?', answer: 'DGI (10 jours après la cessation effective), régularisations fiscales, CNPS, inspection du travail, greffe, autorités sectorielles ; échéances par obligation à confirmer.', sources: 'Note DGI n° 01530/MBPE/DGI-DLCD du 4 mai 2022', status: 'TO_CONFIRM' },
  { id: 'Q18', type: 'DISSOLUTION', question: 'Dissolution et clôture le même jour ?', answer: 'Pas de délai minimal général, mais acceptation administrative non confirmée : deux procédures distinctes, voie accélérée seulement sur validation juridique manuelle.', sources: 'AUSCGIE art. 203 et s.', status: 'TO_CONFIRM' },
  { id: 'Q19', type: 'DISSOLUTION', question: 'Droits d’enregistrement ?', answer: 'Dissolution simple : droit fixe de 25 000 FCFA, sous réserve des opérations patrimoniales.', sources: 'CGI art. 703 à 705', status: 'CERTAIN' },
  { id: 'Q20', type: 'DISSOLUTION', question: 'Pièces supplémentaires ?', answer: 'RCCM, PV de dissolution ou décision de l’associé unique, nomination et acceptation du liquidateur, pièce d’identité, avis et justificatif de publication, formulaire modificatif, procuration ; quantités à confirmer par greffe.', sources: 'AUSCGIE art. 201 ; AUDCG', status: 'TO_CONFIRM' },
  { id: 'Q21', type: 'CLOTURE', question: 'Majorité de 51 % ?', answer: 'Non : seuil rigide supprimé ; une majorité en capital signifie plus de 50 %. Régime exact de la décision de clôture à confirmer.', sources: 'AUSCGIE art. 217, 233 et 235', status: 'TO_CONFIRM' },
  { id: 'Q22', type: 'CLOTURE', question: 'Pièces pour la radiation ?', answer: 'PV de clôture, comptes définitifs, RCCM avec mention de dissolution, avis de clôture publié, formulaire de radiation, pouvoirs ; attestations fiscale et CNPS conditionnelles.', sources: 'AUSCGIE art. 219, 220, 268 ; AUDCG art. 58', status: 'TO_CONFIRM' },
  { id: 'Q23', type: 'CLOTURE', question: 'Boni de liquidation imposable ?', answer: 'En principe IRVM, selon bénéficiaire et nature du revenu ; pas de taux unique de 15 % ; validation par un fiscaliste avant distribution.', sources: 'CGI art. 180 et s. ; AUSCGIE art. 237 à 240', status: 'CERTAIN' },
  { id: 'Q24', type: 'CLOTURE', question: 'Droits d’enregistrement ?', answer: 'PV simple : 25 000 FCFA ; partage : 1 % ; mutation : selon le bien ; timbre selon l’acte ; jamais de cumul automatique.', sources: 'CGI art. 703, 748 et 835', status: 'CERTAIN' },
  { id: 'Q25', type: 'CLOTURE', question: 'Autres pièces du greffe ?', answer: 'Liste de Q22 + pièces paramétrables selon le greffe, la situation fiscale, les sûretés, les salariés et les actifs.', sources: 'AUDCG art. 58', status: 'CERTAIN' },
];

export const CI_MODELS: ChangeType[] = ['NOM', 'ACTIVITE', 'REDUCTION', 'DISSOLUTION', 'CLOTURE'];

/** Questions encore ouvertes pour un modèle ivoirien ; vide = aucune réserve juridique. */
export function openLegalQuestions(country: string, type: ChangeType): LegalAnswer[] {
  if (country.toUpperCase() !== 'CI') return [];
  return CI_ANSWERS.filter(a => a.type === type && a.status === 'TO_CONFIRM').map(a => {
    const rules = ciQuestionRules(a.id);
    return rules.length ? { ...a, answer: rules.map(r => `${r.status} : ${r.text}`).join('\n'), sources: rules.map(r => `${r.source}${r.article ? ` (${r.article})` : ''} — ${r.jurisdiction}, vérifié ${r.checkedOn}`).join('\n') } : a;
  });
}

/** Valeur nominale minimale d'une part et capital minimum (null = librement fixé). */
export const CI_SARL = { minNominal: 5_000, minCapital: null as number | null };

// ---------- Moteur de frais versionné ----------
export type FeeKind = 'HONORAIRES' | 'GREFFE' | 'ENREGISTREMENT' | 'TIMBRE' | 'PUBLICATION' | 'NOTAIRE' | 'IRVM' | 'PROPORTIONNEL';
export type FeeLine = {
  id: string; kind: FeeKind; label: string; jurisdiction: 'CI'; effectiveFrom: string; source: string;
  base: string; rate: string | null; amount: number | null; exemptions: string | null; validation: 'VALIDATED_LEGALIS' | 'TO_CONFIRM';
};
/** amount null = à déterminer : jamais compté comme zéro. */
export const CI_FEES: FeeLine[] = [
  { id: 'honoraires', kind: 'HONORAIRES', label: 'Honoraires SANKOFA ONE', jurisdiction: 'CI', effectiveFrom: '2026-11-01', source: 'Grille SANKOFA ONE', base: 'Par modification', rate: null, amount: 20_000, exemptions: null, validation: 'VALIDATED_LEGALIS' },
  { id: 'greffe-modif', kind: 'GREFFE', label: 'Inscription modificative au RCCM', jurisdiction: 'CI', effectiveFrom: '2025-01-01', source: 'Décret n° 2013-279 du 24 avril 2013 modifié en 2025', base: 'Par inscription', rate: null, amount: 10_000, exemptions: null, validation: 'VALIDATED_LEGALIS' },
  { id: 'greffe-dissolution', kind: 'GREFFE', label: 'Déclaration de dissolution au RCCM', jurisdiction: 'CI', effectiveFrom: '2025-01-01', source: 'Décret n° 2013-279 modifié en 2025', base: 'Par inscription', rate: null, amount: 10_000, exemptions: null, validation: 'VALIDATED_LEGALIS' },
  { id: 'greffe-radiation', kind: 'GREFFE', label: 'Radiation au RCCM', jurisdiction: 'CI', effectiveFrom: '2025-01-01', source: 'Décret n° 2013-279 modifié en 2025', base: 'Par radiation', rate: null, amount: 10_000, exemptions: null, validation: 'VALIDATED_LEGALIS' },
  { id: 'enr-fixe', kind: 'ENREGISTREMENT', label: 'Droit fixe d’enregistrement (si applicable)', jurisdiction: 'CI', effectiveFrom: '2021-01-01', source: 'CGI art. 703 et 703-35', base: 'PV sans droit proportionnel', rate: null, amount: 25_000, exemptions: null, validation: 'VALIDATED_LEGALIS' },
  { id: 'partage', kind: 'PROPORTIONNEL', label: 'Droit de partage', jurisdiction: 'CI', effectiveFrom: '2021-01-01', source: 'CGI art. 748', base: 'Actif partagé', rate: '1 %', amount: null, exemptions: null, validation: 'VALIDATED_LEGALIS' },
  { id: 'timbre', kind: 'TIMBRE', label: 'Droits de timbre', jurisdiction: 'CI', effectiveFrom: '2021-01-01', source: 'CGI art. 835', base: 'Nature et dimensions des documents', rate: null, amount: null, exemptions: null, validation: 'TO_CONFIRM' },
  { id: 'annonces', kind: 'PUBLICATION', label: 'Annonces légales', jurisdiction: 'CI', effectiveFrom: '2026-11-28', source: 'Tarif du journal habilité', base: 'Par avis', rate: null, amount: null, exemptions: null, validation: 'TO_CONFIRM' },
  { id: 'notaire', kind: 'NOTAIRE', label: 'Honoraires notariaux éventuels', jurisdiction: 'CI', effectiveFrom: '2026-11-28', source: 'Devis du notaire', base: 'Sur devis', rate: null, amount: null, exemptions: null, validation: 'TO_CONFIRM' },
  { id: 'irvm', kind: 'IRVM', label: 'IRVM sur remboursement ou boni', jurisdiction: 'CI', effectiveFrom: '2025-01-01', source: 'CGI art. 180 et s.', base: 'Selon bénéficiaire et nature du revenu', rate: null, amount: null, exemptions: 'Selon régime du bénéficiaire', validation: 'TO_CONFIRM' },
];

const FEES_BY_TYPE: Partial<Record<ChangeType, string[]>> = {
  NOM: ['honoraires', 'greffe-modif', 'enr-fixe', 'timbre', 'annonces', 'notaire'],
  ACTIVITE: ['honoraires', 'greffe-modif', 'enr-fixe', 'timbre', 'annonces', 'notaire'],
  REDUCTION: ['honoraires', 'greffe-modif', 'enr-fixe', 'partage', 'timbre', 'annonces', 'notaire', 'irvm'],
  DISSOLUTION: ['honoraires', 'greffe-dissolution', 'enr-fixe', 'timbre', 'annonces', 'notaire'],
  CLOTURE: ['honoraires', 'greffe-radiation', 'enr-fixe', 'partage', 'timbre', 'annonces', 'irvm'],
};

/** Frais séparés : montants confirmés et lignes à déterminer (jamais additionnées comme zéro). */
export function feeBreakdown(type: ChangeType) {
  const lines = (FEES_BY_TYPE[type] ?? []).map(id => CI_FEES.find(f => f.id === id)!);
  const known = lines.filter(l => l.amount !== null);
  return { lines, knownTotal: known.reduce((t, l) => t + l.amount!, 0), pending: lines.filter(l => l.amount === null), complete: known.length === lines.length };
}

// ---------- Activités réglementées (référentiel indicatif, non exhaustif) ----------
export const CI_REGULATED_ACTIVITIES: { id: string; label: string; keywords: string[]; authority: string }[] = [
  { id: 'banque', label: 'Banque et établissement financier', keywords: ['banque', 'bancaire', 'établissement financier', 'crédit'], authority: 'Ministère chargé des Finances, BCEAO, Commission bancaire' },
  { id: 'paiement', label: 'Services de paiement', keywords: ['paiement', 'monnaie électronique', 'transfert d’argent', "transfert d'argent"], authority: 'BCEAO' },
  { id: 'microfinance', label: 'Microfinance', keywords: ['microfinance', 'micro-finance'], authority: 'Ministère chargé des Finances, autorités monétaires' },
  { id: 'assurance', label: 'Assurances', keywords: ['assurance', 'courtage d’assurance'], authority: 'Direction des assurances, autorités CIMA' },
  { id: 'telecom', label: 'Télécommunications', keywords: ['télécommunication', 'telecom', 'fournisseur d’accès'], authority: 'ARTCI' },
  { id: 'transport', label: 'Transport routier', keywords: ['transport routier', 'transport de marchandises', 'transport de voyageurs'], authority: 'Ministère chargé des Transports' },
  { id: 'pharmacie', label: 'Pharmacie', keywords: ['pharmacie', 'médicament', 'officine'], authority: 'Ministère chargé de la Santé, autorités pharmaceutiques' },
  { id: 'clinique', label: 'Clinique et établissement sanitaire', keywords: ['clinique', 'centre de santé', 'cabinet médical'], authority: 'Ministère chargé de la Santé' },
  { id: 'optique', label: 'Optique médicale', keywords: ['optique', 'lunetterie', 'opticien'], authority: 'Autorités sanitaires compétentes' },
  { id: 'ecole', label: 'Établissement scolaire privé', keywords: ['école', 'établissement scolaire', 'enseignement primaire', 'enseignement secondaire'], authority: 'Ministère chargé de l’Éducation' },
  { id: 'formation', label: 'Formation professionnelle privée', keywords: ['formation professionnelle', 'centre de formation'], authority: 'Ministère chargé de la Formation professionnelle' },
  { id: 'superieur', label: 'Enseignement supérieur privé', keywords: ['enseignement supérieur', 'université', 'grande école'], authority: 'Ministère chargé de l’Enseignement supérieur' },
  { id: 'securite', label: 'Sécurité privée', keywords: ['sécurité privée', 'gardiennage', 'surveillance'], authority: 'Ministère chargé de l’Intérieur' },
  { id: 'mines', label: 'Mines et carrières', keywords: ['mine', 'minier', 'carrière', 'orpaillage'], authority: 'Ministère chargé des Mines' },
  { id: 'hydrocarbures', label: 'Hydrocarbures', keywords: ['hydrocarbure', 'carburant', 'station-service', 'pétrole', 'gaz'], authority: 'Ministère chargé du Pétrole et de l’Énergie' },
  { id: 'voyages', label: 'Agence de voyages', keywords: ['agence de voyage', 'billetterie', 'tourisme'], authority: 'Ministère chargé du Tourisme' },
  { id: 'cafe-cacao', label: 'Exportation de café et cacao', keywords: ['cacao', 'café', 'cafe'], authority: 'Conseil du Café-Cacao' },
  { id: 'comptable', label: 'Expertise comptable', keywords: ['expertise comptable', 'expert-comptable', 'commissariat aux comptes'], authority: 'Ordre des experts-comptables' },
  { id: 'avocat', label: 'Avocat', keywords: ['avocat'], authority: 'Ordre des avocats' },
  { id: 'notaire', label: 'Notaire', keywords: ['notaire', 'notarial'], authority: 'Ministère chargé de la Justice, instances notariales' },
  { id: 'audiovisuel', label: 'Audiovisuel', keywords: ['audiovisuel', 'radio', 'télévision'], authority: 'HACA' },
  { id: 'environnement', label: 'Environnement et installations classées', keywords: ['installation classée', 'déchets', 'traitement des déchets'], authority: 'ANDE, CIAPOL' },
];

/** Activités du référentiel qui correspondent au texte saisi (aucune = pas de conclusion « activité libre »). */
export function matchRegulatedActivities(text: string) {
  const t = ` ${text.toLowerCase().replace(/[’]/g, "'")} `;
  return CI_REGULATED_ACTIVITIES.filter(a => a.keywords.some(k => t.includes(k.toLowerCase().replace(/[’]/g, "'"))));
}

// ---------- Étapes juridiques affichées au back-office ----------
export const LEGAL_STAGES = {
  DRAFT: 'Brouillon', AWAITING_DOCUMENTS: 'En attente de pièces', AWAITING_LEGAL_REVIEW: 'En attente de contrôle juridique',
  AWAITING_TAX_REVIEW: 'En attente de contrôle fiscal', JURIST_VALIDATED: 'Validé par un juriste', ACTS_SIGNED: 'Actes signés',
  FILING_IN_PROGRESS: 'Formalités administratives en cours', COMPLETED: 'Dossier finalisé', REJECTED: 'Rejeté ou à régulariser',
} as const;
export type LegalStage = keyof typeof LEGAL_STAGES;

/** Étape juridique dérivée du dossier ; « finalisé » seulement avec un justificatif officiel reçu et contrôlé. */
export function legalStage(c: { status: string; templateValidated: boolean; actsReady: boolean; taxReviewNeeded?: boolean; taxReviewed?: boolean; proofVerified?: boolean }): LegalStage {
  if (c.status === 'REJECTED' || c.status === 'CANCELLED') return 'REJECTED';
  if (c.status === 'APPLIED') return c.proofVerified === false ? 'FILING_IN_PROGRESS' : 'COMPLETED';
  if (c.status === 'FILED') return 'FILING_IN_PROGRESS';
  if (c.status === 'SIGNED') return 'ACTS_SIGNED';
  if (!c.actsReady) return c.status === 'SUBMITTED' ? 'AWAITING_DOCUMENTS' : 'DRAFT';
  if (!c.templateValidated) return 'AWAITING_LEGAL_REVIEW';
  if (c.taxReviewNeeded && !c.taxReviewed) return 'AWAITING_TAX_REVIEW';
  return 'JURIST_VALIDATED';
}

/** Tâches de cessation générées après une dissolution (échéances à confirmer sauf DGI). */
export const CI_CESSATION_TASKS = [
  'DGI : déclaration de cessation d’activité dans les 10 jours de la cessation effective',
  'DGI : régularisation des déclarations fiscales',
  'CNPS : déclaration de cessation d’emploi au départ des salariés',
  'CNPS : régularisation des cotisations avant clôture',
  'Inspection du travail : formalités liées aux ruptures',
  'Autorités sectorielles : restitution ou retrait des agréments',
];
