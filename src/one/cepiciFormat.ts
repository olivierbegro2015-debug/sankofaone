// Creation documents in the CEPICI layout for the other OHADA states (browser-safe, deterministic).
// The CEPICI Word models rest on the OHADA Uniform Acts: they are reused without the CEPICI logo and with every
// Ivorian reference rewritten for the country (nationalLaw.ts); a model still citing Ivorian law is withheld.
// The CEPICI PDF forms carry the Ivorian arms and the CEPICI address, so they are never reused: a Sankofa One
// information sheet with the same headings and the OHADA sworn statement (AUDCG art. 47) take their place.
// These are never presented as the form of a national one-stop shop: they are unofficial drafts to validate.
import { CEPICI_FORM_LABEL, officialFormsForRoute, type CepiciFormKey } from './cepiciForms';
import { autoActsCountry } from './nationalLaw';
import { BENIN_CREATION_SOURCES } from './beninCreation';

export const CEPICI_FORMAT_VERSION = 'FORMAT-GUICHET-OHADA-2026-11-23';

/** A national text read in full on an official source. */
export type LegalSource = { text: string; url: string };

/**
 * National basis of the SARL rules that the AUSCGIE leaves to each state « sauf dispositions nationales contraires »:
 * art. 10 (statutes by private deed without notarial deposit), art. 314 (subscription and payment statement without
 * a notary) and art. 311 (minimum capital). null = no national exception verified: the Uniform Act applies as such,
 * so the private DSV is not produced and the statutes carry the art. 10 notice (deposit with a notary).
 */
export const NOTARY_DEPOSIT_NOTICE = 'A défaut de texte national contraire vérifié, ces statuts établis sous seing privé doivent être déposés, avec reconnaissance d’écritures et de signatures par toutes les parties, au rang des minutes d’un notaire (article 10 de l’Acte uniforme révisé du 30 janvier 2014).';
export type SarlNationalBasis = { privateDeed: LegalSource | null; privateDsv: LegalSource | null; capital: LegalSource | null; checkedOn: string };

/** OHADA states (Côte d'Ivoire excluded) whose creation documents follow the CEPICI layout, enabled one at a time. */
export const SARL_NATIONAL_BASIS: Record<string, SarlNationalBasis> = {
  SN: {
    privateDeed: null,
    privateDsv: null,
    capital: { text: 'Loi n° 2015-07 du 9 avril 2015 portant réglementation du capital de la société à responsabilité limitée', url: 'https://justice.sec.gouv.sn/wp-content/uploads/textes-reglements/OHADA/Loi-n-2015-07-09-du-avril-2015-reglementation-capital-SARL-JO.pdf' },
    checkedOn: '2026-11-23', // APIX guide: notarial constitutive acts retained; no national exemption found.
  },
  BF: {
    privateDeed: { text: 'Décret n° 2014-462/PRES/PM/MJ/MICA du 26 mai 2014 (forme des statuts de SARL) ; guide officiel CEFORE/MEBF : « constitution des statuts sous seing privé permise »', url: 'https://www.me.bf/wp-content/uploads/2026/05/M1-Creation-Personne-Morale-010626.pdf' },
    privateDsv: null, // CEFORE lists « DSV et/ou DRC » without a text read in full allowing a private DSV: the notarial DSV stays.
    capital: { text: 'Décret n° 2016-314 du 23 mars 2016 modifiant l’article 3 du décret n° 2014-462 : capital de la SARL librement fixé par les associés', url: 'https://www.ohada.com/uploads/actualite/3021/decret-n-2016-314.pdf' },
    checkedOn: '2026-11-27',
  },
  TG: {
    privateDeed: { text: 'Décret n° 2014-119/PR du 19 mai 2014 déterminant la forme des statuts et le capital social pour les sociétés à responsabilité limitée (art. 2)', url: 'https://www.cfetogo.tg/uploads/modeles/5ce99b1b9fea1.pdf' },
    privateDsv: { text: 'art. 6 du Décret n° 2014-119/PR du 19 mai 2014 (déclaration des fondateurs accompagnée d’une déclaration de régularité et de conformité)', url: 'https://www.cfetogo.tg/uploads/modeles/5ce99b1b9fea1.pdf' },
    capital: { text: 'Décret n° 2017-142/PR du 20 décembre 2017 modifiant le décret n° 2014-119/PR', url: 'https://www.cfetogo.tg/uploads/modeles/5ce99b7f8de22.pdf' },
    checkedOn: '2026-11-23',
  },
  BJ: {
    privateDeed: { text: 'Article 2 du décret n° 2014-220 du 26 mars 2014 : statuts SARL unipersonnelle ou pluripersonnelle sous seing privé', url: BENIN_CREATION_SOURCES.decree },
    privateDsv: null, // Arts. 7-8 require the real deposit receipt, not a Sankofa DSV.
    capital: { text: 'Article 6 du décret n° 2014-220 du 26 mars 2014 : capital librement déterminé, parts de valeurs nominales égales', url: BENIN_CREATION_SOURCES.decree },
    checkedOn: '2026-11-24',
  },
};

