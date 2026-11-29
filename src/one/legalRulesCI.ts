// Supplied legal review of 29 November 2026. No inferred exemptions, sector permits or nationwide court practices.
export type CiValidation = 'LEGAL_VERIFIED' | 'ADMIN_VERIFIED' | 'LEGAL_REVIEW_REQUIRED' | 'ADMIN_CONFIRMATION_REQUIRED' | 'SECTOR_VALIDATION_REQUIRED';
export type CiRule = { id: string; question: string; status: CiValidation; text: string; source: string; article: string | null; effectiveFrom: string | null; jurisdiction: 'CI' | 'CI-TCA'; checkedOn: string };
const rule = (id: string, question: string, status: CiValidation, text: string, source: string, article: string | null, jurisdiction: 'CI' | 'CI-TCA' = 'CI', effectiveFrom: string | null = null): CiRule => ({ id, question, status, text, source, article, jurisdiction, effectiveFrom, checkedOn: '2026-11-29' });
export const CI_RULES: readonly CiRule[] = [
  rule('fixed-reference', 'Q2', 'LEGAL_VERIFIED', 'Droit fixe de référence : 25 000 FCFA ; ne vaut pas liquidation définitive de chaque acte.', 'Annexe fiscale loi n° 2023-1000 du 18 décembre 2023 ; CGI', '703 ; annexe art. 2', 'CI', '2024-01-01'),
  rule('fixed-qualification', 'Q2', 'LEGAL_REVIEW_REQUIRED', 'Qualification de l’acte, exemptions et opérations concomitantes à vérifier ; timbre séparé.', 'CGI consolidé 2026 à contrôler', '703 ; 827 à 842'),
  rule('tca-modification', 'Q4', 'ADMIN_VERIFIED', 'TCA : M2 ×2, RCCM antérieur authentifié ×1, statuts actualisés ×1 ; frais indiqués 17 000 FCFA hors fiscalité, publication et honoraires.', 'Fiche inscriptions modificatives du Tribunal de commerce d’Abidjan fournie dans l’avis', null, 'CI-TCA'),
  rule('modification-local', 'Q4', 'ADMIN_CONFIRMATION_REQUIRED', 'PV, publication et pièces conditionnelles à confirmer pour la modification et le greffe compétent ; ne pas étendre le TCA à toute la CI.', 'Fiche TCA ; avis du 29 novembre', null),
  rule('regulated-principle', 'Q5', 'LEGAL_VERIFIED', 'Objet social et autorisation effective d’exercice sont distincts.', 'AUSCGIE', '21'),
  rule('regulated-sector', 'Q5', 'SECTOR_VALIDATION_REQUIRED', 'Licence, texte sectoriel, autorité, conditions et coûts à vérifier activité par activité ; inventaire non exhaustif.', 'Portail officiel e-Licences CEPICI ; textes sectoriels à identifier', null),
  rule('activity-tax-reference', 'Q7', 'LEGAL_VERIFIED', 'Même droit fixe de référence que Q2 pour une simple modification de l’objet social.', 'CGI', '703'),
  rule('stamp-qualification', 'Q7', 'LEGAL_REVIEW_REQUIRED', 'Barème de travail 4 000 / 2 000 / 1 000 FCFA par feuille registre / normale / demi-feuille ; formats et exemptions à confirmer au CGI consolidé.', 'Reproduction CGI 2026 citée dans l’avis ; rapprochement officiel requis', '835'),
  rule('reduction-publication', 'Q11', 'LEGAL_VERIFIED', 'SARL, réduction non motivée par des pertes : opposition 30 jours depuis publication effective, pas depuis AGE ou dépôt.', 'AUSCGIE', '370', 'CI', '2014-01-30'),
  rule('reduction-certificate', 'Q11', 'ADMIN_CONFIRMATION_REQUIRED', 'Journaux habilités, pièces et délai du certificat à confirmer auprès du greffe ; aucune génération de certificat officiel.', 'Greffe compétent ; avis du 29 novembre', null),
  rule('dgi-cessation', 'Q17', 'LEGAL_VERIFIED', 'Déclaration de cessation à la DGI : 10 jours depuis cessation effective.', 'Doctrine DGI et formulaire officiel de cessation cités dans l’avis', null),
  rule('cessation-local', 'Q17', 'ADMIN_CONFIRMATION_REQUIRED', 'CNPS, inspection du travail, salariés et autorités sectorielles : obligations et justificatifs selon situation ; échéances particulières à contrôler.', 'CNPS ; décret n° 96-209 du 7 mars 1996', null),
  rule('tup-distinction', 'Q18', 'LEGAL_VERIFIED', 'Associé unique personne morale : TUP sous conditions art. 201, opposition 30 jours depuis publication ; associé personne physique : liquidation.', 'AUSCGIE', '200 ; 201'),
  rule('same-day-review', 'Q18', 'LEGAL_REVIEW_REQUIRED', 'Deux actes distincts ; préparation simultanée seulement sous contrôle juridique ; ni clôture ni acceptation simultanée garanties.', 'AUSCGIE ; avis du 29 novembre', '203 et suivants ; 217 et suivants'),
  rule('tca-dissolution', 'Q20', 'ADMIN_VERIFIED', 'TCA : M2 ×2, RCCM authentifié ×1, PV enregistré original ×1 + photocopie ×1 ; nomination du liquidateur.', 'Fiche dissolution du Tribunal de commerce d’Abidjan citée dans l’avis', 'AUSCGIE 266', 'CI-TCA'),
  rule('dissolution-local', 'Q20', 'ADMIN_CONFIRMATION_REQUIRED', 'Acceptation du liquidateur, identité, publicité, procuration et fiscalité selon greffe ; aucune légalisation universelle.', 'Greffe compétent ; fiche TCA', null),
  rule('ordinary-majority', 'Q21', 'LEGAL_VERIFIED', 'Première consultation ordinaire SARL : plus de la moitié du capital, jamais un seuil rigide de 51 %.', 'AUSCGIE', '349'),
  rule('closing-majority', 'Q21', 'LEGAL_REVIEW_REQUIRED', 'Application à la clôture à valider selon statuts, régime de liquidation et consultation ; art. 235 ne règle pas à lui seul art. 217.', 'AUSCGIE', '217 ; 218 ; 233 ; 235 ; 349'),
  rule('tca-radiation', 'Q22', 'ADMIN_VERIFIED', 'Liste TCA et frais indiqués 27 000 FCFA ; attestations DGI/CNPS non universellement requises par cette fiche.', 'Fiche radiation personnes morales du Tribunal de commerce d’Abidjan citée dans l’avis', null, 'CI-TCA'),
  rule('radiation-deadlines', 'Q22', 'LEGAL_VERIFIED', 'Deux échéances : un mois depuis clôture des opérations et un mois depuis publication ; retenir la plus proche applicable.', 'AUDCG ; AUSCGIE', 'AUDCG 58 ; AUSCGIE 220 ; 268'),
  rule('radiation-local', 'Q22', 'ADMIN_CONFIRMATION_REQUIRED', 'Variantes du greffe, nature de dissolution et justificatifs de non-appel/non-opposition à confirmer.', 'Greffe compétent ; avis du 29 novembre', null),
];
export const ciQuestionRules = (question: string) => CI_RULES.filter(r => r.question === question);
export const ciPendingRules = (question: string) => ciQuestionRules(question).filter(r => !['LEGAL_VERIFIED', 'ADMIN_VERIFIED'].includes(r.status));
export const TCA_DOCUMENTS = {
  modification: ['M2 ×2', 'RCCM antérieur et modifications authentifiés ×1', 'Statuts actualisés ×1', 'PV d’AGE/décision associé unique : à confirmer selon modification', 'Publication, procuration, fiscalité et PV de dépôt : selon formalité'],
  dissolution: ['M2 ×2', 'RCCM antérieur authentifié ×1', 'PV dissolution enregistré : original ×1 + photocopie ×1', 'Nomination et acceptation du liquidateur', 'Identité, publication, procuration, PV dépôt et fiscalité : selon exigences'],
  radiation: ['M2 ×1', 'M4 ×1', 'Demande de certificat de radiation sur papier libre ×1', 'PV dissolution enregistré : original ×1 + photocopie ×1', 'Journal annonce dissolution ×1', 'Certificat non-appel/non-opposition demandé par fiche TCA : photocopie ×1', 'Rapport liquidateur ×1', 'Comptes définitifs ×1', 'Avis clôture ×1', 'PV clôture enregistré : original ×1 + photocopie ×1', 'PV dépôt ×3'],
} as const;

