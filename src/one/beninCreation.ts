// Verified national exceptions for SARL creation; this does not authorize an external filing.
export const BENIN_CREATION_VERSION = 'BJ-SARL-2014-220-2026-11-24';
export const BENIN_CREATION_SOURCES = {
  decree: 'https://sgg.gouv.bj/doc/decret-2014-220/download',
  guide: 'https://monentreprise.bj/APIEX_Guide_pratique_v2_3e1993847e.pdf',
  procedure: 'https://monentreprise.bj/API_Ex_Procedure_de_creation_e7d406da42.pdf',
  audcg: 'https://monentreprise.bj/Acte_uniforme_OHADA_du_15_decembre_2010_portant_sur_le_droit_commercial_general_451385d3c7.pdf',
};
export const BENIN_SARL_RULES = {
  privateStatutes: true, // Art. 2, both single-member and multi-member SARL.
  minimumCapital: null, // Art. 6: freely determined, equal nominal shares.
  minimumShareValue: null, // No unverified numeric nominal value is inserted in a draft.
  depositReceiptRequired: true, // Arts. 7-8: actual receipt from a licensed institution.
  generatePrivateDsv: false, // The decree specifies a receipt, not a fabricated declaration/receipt.
  sourceArticles: [2, 6, 7, 8] as const,
};
export const BENIN_WITHHELD_LIBRARY_STEMS = ['09_DSV_PROJET_NON_NOTARIE', '14_DRC_PROJET_SOUS_VALIDATION'] as const;
export const beninSwornStatementArticle = (formCode: string) => formCode === 'EI' ? 45 : 47;
export type BeninStatuteInput = {
  formCode: string; denomination?: string | undefined; objet?: string | undefined;
  adresse?: string | undefined; ville?: string | undefined; capital?: string | undefined;
  cash?: string | undefined; nomComplet?: string | undefined;
};
export function beninStatuteData(input: BeninStatuteInput) {
  if (input.formCode !== 'SARL' && input.formCode !== 'SARLU') return null;
  return {
    singleMember: input.formCode === 'SARLU',
    companyName: input.denomination, purpose: input.objet, seat: input.adresse, city: input.ville,
    declaredCapital: input.capital, plannedCashContribution: input.cash,
    proposedManager: input.nomComplet,
    // The manager is not necessarily a shareholder; payment and share allocation are not dossier fields.
    shareholderIdentity: undefined, paidCapital: undefined, depositBank: undefined,
    depositReference: undefined, shares: undefined, nominalShareValue: undefined,
  };
}