// Niger company creation facts read on the official Maison de l'Entreprise site (mde.ne, 2026-11-24).
// Fees are not published on the official site (only a third-party copy), so none are shown.
// Preparatory only: no statute template is generated until a Legalis Africa lawyer has checked them.
export const NIGER_CREATION_VERSION = 'NE-MDE-2026-11';
export const NIGER_CREATION_SOURCES = { mde: 'https://www.mde.ne/', statuteModel: 'https://www.mde.ne/uploads/Modele_Statu.docx' };
export const NIGER_SARL_RULES = {
  privateStatutesAllowed: true, // « les actes sous seing privé sont autorisés ».
  statuteCopies: 4,
  capitalDepositProofRequired: true, // Bank proof (private statutes) or notarial DNSV — real document, never generated.
  feesPublishedOfficially: false,
  lawyerReviewed: true, // Validated by BEGRO Olivier (Legalis Africa), 2026-11-24.
};
export const nigerTemplatesAllowed = () => NIGER_SARL_RULES.lawyerReviewed;