/** Scope is required: court-specific amounts are never a national tariff. */
export function tcaFees(jurisdiction: string, kind: 'modification' | 'radiation') {
  if (jurisdiction !== 'CI-TCA') return null;
  const lines = [{ label: kind === 'radiation' ? 'Radiation' : 'Inscription modificative', amount: 10_000 }, ...(kind === 'radiation' ? [{ label: 'Certificat de radiation', amount: 10_000 }] : []), { label: 'PV de dépôt', amount: 5_000 }, { label: 'Numérisation', amount: 2_000 }];
  return { lines, total: lines.reduce((sum, l) => sum + l.amount, 0), excludesTaxAndPublicationAndFees: true };
}
export function ordinaryMajority(totalShares: number, favourableShares: number): boolean {
  return Number.isSafeInteger(totalShares) && Number.isSafeInteger(favourableShares) && totalShares > 0 && favourableShares >= 0 && favourableShares <= totalShares && favourableShares > totalShares / 2;
}
const isoDate = (s: string): Date | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
};
export function ciDaysAfter(date: string, days: 10 | 30): string | null {
  const d = isoDate(date); if (!d) return null;
  d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10);
}
export function ciMonthAfter(date: string): string | null {
  const d = isoDate(date); if (!d) return null;
  const day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last)); return d.toISOString().slice(0, 10);
}
export function radiationDeadlines(closed: string | null, published: string | null) {
  const operations = closed ? ciMonthAfter(closed) : null;
  const publication = published ? ciMonthAfter(published) : null;
  const applicable = [operations, publication].filter((d): d is string => d !== null).sort();
  return { operations, publication, earliest: applicable[0] ?? null, complete: operations !== null && publication !== null };
}
export function reductionMayComplete(country: string, form: string, lossDriven: boolean, published: string | null, today: string, oppositionSatisfied: boolean): boolean {
  if (country !== 'CI' || form !== 'SARL' || !oppositionSatisfied || !isoDate(today)) return false;
  if (lossDriven) return true; // only this opposition check; other legal gates still apply
  const end = published ? ciDaysAfter(published, 30) : null;
  return end !== null && today >= end;
}
export function provisionalStamp(sheets: readonly { kind: 'register' | 'normal' | 'half'; count: number; taxable: boolean }[]): { amount: number; final: false; status: 'LEGAL_REVIEW_REQUIRED' } | null {
  const rates = { register: 4000, normal: 2000, half: 1000 };
  if (sheets.some(s => !Number.isSafeInteger(s.count) || s.count < 0 || s.count > 10000 || !(s.kind in rates))) return null;
  return { amount: sheets.reduce((sum, s) => sum + (s.taxable ? rates[s.kind] * s.count : 0), 0), final: false, status: 'LEGAL_REVIEW_REQUIRED' };
}