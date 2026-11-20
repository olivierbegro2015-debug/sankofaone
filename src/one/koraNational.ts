// Lot 2 (20 nov. 2026) — Kora contracts in every OHADA state, as in Côte d'Ivoire. Browser-safe and deterministic.
// The Ivorian models rest on the OHADA Uniform Acts (applicable in every member state) plus a few Ivorian statutes.
// Here each Ivorian statute is replaced by the national statute of the same subject, verified on official or authoritative
// sources (research of November 2026, URLs kept next to each entry). When a statute could not be verified, the text names
// the national legislation of that subject without a number: nothing is invented. Ivorian-only content (lease registration
// estimate from the CEPICI scale, CNPS) is rewritten in neutral national terms. Any residual Ivorian reference withholds the
// model for that country. Countries outside OHADA follow their own contract law in a later lot.
import { NATIONAL_LAW, autoActsCountry } from './nationalLaw';
import type { KoraTemplate } from './kora';
import { countryPack } from './countries';

export const KORA_NATIONAL_VERSION = 'KORA-OHADA-NATIONAL-2026-11';
type Refs = { dataProtection: string | null; eTransactions: string | null; labourCode: string | null; weeklyHours?: { hours: number; article: string }; source: string[] };

/** Verified national statutes (null = not verified: the subject is named without any number). */
export const KORA_NATIONAL_REFS: Record<string, Refs> = {
  SN: {"dataProtection": "Loi n° 2008-12 du 25 janvier 2008 portant sur la Protection des données à caractère personnel", "eTransactions": "Loi n° 2008-08 du 25 janvier 2008 sur les transactions électroniques", "labourCode": "Loi n° 97-17 du 1er décembre 1997 portant Code du Travail", "source": ["https://cdp.sn/legislation/textes-legislatifs", "https://www.vie-publique.sn/documents/7877/loi-n-2008-08-du-25-janvier-2008-sur-les-transactions-electroniques", "https://www.dri.gouv.sn/loi-n%C2%B0-199717-du-01-d%C3%A9cembre-1997"]},
  ML: {"dataProtection": "Loi n° 2013-015 du 21 mai 2013 portant protection des données à caractère personnel", "eTransactions": "Loi n° 2016-012 du 6 mai 2016 relative aux Transactions, Echanges et Services électroniques", "labourCode": "Loi n° 92-020 du 23 septembre 1992 portant Code du travail en République du Mali", "source": ["https://primature.ml/apdp-autorite-de-protection-des-donnees-a-caractere-personnel/", "https://sgg-mali.ml/JO/2016/mali-jo-2016-22.pdf", "https://natlex.ilo.org/dyn/natlex2/natlex2/files/download/32274/MLI-32274.pdf"]},
  BF: {"dataProtection": "Loi n° 001-2021/AN du 30 mars 2021 portant protection des personnes à l’égard du traitement des données à caractère personnel", "eTransactions": "Loi n° 045-2009/AN du 10 novembre 2009 portant réglementation des services et des transactions électroniques au Burkina Faso", "labourCode": "Loi n° 028-2008/AN du 13 mai 2008 portant Code du travail au Burkina Faso", "source": ["https://cil.bf/wp-content/uploads/2026/09/loi-n%C2%B0001.pdf", "https://www.arcep.bf/download/loi-10-11-2009-n045-2009/", "https://faolex.fao.org/docs/pdf/bkf223809.pdf"], "weeklyHours": {"hours": 40, "article": "art. 137"}},
  NE: {"dataProtection": "Loi n° 2022-59 du 16 décembre 2022 relative à la protection des données à caractère personnel", "eTransactions": "Loi n° 2019-03 du 30 avril 2019 portant sur les transactions électroniques au Niger", "labourCode": "Loi n° 2012-45 du 25 septembre 2012 portant Code du travail de la République du Niger", "source": ["https://www.hapdp.ne/uploads/files/Loi-2022-59-consolidee.pdf", "https://mcnti.gouv.ne/ova_doc/loi-2019-03-du-30-avril-2019-portant-sur-les-transactions-electroniques-au-niger/", "https://mfpte.gouv.ne/wp-content/uploads/2025/09/Niger-Code-2012-du-travail.pdf"], "weeklyHours": {"hours": 40, "article": "art. 99"}},
  TG: {"dataProtection": "Loi n° 2019-014 du 29 octobre 2019 relative à la protection des données à caractère personnel", "eTransactions": "Loi n° 2017-007 du 22 juin 2017 relative aux transactions électroniques", "labourCode": "Loi n° 2021-012 du 18 juin 2021 portant code du travail", "source": ["https://ipdcp.tg/ipdcp/cadre-juridique/", "https://www.jo.gouv.tg/sites/default/files/JO/JOS_07_07_2017-62E%20ANNEE%20N%C2%B021%20QUARTO.pdf", "https://www.jo.gouv.tg/sites/default/files/JO/JOS_18_06_2021%20-66E%20ANNEE%20N%C2%B0%2026%20TER.pdf"]},
  BJ: {"dataProtection": "Loi n° 2017-20 du 20 avril 2018 portant code du numérique en République du Bénin", "eTransactions": "Loi n° 2017-20 du 20 avril 2018 portant code du numérique en République du Bénin", "labourCode": "Loi n° 98-004 du 27 janvier 1998 portant Code du Travail en République du Bénin", "source": ["https://apiprod.apdp.bj/storage/f62c427c3ce1321017334e116d297abe/CODE-DU-NUMERIQUE.pdf", "https://apiprod.apdp.bj/storage/f62c427c3ce1321017334e116d297abe/CODE-DU-NUMERIQUE.pdf", "https://sgg.gouv.bj/doc/loi-98-004/download"], "weeklyHours": {"hours": 40, "article": "art. 142"}},
  GW: {"dataProtection": null, "eTransactions": null, "labourCode": "Lei n.º 7/2022, de 19 de julho, Código do Trabalho", "source": ["https://embaixadaguinebissau-gb.com/wp-content/uploads/2023/02/CODIGO-DE-TRABALHO-LEI-No-7-2022.pdf"], "weeklyHours": {"hours": 45, "article": "art. 89.º, n.º 1"}},
  CM: {"dataProtection": "Loi n° 2024/017 du 23 décembre 2024 relative à la protection des données à caractère personnel au Cameroun", "eTransactions": "Loi n° 2010/021 du 21 décembre 2010 régissant le commerce électronique au Cameroun", "labourCode": "Loi n° 92/007 du 14 août 1992 portant Code du travail", "source": ["https://www.prc.cm/fr/actualites/actes/lois/7588", "https://www.mincommerce.gov.cm/sites/default/files/documents/loi-n-2010-021-du-21-decembre-2010-regissant-le-commerce-electronique-au-cameroun.pdf", "https://minfi.gov.cm/loi-n-092-007-regissant-les-rapports-de-travail-entre-les-travailleurs-et-les-employeurs/"]},
  GA: {"dataProtection": "Loi n° 025/2023 du 9 juillet 2023 portant modification de la loi n°001/2011 du 25 septembre 2011 relative à la protection des données à caractère personnel", "eTransactions": "Loi n° 025/2021 du 28 décembre 2021 portant réglementation des transactions électroniques en République Gabonaise", "labourCode": "Loi n° 022/2021 du 19 novembre 2021 portant Code du Travail en République Gabonaise", "source": ["https://www.journal-officiel.ga/20085-025-2023-/", "https://journal-officiel.ga/18190-025-2021-/", "https://journal-officiel.ga/18784-022-2021/"], "weeklyHours": {"hours": 40, "article": "art. 195"}},
  CG: {"dataProtection": "Loi n° 29-2019 du 10 octobre 2019 portant protection des données à caractère personnel", "eTransactions": "Loi n° 37-2019 du 12 décembre 2019 relative aux transactions électroniques", "labourCode": "Loi n° 45-75 du 15 mars 1975 instituant un Code du travail de la République Populaire du Congo", "source": ["https://sgg.cg/JO/2019/congo-jo-2019-45.pdf", "https://www.sgg.cg/textes-officiels/lois/2019/congo-loi-2019-37.pdf", "https://www.cesbc.org/congo/Lois/Loi%2045-75%20du%20mars%201975.pdf"], "weeklyHours": {"hours": 40, "article": "art. 105"}},
  CF: {"dataProtection": "Loi n° 24.001 du 25 janvier 2024 portant protection des données à caractère personnel", "eTransactions": "Loi n° 22.002 du 11 janvier 2022 régissant les transactions électroniques en République Centrafricaine", "labourCode": "Loi n° 09.004 du 29 janvier 2009 portant Code du travail de la République Centrafricaine", "source": ["https://www.arcep.cf/page.php?slug=lois-ordonnances", "https://acdd.gouv.cf/documents/loi-22-002-transactions-electroniques.pdf", "https://www.droit-afrique.com/upload/doc/rca/RCA-Code-2009-du-travail.pdf"]},
  TD: {"dataProtection": "Loi n° 007/PR/2015 du 10 février 2015 portant protection des données à caractère personnel", "eTransactions": "Loi n° 008/PR/2015 portant sur les transactions électroniques", "labourCode": "Loi n° 038/PR/96 du 11 décembre 1996 portant Code du Travail", "source": ["https://ansice.td/publications", "https://www.arcep.td/lois.html", "https://natlex.ilo.org/dyn/natlex2/natlex2/files/download/47297/TCD-47297.pdf"]},
  GQ: {"dataProtection": "Ley Núm. 1/2016, de fecha 22 de julio, de Protección de Datos Personales", "eTransactions": "Ley Núm. 2/2017, de fecha 10 de enero, de Firma y Documentos Electrónicos", "labourCode": "Ley Núm. 10/2012, de fecha 24 de diciembre, sobre la Reforma del Ordenamiento General de Trabajo", "source": ["https://ortelge.com/legislacion/leyes/", "https://ortelge.com/wp-content/uploads/2021/10/LEY-DE-FIRMAS-Y-DOCUMENTOS-ELECTRONICAS.pdf", "https://faolex.fao.org/docs/pdf/eqg199363.pdf"], "weeklyHours": {"hours": 48, "article": "art. 55, apartado 1"}},
  GN: {"dataProtection": "Loi L/2016/037/AN du 26 juillet 2016 relative à la cybersécurité et à la protection des données à caractère personnel", "eTransactions": "Loi L/2016/035/AN du 26 juillet 2016 relative aux transactions électroniques en République de Guinée", "labourCode": "Loi n° L/2014/072/CNT du 10 janvier 2014 portant Code du travail de la République de Guinée", "source": ["https://anssi.gov.gn/nproject/loi-l037-2016-relative-a-la-cybersecurite-et-la-protection-des-donnees-a-caractere-personnel/", "https://anssi.gov.gn/nproject/loi-l035-2016-relative-aux-transactions-electroniques/", "https://coursupreme.org.gn/wp-content/uploads/2024/06/22-Code-du-travail-du-10-janvier-2014.pdf"], "weeklyHours": {"hours": 40, "article": "art. 221.1"}},
  KM: {"dataProtection": null, "eTransactions": null, "labourCode": "Loi n° 12-12/AU du 28 juin 2012 abrogeant, modifiant et complétant certaines dispositions de la loi n°84-108/PR portant Code du Travail", "source": ["https://justice.gouv.km/texte/code-du-travail/"], "weeklyHours": {"hours": 40, "article": "art. 121"}},
  CD: {"dataProtection": "Ordonnance-loi n° 23/010 du 13 mars 2023 portant Code du numérique", "eTransactions": "Ordonnance-loi n° 23/010 du 13 mars 2023 portant Code du numérique", "labourCode": "Loi n° 015/2002 du 16 octobre 2002 portant Code du travail", "source": ["https://journalofficiel.cd/textes-phares/codes-en-vigueur", "https://journalofficiel.cd/textes-phares/codes-en-vigueur", "https://www.leganet.cd/Legislation/DroitSocial/Code%20du%20travail.%20loi.2002.htm"], "weeklyHours": {"hours": 45, "article": "art. 119, modifié par la loi n° 16/010 du 15 juillet 2016"}},};

