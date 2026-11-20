// États financiers & liasse fiscale (cahier CDC-SO-EF-2026-11-16), lot 1 : accès, choix du système, forfait, dossier par exercice.
// Règles pures (navigateur + serveur). Rien ici ne produit un état financier ni ne dépose quoi que ce soit.

/** Version du paquet de règles : SYSCOHADA révisé (AUDCIF du 26 janvier 2017), Côte d'Ivoire. */
export const EF_RULEPACK = 'CI-SYSCOHADA-2017-EF-1';
/** Pays où le service est préparé. Les autres pays affichent « en préparation ». */
export const EF_COUNTRIES = ['CI'] as const;

export type EfSector = 'NEGOCE' | 'ARTISANAT' | 'SERVICES' | 'MIXTE' | 'SPECIFIQUE' | 'OSC';
export type EfRegime = 'SMT' | 'NORMAL';

/** SMT possible seulement si le chiffre d'affaires annuel HT est STRICTEMENT inférieur à ces seuils (FCFA). */
export const SMT_THRESHOLDS: Record<'NEGOCE' | 'ARTISANAT' | 'SERVICES', number> = { NEGOCE: 60_000_000, ARTISANAT: 40_000_000, SERVICES: 30_000_000 };

export const SECTOR_LABEL: Record<EfSector, string> = {
  NEGOCE: 'Commerce (achat et revente)',
  ARTISANAT: 'Artisanat',
  SERVICES: 'Services',
  MIXTE: 'Plusieurs activités à la fois',
  SPECIFIQUE: 'Banque, assurance, microfinance ou autre secteur à règles comptables propres',
  OSC: 'Association, ONG ou fondation',
};
export const isEfSector = (v: unknown): v is EfSector => typeof v === 'string' && Object.prototype.hasOwnProperty.call(SECTOR_LABEL, v);

export type EfEligibility =
  | { ok: true; regime: EfRegime; reasons: string[]; humanReview: boolean; threshold?: number }
  | { ok: false; code: 'COUNTRY_PENDING' | 'SECTOR_EXCLUDED' | 'OSC_SYCEBNL' | 'NEEDS_REVIEW' | 'INVALID_INPUT'; message: string; humanReview: boolean };

/** Choix système normal / SMT, avec la raison affichée. Toute situation ambiguë renvoie vers un avis humain. */
export function efEligibility(input: { country: string; sector: unknown; turnoverHT: unknown; optionNormal?: boolean }): EfEligibility {
  const country = String(input.country || '').toUpperCase();
  if (!(EF_COUNTRIES as readonly string[]).includes(country)) return { ok: false, code: 'COUNTRY_PENDING', message: 'Ce service est en préparation pour ton pays. Il est d’abord ouvert en Côte d’Ivoire.', humanReview: false };
  if (!isEfSector(input.sector)) return { ok: false, code: 'INVALID_INPUT', message: 'Choisis ton activité.', humanReview: false };
  if (input.sector === 'OSC') return { ok: false, code: 'OSC_SYCEBNL', message: 'Les associations, ONG et fondations suivent un autre système (SYCEBNL). Ce service arrivera plus tard.', humanReview: false };
  if (input.sector === 'SPECIFIQUE') return { ok: false, code: 'SECTOR_EXCLUDED', message: 'Ton secteur a ses propres règles comptables. Un conseiller doit étudier ton cas.', humanReview: true };
  const raw = input.turnoverHT;
  const ca = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN; // empty answer is never read as 0
  if (!Number.isFinite(ca) || ca < 0 || !Number.isInteger(ca)) return { ok: false, code: 'INVALID_INPUT', message: 'Indique ton chiffre d’affaires de l’année, hors taxes, en FCFA (nombre entier).', humanReview: false };
  if (input.optionNormal) return { ok: true, regime: 'NORMAL', reasons: ['Tu as choisi le système normal.'], humanReview: false };
  if (input.sector === 'MIXTE') return { ok: false, code: 'NEEDS_REVIEW', message: 'Avec plusieurs activités, le seuil à appliquer dépend de ta situation. Un conseiller confirme le système avant d’ouvrir le dossier.', humanReview: true };
  const limit = SMT_THRESHOLDS[input.sector];
  if (ca < limit) return { ok: true, regime: 'SMT', threshold: limit, reasons: ['Ton chiffre d’affaires est sous le seuil de ton activité : le système minimal de trésorerie (SMT) est possible.', 'Les autres conditions du SMT et tes options restent vérifiées par un conseiller.'], humanReview: false };
  return { ok: true, regime: 'NORMAL', threshold: limit, reasons: ['Ton chiffre d’affaires atteint le seuil de ton activité : système normal.'], humanReview: false };
}

/** Exercices acceptés : les 5 derniers exercices et l'exercice en cours. */
export function efFiscalYearError(year: unknown, nowYear = new Date().getUTCFullYear()): string | null {
  const y = Number(year);
  if (!Number.isInteger(y) || y < nowYear - 5 || y > nowYear) return `Choisis un exercice entre ${nowYear - 5} et ${nowYear}.`;
  return null;
}

