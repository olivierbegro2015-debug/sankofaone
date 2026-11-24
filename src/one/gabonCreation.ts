// Gabon company creation facts read in the official ANPI-Gabon guide (édition novembre 2026, read 2026-11-24).
// Preparatory only: no statute template is generated until a Legalis Africa lawyer has checked them
// and the ANPI legal-service certification requirement is handled (private statutes must be certified by it).
export const GABON_CREATION_VERSION = 'GA-ANPI-GUIDE-2026-11';
export const GABON_CREATION_SOURCES = {
  anpiGuide: 'https://www.investingabon.ga/mediatheque/download/19',
  gni: 'https://www.gni-anpigabon.com/',
};
export const GABON_SARL_RULES = {
  capitalFreelySet: true, // Guide, table 1.3: SARL / SARLU « fixé librement par les statuts » (AUSCGIE 2014).
  privateStatutesNeedAnpiCertification: true, // Sous seing privé « préalablement certifiés par le Service juridique de l'ANPI-Gabon » or notarial.
  statutesRegisteredAtTax: true, // Statutes and PV registered at the DGI.
  capitalDepositProofRequired: true, // Bank certificate or notarial declaration — real document, never generated.
  seegReceiptRequired: true, // Quittance or contrat SEEG.
  targetDelayHours: 48, // Complete file; indicative.
  lawyerReviewed: false, // Templates stay closed until a Legalis Africa lawyer validates them.
};
export const gabonTemplatesAllowed = () => GABON_SARL_RULES.lawyerReviewed;