/** Kora models are offered in Côte d'Ivoire and in every other OHADA state (national references below). */
export const koraCountry = (country: string | undefined): boolean => Boolean(country && (country.toUpperCase() === 'CI' || autoActsCountry(country)));

/** Ivorian-only references that must never appear in a contract for another country. */
const IVORIAN = [/ivoir/i, /C[ôo]te d.Ivoire/i, /\bCEPICI\b/, /\bCNPS\b/, /Abidjan/, /2015-532/, /2013-450/, /2013-546/];
export const residualIvorianContract = (text: string): string[] => IVORIAN.filter(re => re.test(text)).map(re => re.source);

/** Rewrites one Kora text (legal reference or clause) for the given country. Côte d'Ivoire is unchanged. */
export function koraNationalText(text: string, country: string): string {
  const k = country.toUpperCase(); const n = NATIONAL_LAW[k];
  if (!n || k === 'CI') return text;
  const r = KORA_NATIONAL_REFS[k];
  const [m, f] = n.adj;
  const low = (x: string) => x.replace(/^Loi\b/, 'loi');
  const dp = r?.dataProtection ? `la ${low(r.dataProtection)}` : `la législation ${f} relative à la protection des données à caractère personnel`;
  const et = r?.eTransactions ? `la ${low(r.eTransactions)}` : `la législation ${f} relative aux transactions électroniques`;
  const lc = r?.labourCode ? `${r.labourCode}, tel(le) que modifié(e)` : `Code du travail ${m}`;
  let t = text
    .replace(/Code civil applicable en Côte d’Ivoire(?: \(contrats et obligations\)| — contrats et obligations)?/g, `Droit des contrats et des obligations applicable ${n.inCountry}`)
    .replace(/Loi n° 2015-532 du 20 juillet 2015 portant Code du travail ivoirien/g, lc.charAt(0).toUpperCase() + lc.slice(1))
    .replace(/Loi n° 2013-450 \(données personnelles\)/g, r?.dataProtection ?? `Législation ${f} sur les données personnelles`)
    .replace(/la loi n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel/g, dp)
    .replace(/la loi n° 2013-546 du 30 juillet 2013 relative aux transactions électroniques/g, et)
    .replace(/régi par le droit ivoirien/g, `régi par le droit ${m}`)
    .replace(/Enregistrement : 2,5 % des loyers annuels \+ timbres \(500 FCFA × 4 pages × 4 exemplaires — barème CEPICI 2026\)/g, `Enregistrement : droits et timbres fixés par la législation fiscale ${f}`)
    .replace(/^Le bail est enregistré auprès de l’administration fiscale\. Estimation Sankofa .*$/s, `Le bail est enregistré auprès de l’administration fiscale ${n.ofCountry}. Les droits d’enregistrement et de timbre sont ceux du barème fiscal national en vigueur, confirmés lors du dépôt.`)
    .replace(/Durée légale de 40 heures par semaine ; congés payés selon le Code du travail\./g, r?.weeklyHours ? `Durée légale de ${r.weeklyHours.hours} heures par semaine (Code du travail, ${r.weeklyHours.article}) ; congés payés selon le Code du travail.` : 'Durée légale du travail fixée par le Code du travail ; congés payés selon le Code du travail.')
    .replace(/L’Employeur déclare le Salarié à la CNPS dès l’embauche\./g, 'L’Employeur déclare le Salarié à l’organisme national de sécurité sociale dès l’embauche.')
    .replace(/au SMIG/g, 'au salaire minimum légal');
  if (n.currency !== 'FCFA') t = t.replace(/\bFCFA\b/g, n.currency);
  return t;
}

/** Legal references and clauses of a Kora model for a country, or null when the model is not offered there. */
export function koraNational(t: KoraTemplate, country: string, sections: [string, string][]): { legal: string[]; sections: [string, string][] } | null {
  if (!koraCountry(country)) return null;
  const legal = t.legal.map(x => koraNationalText(x, country));
  const out = sections.map(([h, b]) => [koraNationalText(h, country), koraNationalText(b, country)] as [string, string]);
  if (country.toUpperCase() !== 'CI' && residualIvorianContract([...legal, ...out.flat()].join('\n')).length) return null;
  return { legal, sections: out };
}

/** Field label in the country's currency (Guinée, Comores, RD Congo do not use the FCFA). */
export const koraLabel = (label: string, country: string): string => { const k = country.toUpperCase(); const c = NATIONAL_LAW[k]?.currency ?? (k === 'CI' ? 'FCFA' : countryPack(k)?.currency); return c && c !== 'FCFA' ? label.replace(/\bFCFA\b/g, c) : label; };