/** Ce que contient chaque jeu d'états (aucun tableau des flux propre au système normal dans le SMT). */
export const EF_STATEMENTS: Record<EfRegime, string[]> = {
  NORMAL: ['Fiche d’identification', 'Bilan (actif et passif)', 'Compte de résultat', 'Tableau des flux de trésorerie', 'Notes annexes'],
  SMT: ['Fiche d’identification', 'Bilan', 'Compte de résultat', 'Notes annexes et tableaux complémentaires du modèle SMT'],
};

/**
 * Forfaits proposés par le cahier. Prix NON validés : rien n'est affiché ni payable tant qu'Olivier ne les a pas approuvés
 * (les prix payables vivront dans payments.ts, au lot 4).
 */
export const EF_OFFERS: Record<EfRegime, { code: string; includes: string[]; excludes: string[] }> = {
  SMT: { code: 'EF_SMT_CI', includes: ['Préparation des états SMT', 'Contrôles de cohérence', 'Exports PDF et Excel', 'Dossier pour la revue du professionnel'], excludes: ['Reconstitution ou saisie de la comptabilité (sur devis)', 'Visa ou certificat d’un professionnel habilité et aide au dépôt (sur devis séparé)'] },
  NORMAL: { code: 'EF_SN_CI', includes: ['Préparation du jeu complet du système normal', 'Notes annexes', 'Contrôles de cohérence', 'Exports PDF et Excel'], excludes: ['Reconstitution ou saisie de la comptabilité (sur devis)', 'Visa ou certificat d’un professionnel habilité et aide au dépôt (sur devis séparé)'] },
};
// Prix approuvés par Olivier le 20 nov. 2026 ; paiement unique, sans remise ni abonnement. Fermé par l'interrupteur « ef_payments ».
export const EF_PRICE_APPROVED = true;
export const EF_PRICES: Record<EfRegime, { product: 'EF_SMT' | 'EF_SN'; amount: number; label: string }> = {
  SMT: { product: 'EF_SMT', amount: 75_000, label: 'États financiers SYSCOHADA — système minimal de trésorerie (paiement unique)' },
  NORMAL: { product: 'EF_SN', amount: 150_000, label: 'États financiers SYSCOHADA — système normal (paiement unique)' },
};
/** Séries de corrections demandées par le professionnel comprises dans le prix (choix d'Olivier) ; au-delà, sur devis. */
export const EF_CORRECTIONS_INCLUDED = 1;

/** Moment du paiement : après les contrôles et des états produits, avant la revue. '' = payable. */
export function efPaymentBlocker(o: { isOwner: boolean; paymentsOpen: boolean; status: string; paid: boolean; blocking: number; versions: number }): string {
  if (!o.isOwner) return 'Seul le dirigeant peut payer ce dossier.';
  if (o.paid) return 'Ce dossier est déjà payé.';
  if (o.status === 'ANNULE') return 'Ce dossier est annulé.';
  if (!o.paymentsOpen) return 'Le paiement des états financiers n’est pas encore ouvert.';
  if (o.blocking > 0) return 'Corrige d’abord les points à corriger.';
  if (o.versions < 1) return 'Produis d’abord tes états (PDF et Excel).';
  return '';
}

/** Étapes du dossier (cahier § 9). Les étapes officielles ne s'affichent que sur preuve. */
export const EF_STATUSES = ['BROUILLON', 'DONNEES_EN_ATTENTE', 'PRECONTROLE', 'ANOMALIES_A_CORRIGER', 'PRET_POUR_REVUE', 'REVUE_COMPTABLE', 'VALIDE_PAR_PROFESSIONNEL', 'PRET_AU_DEPOT', 'TRANSMIS_SUR_PREUVE', 'ACCUSE_ARCHIVE', 'CORRECTIONS_DEMANDEES', 'ANNULE'] as const;
export type EfStatus = typeof EF_STATUSES[number];
export const EF_STATUS_LABEL: Record<EfStatus, string> = {
  BROUILLON: 'Brouillon', DONNEES_EN_ATTENTE: 'Données à fournir', PRECONTROLE: 'Contrôle des données', ANOMALIES_A_CORRIGER: 'Points à corriger', PRET_POUR_REVUE: 'Prêt pour la revue',
  REVUE_COMPTABLE: 'En revue comptable', VALIDE_PAR_PROFESSIONNEL: 'Validé par le professionnel', PRET_AU_DEPOT: 'Prêt au dépôt', TRANSMIS_SUR_PREUVE: 'Déposé (preuve reçue)', ACCUSE_ARCHIVE: 'Accusé DGI archivé',
  CORRECTIONS_DEMANDEES: 'Corrections demandées', ANNULE: 'Annulé',
};
