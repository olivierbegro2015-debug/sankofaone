// Burkina Faso SARL creation facts verified on official sources (2026-11-24).
// Preparatory only: no template is generated until decree 2014-462 itself has been read.
export const BURKINA_CREATION_VERSION = 'BF-SARL-2016-314-2026-11-24';
export const BURKINA_CREATION_SOURCES = {
  cefore: 'https://www.me.bf/wp-content/uploads/2026/05/M1-Creation-Personne-Morale-010626.pdf',
  capitalDecree: 'https://www.ohada.com/uploads/actualite/3021/decret-n-2016-314.pdf',
};
export const BURKINA_SARL_RULES = {
  privateStatutes: true, // CEFORE sheet 01/06/2026: « statuts sous seing privé permise ».
  capitalFreelySet: true, // Decree 2016-314, art. 1 rewriting art. 3 of decree 2014-462.
  ceforeStatedMinimumCapital: 5000, // CEFORE sheet; decree text itself says freely set.
  bankDepositAttestationRequired: true, // Real attestation in the company name, never generated.
  dsvOrDrcRequired: true, // « DSV et/ou DRC » required; no verified private model yet.
  baseDecreeRead: false, // Decree 2014-462 (other articles) still to read before any template.
};
export const burkinaTemplatesAllowed = () => BURKINA_SARL_RULES.baseDecreeRead;
