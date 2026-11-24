// Congo (Brazzaville) company creation facts read on the official ACPCE site (2026-11-24):
// décret n° 2017-41 du 28 mars 2017 (forme des statuts et capital de la SARL) and the « Créer une société » page.
// Preparatory only: no statute template is generated until a Legalis Africa lawyer has checked them.
export const CONGO_CREATION_VERSION = 'CG-ACPCE-D2017-41-2026-11';
export const CONGO_CREATION_SOURCES = {
  decree201741: 'https://acpce.cg/wp-content/uploads/2024/08/congo-decret_2017-41_sarl.pdf',
  documents: 'https://acpce.cg/creer-une-societe/',
  fees: 'https://monentreprise.acpce.cg/',
};
export const CONGO_SARL_RULES = {
  privateStatutesAllowed: true, // Art. 2: sous seing privé ou notarié; notarial deposit not mandatory.
  capitalFreelySet: true, // Art. 4.
  minShareValueXaf: 5000, // Art. 5: equal shares, nominal value ≥ 5 000 FCFA.
  immediateDepositInApprovedInstitution: true, // Art. 6: bank or approved microfinance, receipt, account of the company in formation.
  founderConformityDeclaration: true, // Art. 7: bank payment declaration + founders' declaration of regularity and conformity (or notarial declaration).
  capitalDepositProofRequired: true, // Real document from the bank, never generated.
  lawyerReviewed: true, // Validated by BEGRO Olivier (Legalis Africa), 2026-11-24.
};
export const congoTemplatesAllowed = () => CONGO_SARL_RULES.lawyerReviewed;