export const CEPICI_FORMAT_COUNTRIES: readonly string[] = Object.keys(SARL_NATIONAL_BASIS);

export const cepiciFormatCountry = (code: string | undefined): boolean => {
  const k = (code ?? '').toUpperCase();
  return k !== 'CI' && autoActsCountry(k) && CEPICI_FORMAT_COUNTRIES.includes(k);
};

export type FormatKey = 'FICHE_PP' | 'FICHE_PM' | 'DSH_OHADA' | Exclude<CepiciFormKey, 'FU_PP' | 'FU_PM' | 'DSH'>;

/** The greffe's deposit reports cite an Ivorian decree and the Abidjan court of appeal: withheld outside Côte d'Ivoire. */
export const FORMAT_WITHHELD: readonly CepiciFormKey[] = ['PV_DEPOT_SSP', 'PV_DEPOT_NOTARIE'];

export const FORMAT_LABEL: Record<FormatKey, string> = {
  ...(CEPICI_FORM_LABEL as Record<Exclude<CepiciFormKey, 'FU_PP' | 'FU_PM' | 'DSH'>, string>),
  FICHE_PP: 'Fiche de renseignements pour l’immatriculation — personne physique',
  FICHE_PM: 'Fiche de renseignements pour l’immatriculation — personne morale',
  DSH_OHADA: 'Déclaration sur l’honneur (article 47 AUDCG)',
};

/** Documents of a route in the CEPICI layout, in filing order: the Ivorian set minus the withheld ones and minus the
 *  private DSV when no verified national text allows it (the notary then draws up the notarial DSV, art. 314). */
export function formatFormsForRoute(route: string | null, code: string): FormatKey[] {
  const basis = SARL_NATIONAL_BASIS[code.toUpperCase()];
  if (!basis) return [];
  return officialFormsForRoute(route)
    .filter(k => !FORMAT_WITHHELD.includes(k))
    .filter(k => k !== 'DSV' || Boolean(basis.privateDsv))
    .map(k => (k === 'FU_PP' ? 'FICHE_PP' : k === 'FU_PM' ? 'FICHE_PM' : k === 'DSH' ? 'DSH_OHADA' : k));
}

const BLANK = '……………………';
/** Placeholder for the national DSV text: set after the Ivorian-residue check, which would flag any numbered text. */
export const NATIONAL_DSV_MARK = '[[TEXTE_NATIONAL_DSV]]';

/** Rewrites specific to the CEPICI Word models, applied before localizeLegalText (CI keeps the text unchanged). */
export function localizeFormParagraph(text: string, code: string): string {
  if (code.toUpperCase() === 'CI') return text;
  return text
    // Ivorian ordinance on SARL capital cited next to the OHADA article: only the OHADA reference is kept.
    .replace(/,\s*Art 6 de l[’']Ordonnance N° 2014-\s*$/, () => (SARL_NATIONAL_BASIS[code.toUpperCase()]?.privateDsv ? `, ${NATIONAL_DSV_MARK})` : ')'))
    .replace(/^\s*161- du 02 avril 2014 relative à la formes des statuts[\s\S]*\)\s*$/, '')
    // The seat city is not known in advance: the printed Ivorian city becomes a blank.
    .replace(/\bABIDJAN\b/g, BLANK).replace(/\bAbidjan\b/g, BLANK);
}
