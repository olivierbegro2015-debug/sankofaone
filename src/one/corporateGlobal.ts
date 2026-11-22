// Lot 2 hors OHADA (20 nov. 2026) — company changes outside OHADA, under each country's own company law. Browser-safe.
// A change is opened only where its deciding organ (and majority for members' decisions) was read in the national
// companies law (research of November 2026, official or authoritative texts, URL and sections kept with each rule).
// Unread points stay null and are confirmed by the team; other changes stay with an expert. Nothing here is copied from OHADA or from another country, and every
// model still waits for the Legalis Africa jurist's validation (actTemplates) before serving a real client.
import { GLOBAL_LAW } from './globalLaw';
import { autoActsCountry } from './nationalLaw';
import type { ActDoc, ActCompany } from './corporateActs';
import type { NameAnswers, SeatAnswers, ManagerAnswers } from './corporateChange';
import { findCountry } from './countrySearch';

export const GLOBAL_ACTS_BASIS = 'SANKOFA-ACTES-MODIF-NATIONAL-2026-11 v1';
type Lang = 'en' | 'fr' | 'pt';
export type GlobalNameRule = {
  lang: Lang;
  /** Who decides and how (document language). */
  organ: string; majority: string;
  /** Registry approval of the new name, when the law requires it. */
  approval: string | null;
  /** Filing step and deadline read in the law, or null when not verified. */
  filing: string | null;
  sections: string; url: string;
  /** Text version read (French, for the jurist's checklist). */
  version: string;
};

export const GLOBAL_NAME_RULES: Record<string, GlobalNameRule> = {
  NG: { lang: 'en', organ: 'the members, by special resolution', majority: 'at least three-fourths (75%) of the votes cast by members entitled to vote, in person or by proxy, at a general meeting', approval: 'the written approval of the Corporate Affairs Commission', filing: 'a copy of the special resolution is forwarded to the Corporate Affairs Commission within 15 days of its passing', sections: 'ss. 30(3), 30(5), 258(2), 262(1) and 262(4)', url: 'https://nipc.gov.ng/assets/resources/companies-and-allied-matters-act-2020/cama-2020-gazetted.pdf', version: 'CAMA 2020, texte publié au Journal officiel' },
  KE: { lang: 'en', organ: 'the members, by special resolution', majority: 'at least seventy-five per cent (75%) of the votes, as provided by section 257', approval: null, filing: 'notice of the change and a copy of the special resolution are lodged with the Registrar within 14 days; the change takes effect when the Registrar issues the new certificate', sections: 'ss. 62(a), 63, 64, 65, 66(1) and 257', url: 'https://brs.go.ke/wp-content/uploads/2023/03/CompaniesAct17of2015.pdf', version: 'Companies Act 2015, édition révisée 2021 (BRS)' },
  TZ: { lang: 'en', organ: 'the members, by special resolution', majority: 'not less than three-fourths of the members entitled to vote, voting in person or, where allowed, by proxy, at a general meeting', approval: 'the approval of the Registrar signified in writing', filing: 'the Registrar is notified within 14 days and the special resolution is delivered for registration within 30 days of its passing', sections: 'ss. 33(1), 33(3), 146, 148(1) and 148(4)(a)', url: 'https://www.brela.go.tz/uploads/documents/sw-1758107576-THE%20COMPANIES%20ACT,%20REVISED%20EDITION,%202023.pdf', version: 'Companies Act Cap. 212, édition révisée 2023 (BRELA), Tanzanie continentale' },
  UG: { lang: 'en', organ: 'the members, by special resolution', majority: 'not less than three-fourths of the members entitled to vote, voting in person or, where allowed, by proxy, at a general meeting', approval: 'the approval of the Registrar signified in writing', filing: 'the Registrar is notified within 14 days of the change of name', sections: 'ss. 38(1), 38(4), 144(1) and 144(4)', url: 'https://media.ulii.org/media/legislation/111771/source_file/aa17d4599d94bf66/2012-1.pdf', version: 'Companies Act Cap. 106 (ULII)' },
  SS: { lang: 'en', organ: 'the members, by special resolution', majority: 'not less than three-fourths of the members entitled to vote, voting in person or, where allowed, by proxy, at a general meeting', approval: 'the approval of the Registrar signified in writing', filing: 'the Registrar is notified within 14 days and the special resolution is delivered for registration within 30 days of its passing', sections: 'ss. 41(1), 41(4), 195 and 197(1), 197(4)(a)', url: 'https://mofaic.gov.ss/wp-content/uploads/2023/03/Companies-Act-2012.pdf', version: 'Companies Act 2012 (texte publié par le gouvernement)' },
  NA: { lang: 'en', organ: 'the members, by special resolution', majority: 'at least three-fourths, under the voting, quorum and notice rules of section 207', approval: null, filing: 'a copy of the special resolution, with the notice of meeting or consent, is lodged with the Registrar within one month after its passing', sections: 'ss. 50(1)-(3), 207 and 208(1)-(2)', url: 'https://namiblii.org/en/akn/na/act/2004/28/eng@2023-07-21', version: 'Companies Act 28 of 2004, consolidation NamibLII du 21 juillet 2023' },
  SZ: { lang: 'en', organ: 'the company, by special resolution', majority: 'at least three-fourths, under the voting, quorum and notice rules of section 176', approval: null, filing: 'a copy of the minutes recording the special resolution is lodged with the Registrar within 30 days after its passing', sections: 'ss. 38(1)-(3), 176 and 177(1)-(2)', url: 'https://www.eswatinitradeportal.com/kcfinder/upload/files/Legal_1586425761.pdf', version: 'Companies Act 2009 (portail commercial du gouvernement)' },
  MU: { lang: 'en', organ: 'the shareholders, by special resolution, subject to the constitution', majority: 'seventy-five per cent (75%), or any higher majority required by the constitution, of the votes of the shareholders entitled to vote and voting on the question', approval: null, filing: 'an application in the approved form, with a copy of the special resolution, is made to the Registrar; the change takes effect on the date of the new certificate', sections: 'ss. 2 and 36(1)-(3)', url: 'https://companies.govmu.org/cbrd/wp-content/uploads/2026/05/Updated-Companies-Act-2001-150526.pdf', version: 'Companies Act 2001, version à jour du 15 mai 2026 (Registrar)' },
  LS: { lang: 'en', organ: 'the company, by special resolution', majority: 'at least seventy-five per cent (75%) of the members entitled to vote in person or by proxy and voting on the question', approval: 'the approval of the name by the Registrar under sections 14 and 15', filing: 'the Registrar enters the approved new name and issues a certificate of change of name; the change takes effect on the date of that certificate', sections: 'ss. 2, 14, 15 and 16(1)-(3)', url: 'https://lesotho.eregulations.org/media/Companies%20Act%20(Final).pdf', version: 'Companies Act 2011 (Journal officiel, portail eRegulations)' },
  SC: { lang: 'en', organ: 'the company, by special resolution altering its memorandum', majority: 'at least three-quarters of the votes cast for and against the resolution', approval: 'the prior approval of the proposed name by the Registrar', filing: null, sections: 'ss. 18(1), 18(5) and 122(2)', url: 'https://wipolex-res.wipo.int/edocs/lexdocs/laws/en/sc/sc017en.html', version: 'Companies Ordinance 1972, Cap. 40, consolidation au 30 juin 2014 (WIPO Lex)' },
  SL: { lang: 'en', organ: 'the members, by special resolution', majority: 'not less than two-thirds of the votes cast by members entitled to vote, in person or by proxy, at a general meeting of which 21 days’ notice specifying the special resolution has been given', approval: 'the approval of the Corporate Affairs Commission', filing: null, sections: 'ss. 30(1), 30(5) and 200(2)', url: 'https://wipolex-res.wipo.int/edocs/lexdocs/laws/en/sl/sl001en.pdf', version: 'Companies Act 2009, texte publié (WIPO Lex)' },
  MG: { lang: 'fr', organ: 'les associés', majority: 'au moins les trois quarts du capital social, toute clause contraire étant réputée non écrite', approval: null, filing: 'publicité par dépôt au registre du commerce et des sociétés du lieu du siège et publication dans un journal habilité', sections: 'art. 275, 279 et 380', url: 'https://pic.commerce.mg/sites/default/files/inline-files/loi_2003-036%20du%2030%20janvier%202004%20sur%20les%20soci%C3%A9t%C3%A9s%20commerciales.pdf', version: 'Loi n° 2003-036 et loi modificative n° 2014-010' },
  CV: { lang: 'pt', organ: 'os sócios, por deliberação de alteração do contrato de sociedade', majority: 'três quartos dos votos correspondentes ao capital social, salvo maioria superior exigida pelo contrato', approval: null, filing: null, sections: 'art. 206.º, n.º 1, al. h), e art. 224.º', url: 'https://boe.incv.cv/Bulletins/Download/2861', version: 'Código das Sociedades Comerciais de 2019 (Boletim Oficial)' },
};


/** Registration number label in French (client screens), per legal system. */
export const registrationLabel = (country: string) => autoActsCountry(country) || country.toUpperCase() === 'CI' ? 'Numéro RCCM' : 'Numéro d’immatriculation de la société';
export const registryName = (country: string) => GLOBAL_LAW[country.toUpperCase()]?.registry ?? 'registre du commerce et des sociétés';

const EN = { reg: 'Registration No.', headingDecision: 'Special resolution — change of company name', headingFiling: 'Filing checklist — change of company name', headingNotice: (n: string) => `Notice to third parties — new name of ${n}`,
    meeting: 'Meeting', meetingText: (city: string) => `General meeting of the company held at ${city || '__________'} on ____________. Members present or represented: ______________________ (holding ______ votes out of ______). Notice of the meeting: ____________.`,
    resolution: 'Resolution', resolutionText: (cur: string, next: string, d: string, r: GlobalNameRule) => `IT IS RESOLVED, as a special resolution, that the name of the company be changed from "${cur}" to "${next}" with effect from ${d}${r.approval ? `, subject to ${r.approval}` : ''}.`,
    vote: 'Vote', voteText: (r: GlobalNameRule) => `Votes for: ______ ; against: ______ ; abstentions: ______. The resolution requires ${r.majority} (${r.organ}).`,
    filing: 'Filing and authority', filingText: (r: GlobalNameRule, reg: string) => `A director or the company secretary is authorised to make the filings with the ${reg}${r.filing ? `: ${r.filing}` : '. The filing deadline is confirmed by the Sankofa team before filing'}. The new name is used only once the ${reg} has registered it.`,
    lawH: 'Legal basis', law: (law: string, r: GlobalNameRule) => `${law}, ${r.sections}. Source: ${r.url}`,
    docs: 'Documents to file', docsText: (r: GlobalNameRule) => [`Signed special resolution (or minutes recording it)`, ...(r.approval ? [`Proof of ${r.approval}`] : ['Name availability search with the registry']), 'Current certificate of incorporation', 'Updated constitution / memorandum and articles, where the name appears in it', 'Registry form and official fees: confirmed by the Sankofa team with the registry (receipt kept)'].join(' ; ') + '.',
    status: 'Status', statusText: 'Draft prepared by Sankofa One. Not filed, not approved and not registered: only the registry issues the certificate of change of name.',
    notice: 'Subject', noticeText: (cur: string, next: string, d: string) => `We inform you that from ${d}, the company "${cur}" is called "${next}". Its registration number does not change. To be sent only once the registry has registered the new name.`,
    signers: ['The chairperson of the meeting', 'A director or the company secretary'], filingSigner: 'Sankofa One team', noticeSigner: 'A director' };
const W: Record<Lang, typeof EN> = {
  en: EN,
  fr: { reg: 'Immatriculation n°', headingDecision: 'Procès-verbal des décisions des associés — changement de dénomination', headingFiling: 'Liste de dépôt — changement de dénomination', headingNotice: (n: string) => `Lettre d’information — nouvelle dénomination de ${n}`,
    meeting: 'Réunion', meetingText: (city: string) => `Assemblée des associés tenue à ${city || '__________'} le ____________. Associés présents ou représentés : ______________________ (détenant ______ parts sur ______). Convocation : ____________.`,
    resolution: 'Résolution', resolutionText: (cur: string, next: string, d: string) => `Les associés décident que la société, actuellement dénommée « ${cur} », prend la dénomination « ${next} » à compter du ${d}. L’article des statuts relatif à la dénomination est modifié en conséquence.`,
    vote: 'Vote', voteText: (r: GlobalNameRule) => `Pour : ______ parts ; contre : ______ ; abstentions : ______. Décision prise par ${r.organ}, à ${r.majority}.`,
    filing: 'Formalités et pouvoirs', filingText: (r: GlobalNameRule, reg: string) => `Tous pouvoirs sont donnés au gérant pour accomplir les formalités auprès du ${reg}${r.filing ? ` : ${r.filing}` : ''}. Le délai et les frais officiels sont confirmés par l’équipe Sankofa avant le dépôt.`,
    lawH: 'Fondement', law: (law: string, r: GlobalNameRule) => `${law}, ${r.sections}. Source : ${r.url}`,
    docs: 'Pièces à déposer', docsText: () => ['Procès-verbal signé des associés', 'Statuts mis à jour', 'Recherche de disponibilité du nom', 'Extrait actuel du registre', 'Formulaire du greffe et frais officiels : confirmés par l’équipe Sankofa (reçu conservé)'].join(' ; ') + '.',
    status: 'Statut', statusText: 'Projet préparé par Sankofa One. Ni déposé, ni inscrit : seul le registre inscrit la nouvelle dénomination.',
    notice: 'Objet', noticeText: (cur: string, next: string, d: string) => `Nous vous informons qu’à compter du ${d}, la société « ${cur} » s’appelle « ${next} ». Son numéro d’immatriculation ne change pas. À envoyer une fois la modification inscrite au registre.`,
    signers: ['Les associés', 'Le gérant'], filingSigner: 'Équipe Sankofa One', noticeSigner: 'Le gérant' },
  pt: { reg: 'Matrícula n.º', headingDecision: 'Ata da deliberação dos sócios — alteração da firma', headingFiling: 'Lista para o registo — alteração da firma', headingNotice: (n: string) => `Carta de informação — nova firma de ${n}`,
    meeting: 'Assembleia', meetingText: (city: string) => `Assembleia geral realizada em ${city || '__________'} em ____________. Sócios presentes ou representados: ______________________ (titulares de ______ votos em ______). Convocatória: ____________.`,
    resolution: 'Deliberação', resolutionText: (cur: string, next: string, d: string) => `Os sócios deliberam que a sociedade, atualmente com a firma « ${cur} », passa a adotar a firma « ${next} » a partir de ${d}, alterando-se em conformidade o artigo do contrato de sociedade relativo à firma.`,
    vote: 'Votação', voteText: (r: GlobalNameRule) => `A favor: ______ ; contra: ______ ; abstenções: ______. Deliberação tomada por ${r.organ}, com ${r.majority}.`,
    filing: 'Registo e poderes', filingText: (_r: GlobalNameRule, reg: string) => `A gerência fica autorizada a promover o registo junto da ${reg}. O prazo e os emolumentos oficiais são confirmados pela equipa Sankofa antes do registo.`,
    lawH: 'Fundamento', law: (law: string, r: GlobalNameRule) => `${law}, ${r.sections}. Fonte: ${r.url}`,
    docs: 'Documentos a apresentar', docsText: () => ['Ata assinada da deliberação', 'Contrato de sociedade atualizado', 'Certificado de admissibilidade da firma, se exigido', 'Certidão de registo atual', 'Formulário e emolumentos oficiais: confirmados pela equipa Sankofa (recibo conservado)'].join(' ; ') + '.',
    status: 'Estado', statusText: 'Projeto preparado pela Sankofa One. Não registado: só a conservatória regista a nova firma.',
    notice: 'Assunto', noticeText: (cur: string, next: string, d: string) => `Informamos que a partir de ${d} a sociedade « ${cur} » passa a chamar-se « ${next} ». O número de matrícula não muda. A enviar após o registo da nova firma.`,
    signers: ['Os sócios', 'A gerência'], filingSigner: 'Equipa Sankofa One', noticeSigner: 'A gerência' },
};

const LOCALE: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR', pt: 'pt-PT' };
const day = (d: string, lang: Lang) => new Date(`${d}T12:00:00Z`).toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Draft acts of a change of name outside OHADA, in the country's document language; empty when not opened there. */
export function globalNameActs(n: NameAnswers, company: ActCompany): ActDoc[] {
  const k = company.country.toUpperCase(); const r = GLOBAL_NAME_RULES[k]; const g = GLOBAL_LAW[k];
  if (!r || !g || !isGlobalChangeCountry(k)) return [];
  const w = W[r.lang]; const d = day(n.effectiveDate, r.lang);
  const next = n.acronym ? `${n.newName} (${n.acronym})` : n.newName;
  const title = `${company.name} · ${w.reg} ${n.rccm}`;
  const refs = `${g.law}, ${r.sections}.`;
  const ident: [string, string] = [r.lang === 'en' ? 'The company' : r.lang === 'pt' ? 'A sociedade' : 'La société', `${n.currentName}, ${g.form}, ${company.city || '__________'}, ${w.reg} ${n.rccm}.`];
  return [
    { key: 'decision', heading: w.headingDecision, title, refs, signers: [...w.signers], sections: [ident,
      [w.meeting, w.meetingText(company.city)], [w.resolution, w.resolutionText(n.currentName, next, d, r)], [w.vote, w.voteText(r)], [w.filing, w.filingText(r, g.registry)], [w.lawH, w.law(g.law, r)]] },
    { key: 'filing', heading: w.headingFiling, title, refs, signers: [w.filingSigner], sections: [ident,
      [w.docs, w.docsText(r)], [w.filing, w.filingText(r, g.registry)], [w.lawH, w.law(g.law, r)], [w.status, w.statusText]] },
    { key: 'notice', heading: w.headingNotice(n.currentName), title, refs, signers: [w.noticeSigner], sections: [ident, [w.notice, w.noticeText(n.currentName, next, d)]] },
  ];
}

/** Jurist checklist (French) for a change-of-name model outside OHADA. */
export function globalNameChecklist(country: string) {
  const k = country.toUpperCase(); const r = GLOBAL_NAME_RULES[k]; const g = GLOBAL_LAW[k];
  if (!r || !g) return { points: [], opinions: [] };
  return {
    points: [
      { id: 'gn-organe', text: `Organe et majorité cités : ${r.organ} — ${r.majority}.`, refs: `${g.law}, ${r.sections}` },
      { id: 'gn-registre', text: r.approval ? `Approbation préalable du nom exigée : ${r.approval}.` : 'Aucune approbation préalable du nom n’est citée par le modèle.', refs: r.sections },
      { id: 'gn-depot', text: r.filing ? `Formalité citée : ${r.filing}.` : 'Aucun délai de dépôt n’est cité (non vérifié dans le texte lu).', refs: r.sections },
      { id: 'gn-version', text: `Le texte lu est : ${r.version}. Il est toujours en vigueur dans cette rédaction.`, refs: r.url },
      { id: 'gn-officiel', text: 'Aucune phrase ne laisse croire à un dépôt, une approbation ou un certificat déjà obtenu.', refs: '—' },
      { id: 'gn-pays', text: 'Aucune règle OHADA ni d’un autre pays n’est citée.', refs: '—' },
    ],
    opinions: [
      { id: 'go-forme', question: 'Une société à associé unique peut-elle prendre cette décision par écrit, et sous quelle forme ?', why: 'Le modèle prévoit une assemblée des associés avec des blancs.' },
      { id: 'go-frais', question: `Formulaire, frais officiels et délai réel au ${g.registry} ?`, why: 'Le modèle renvoie ces éléments à l’équipe Sankofa, sans montant.' },
    ],
  };
}

// ---------- Registered office and director changes (lot 2 completion, research of 21 nov. 2026) ----------
// Opened only where the deciding organ was read in the national companies law (official gazette or government-hosted
// text). Fields left null were not read: the drafts say the Sankofa team confirms them, never a guessed rule. Countries
// whose text was not readable, or where only the filing duty was read (NG, KE, NA, SZ, ZA for the office; LS, SZ, NA,
// NG, CV for directors), stay with an expert. Name change read in BW is held: BW is an information-only country.
type SeatLang = 'en' | 'pt';
export type GlobalSeatRule = {
  lang: SeatLang;
  /** Who decides (document language) and any limit read in the same section. */
  organ: string; condition: string | null;
  filing: string | null; effect: string | null; publication: string | null;
  sections: string; url: string; version: string;
};
export const GLOBAL_SEAT_RULES: Record<string, GlobalSeatRule> = {
  MU: { lang: 'en', organ: 'the board of directors', condition: 'subject to the constitution of the company and to section 188(3)', filing: 'a notice of the change, in the form approved by the Registrar, is filed for registration', effect: 'the change takes effect on the date stated in the notice, which is not earlier than 7 days after the notice is registered', publication: null, sections: 'sections 187 and 188(1)–(3)', url: 'https://attorneygeneral.govmu.org/Documents/Laws%20of%20Mauritius/A-Z%20Acts/C/Co/CompaniesActNo.15of2001.pdf', version: 'Companies Act 2001, texte des Revised Laws publié par l’Attorney General (date de consolidation à confirmer)' },
  LS: { lang: 'en', organ: 'the board of directors', condition: null, filing: 'a notice of change of registered office (Schedule, Form 10) is lodged with the Registrar', effect: null, publication: 'the change is also published in a newspaper and in electronic media, as required by section 82(4)', sections: 'section 82(1)–(5) and Schedule, Form 10', url: 'https://lesotho.eregulations.org/media/Companies%20Act%20(Final).pdf', version: 'Companies Act 18 of 2011, Gazette du 2 septembre 2011 (modifications ultérieures à confirmer)' },
  RW: { lang: 'en', organ: 'the Board of Directors', condition: 'subject to any restriction in the incorporation documents of the company', filing: null, effect: 'the change takes effect on the date stated in the notice, which is not earlier than five working days after the notice is registered by the Registrar General', publication: null, sections: 'Article 30 (text of the Official Gazette Nº 04 ter of 08/02/2021)', url: 'https://businessprocedures.rdb.rw/media/Official_Gazette_N___04_ter_of_08-02-2021_Companies_Law_2021.pdf', version: 'Loi n° 007/2021 du 05/02/2021, Journal officiel n° 04 ter du 08/02/2021, colonne anglaise (effet de la loi modificative de 2023 à confirmer)' },
  CV: { lang: 'pt', organ: 'a gerência (órgão de administração)', condition: 'salvo disposição em contrário no contrato de sociedade', filing: null, effect: null, publication: null, sections: 'artigo 15.º, n.os 1 e 2', url: 'https://boe.incv.cv/Bulletins/Download/2861', version: 'Código das Sociedades Comerciais de 2019 (Boletim Oficial, I Série, n.º 80, 23 de julho de 2019)' },
};

export type GlobalDirectorRule = {
  lang: 'en';
  appoint: string; removal: string | null; eligibility: string | null; filing: string | null;
  sections: string; url: string; version: string;
};
export const GLOBAL_DIRECTOR_RULES: Record<string, GlobalDirectorRule> = {
  MU: { lang: 'en', appoint: 'the shareholders, by ordinary resolution, unless the constitution of the company otherwise provides', removal: 'for a private company, subject to its constitution, by special resolution passed at a meeting called for purposes that include the removal of the director, the notice of the meeting stating that purpose', eligibility: 'a director is a natural person aged at least 18 years who is not disqualified; the person gives a written consent to act and a certificate that he or she is not disqualified; at least one director of the company is ordinarily resident in Mauritius', filing: null, sections: 'sections 132 to 138', url: 'https://attorneygeneral.govmu.org/Documents/Laws%20of%20Mauritius/A-Z%20Acts/C/Co/CompaniesActNo.15of2001.pdf', version: 'Companies Act 2001, texte des Revised Laws publié par l’Attorney General (date de consolidation à confirmer)' },
};

type OpenGlobal = 'SIEGE' | 'GERANT' | 'NOM';
/** Changes opened outside OHADA for a country (only where the national rule was read), in screen order. */
export const globalChangeTypes = (country: string): readonly OpenGlobal[] => {
  const k = country.toUpperCase();
  if (autoActsCountry(k) || k === 'CI' || !GLOBAL_LAW[k]) return [];
  const tables: [OpenGlobal, Record<string, unknown>][] = [['SIEGE', GLOBAL_SEAT_RULES], ['GERANT', GLOBAL_DIRECTOR_RULES], ['NOM', GLOBAL_NAME_RULES]];
  return tables.filter(([, t]) => Boolean(t[k])).map(([type]) => type);
};
export const isGlobalChangeCountry = (country: string) => globalChangeTypes(country).length > 0;
/** Countries with at least one national change rule (for the jurist's template list). */
export const globalRuleCountries = (): string[] => [...new Set([...Object.keys(GLOBAL_SEAT_RULES), ...Object.keys(GLOBAL_DIRECTOR_RULES), ...Object.keys(GLOBAL_NAME_RULES)])].filter(isGlobalChangeCountry);
/** Document language of a national change draft, or null when the change is not opened there. */
export function globalActsLang(country: string, type: string): Lang | null {
  const k = country.toUpperCase();
  if (!(globalChangeTypes(k) as readonly string[]).includes(type)) return null;
  return (type === 'SIEGE' ? GLOBAL_SEAT_RULES[k]?.lang : type === 'GERANT' ? GLOBAL_DIRECTOR_RULES[k]?.lang : GLOBAL_NAME_RULES[k]?.lang) ?? null;
}

const PREMISES: Record<SeatLang, Record<SeatAnswers['premises'], string>> = {
  en: { LEASE: 'The company occupies the new premises under a lease (copy attached).', DOMICILIATION: 'The company is domiciled at the new address under a domiciliation agreement (copy attached).', OWNED: 'The new premises belong to the company or to its owner (title attached).' },
  pt: { LEASE: 'A sociedade ocupa o novo local por contrato de arrendamento (cópia junta).', DOMICILIATION: 'A sociedade fica domiciliada no novo endereço por contrato de domiciliação (cópia junta).', OWNED: 'O novo local pertence à sociedade ou ao seu titular (título junto).' },
};
type SeatWords = {
  reg: string; company: string; decision: string; filingH: string; noticeH: (n: string) => string;
  meeting: string; meetingText: (city: string) => string; resolution: string; resolutionText: (from: string, to: string, d: string, r: GlobalSeatRule) => string;
  power: string; powerText: (r: GlobalSeatRule) => string; premises: string; filing: string; filingText: (r: GlobalSeatRule, reg: string) => string;
  lawH: string; source: string; docs: string; docsText: (r: GlobalSeatRule) => string; status: string; statusText: string;
  notice: string; noticeText: (n: string, to: string, d: string) => string; signers: string[]; filingSigner: string; noticeSigner: string;
};
const SEAT_W: Record<SeatLang, SeatWords> = {
  en: { reg: 'Registration No.', company: 'The company', decision: 'Resolution of the board of directors — change of registered office', filingH: 'Filing checklist — change of registered office', noticeH: n => `Notice to third parties — new registered office of ${n}`,
    meeting: 'Meeting', meetingText: city => `Meeting of the board of directors held at ${city || '__________'} on ____________. Directors present: ______________________.`,
    resolution: 'Resolution', resolutionText: (from, to, d, r) => `IT IS RESOLVED that the registered office of the company be changed from "${from}" to "${to}" with effect from ${d}${r.effect ? `; under the Act, ${r.effect}` : ''}.`,
    power: 'Power to decide', powerText: r => `This decision is taken by ${r.organ}${r.condition ? `, ${r.condition}` : ''}. Before signing, the directors check that the constitution of the company does not reserve this decision to the members.`,
    premises: 'New premises', filing: 'Filing and authority', filingText: (r, reg) => `A director or the company secretary is authorised to make the filing with the ${reg}${r.filing ? `: ${r.filing}` : '. The form, the deadline and the official fee are confirmed by the Sankofa team before filing'}${r.publication ? `; ${r.publication}` : ''}.`,
    lawH: 'Legal basis', source: 'Source', docs: 'Documents to file', docsText: r => ['Signed resolution of the board of directors', r.filing ? `Notice of change of registered office (${r.sections})` : 'Registry form for the change of registered office (confirmed by the Sankofa team)', 'Proof of the new premises (lease, domiciliation agreement or title)', 'Current certificate of incorporation', ...(r.publication ? ['Proof of the newspaper and electronic-media publication'] : [])].join(' ; '),
    status: 'Status', statusText: 'Draft prepared by Sankofa One. Not filed and not registered: only the registry records the new registered office.',
    notice: 'Subject', noticeText: (n, to, d) => `We inform you that from ${d}, the registered office of "${n}" is at ${to}. Its registration number does not change.`,
    signers: ['The chairperson of the board', 'A director'], filingSigner: 'Sankofa One team', noticeSigner: 'A director' },
  pt: { reg: 'Matrícula n.º', company: 'A sociedade', decision: 'Deliberação da gerência — deslocação da sede', filingH: 'Lista para o registo — deslocação da sede', noticeH: n => `Aviso a terceiros — nova sede de ${n}`,
    meeting: 'Reunião', meetingText: city => `Reunião da gerência realizada em ${city || '__________'} em ____________. Gerentes presentes: ______________________.`,
    resolution: 'Deliberação', resolutionText: (from, to, d) => `A gerência delibera deslocar a sede da sociedade de « ${from} » para « ${to} », com efeitos a partir de ${d}.`,
    power: 'Competência', powerText: r => `Deliberação tomada por ${r.organ}${r.condition ? `, ${r.condition}` : ''}. Antes de assinar, a gerência confirma que o contrato de sociedade não dispõe em contrário.`,
    premises: 'Novo local', filing: 'Registo e poderes', filingText: (_r, reg) => `A gerência fica autorizada a promover o registo junto da ${reg}. O formulário, o prazo e os emolumentos oficiais são confirmados pela equipa Sankofa antes do pedido.`,
    lawH: 'Fundamento', source: 'Fonte', docs: 'Documentos a apresentar', docsText: () => ['Ata assinada da deliberação da gerência', 'Contrato de sociedade atualizado, se a sede nele constar', 'Comprovativo do novo local (arrendamento, domiciliação ou título)', 'Certidão de registo comercial atual'].join(' ; '),
    status: 'Estado', statusText: 'Projeto preparado pela Sankofa One. Não registado: só a conservatória regista a nova sede.',
    notice: 'Assunto', noticeText: (n, to, d) => `Informamos que a partir de ${d} a sede da sociedade « ${n} » passa a ser em ${to}. O número de matrícula não muda.`,
    signers: ['Os gerentes'], filingSigner: 'Equipa Sankofa One', noticeSigner: 'A gerência' },
};

/** Draft acts of a change of registered office outside OHADA, in the country's document language; empty when not opened. */
export function globalSeatActs(s: SeatAnswers, company: ActCompany): ActDoc[] {
  const k = company.country.toUpperCase(); const r = GLOBAL_SEAT_RULES[k]; const g = GLOBAL_LAW[k];
  if (!r || !g || !globalChangeTypes(k).includes('SIEGE')) return [];
  const w = SEAT_W[r.lang]; const d = day(s.effectiveDate, r.lang); const to = `${s.newAddress}, ${s.newCity}`;
  const title = `${company.name} · ${w.reg} ${s.rccm}`; const refs = `${g.law}, ${r.sections}.`;
  const ident: [string, string] = [w.company, `${company.name}, ${g.form}, ${w.reg} ${s.rccm}.`];
  const law: [string, string] = [w.lawH, `${g.law}, ${r.sections}. ${w.source}: ${r.url}`];
  return [
    { key: 'decision', heading: w.decision, title, refs, signers: [...w.signers], sections: [ident, [w.meeting, w.meetingText(company.city)], [w.resolution, w.resolutionText(s.currentAddress, to, d, r)], [w.power, w.powerText(r)], [w.premises, PREMISES[r.lang][s.premises]], [w.filing, w.filingText(r, g.registry)], law] },
    { key: 'filing', heading: w.filingH, title, refs, signers: [w.filingSigner], sections: [ident, [w.docs, w.docsText(r)], [w.filing, w.filingText(r, g.registry)], law, [w.status, w.statusText]] },
    { key: 'notice', heading: w.noticeH(company.name), title, refs, signers: [w.noticeSigner], sections: [ident, [w.notice, w.noticeText(company.name, to, d)]] },
  ];
}

const ID_EN: Record<ManagerAnswers['manager']['idType'], string> = { CNI: 'national identity card', PASSPORT: 'passport' };
const DEPART_EN: Record<NonNullable<ManagerAnswers['departure']>, (n: string, d: string) => string> = {
  RESIGNATION: (n, d) => `The shareholders note the resignation of ${n} as director, effective ${d} (letter of resignation attached).`,
  END_OF_TERM: (n, d) => `The shareholders note that the term of office of ${n} as director ends on ${d}.`,
  REVOCATION: (n, d) => `IT IS RESOLVED, as a special resolution, that ${n} be removed from office as director with effect from ${d}. The notice of this meeting stated that the removal of the director is one of its purposes.`,
};
/** Draft acts of a director change outside OHADA (English-language laws read so far); empty when not opened. */
export function globalDirectorActs(m: ManagerAnswers, company: ActCompany): ActDoc[] {
  const k = company.country.toUpperCase(); const r = GLOBAL_DIRECTOR_RULES[k]; const g = GLOBAL_LAW[k];
  if (!r || !g || !globalChangeTypes(k).includes('GERANT')) return [];
  if (m.departure === 'REVOCATION' && !r.removal) return [];
  const d = day(m.effectiveDate, 'en'); const p = m.manager;
  const name = `${p.firstName} ${p.lastName.toUpperCase()}`;
  const nat = findCountry(p.nationality)?.names.en ?? p.nationality;
  const title = `${company.name} · Registration No. ${m.rccm}`; const refs = `${g.law}, ${r.sections}.`;
  const ident: [string, string] = ['The company', `${company.name}, ${g.form}, Registration No. ${m.rccm}.`];
  const law: [string, string] = ['Legal basis', `${g.law}, ${r.sections}. Source: ${r.url}`];
  const filing: [string, string] = ['Filing and authority', `A director or the company secretary is authorised to notify the change of directors to the ${g.registry}${r.filing ? `: ${r.filing}` : '. The form, the deadline and the official fee are confirmed by the Sankofa team before filing'}.`];
  const departure: [string, string][] = m.mode === 'REPLACE' && m.outgoingName && m.departure ? [['Outgoing director', DEPART_EN[m.departure](m.outgoingName, d)]] : [];
  const eligibility: [string, string][] = r.eligibility ? [['Eligibility', `Under the Act, ${r.eligibility}.`]] : [];
  return [
    { key: 'decision', heading: m.departure === 'REVOCATION' ? 'Resolutions of the shareholders — removal and appointment of a director' : 'Ordinary resolution of the shareholders — appointment of a director', title, refs, signers: ['The chairperson of the meeting', 'A director or the company secretary'], sections: [ident,
      ['Meeting', `Meeting of the shareholders held at ${company.city || '__________'} on ____________. Shareholders present or represented: ______________________ (holding ______ votes out of ______). Notice of the meeting: ____________.`],
      ...departure,
      ['Appointment', `IT IS RESOLVED, as an ordinary resolution, that ${name}, born on ${day(p.birthDate, 'en')} at ${p.birthPlace}, a ${nat} national, residing at ${p.address}, holder of ${ID_EN[p.idType]} No. ${p.idNumber}, ${p.isAssociate ? 'a shareholder of the company, ' : ''}be appointed ${m.mode === 'ADD' ? 'an additional director' : 'director'} of the company with effect from ${d}.`],
      ['Vote', `Votes for: ______ ; against: ______ ; abstentions: ______. Appointment: ${r.appoint}.${m.departure === 'REVOCATION' && r.removal ? ` Removal: ${r.removal}.` : ''}`],
      ...eligibility, filing, law] },
    { key: 'consent', heading: 'Consent to act as director and certificate of non-disqualification', title, refs, signers: [name], sections: [ident,
      ['Consent', `I, ${name}, consent to act as director of ${company.name} with effect from ${d}.`],
      ['Certificate', `I certify that I am not disqualified from being appointed or holding office as a director of a company under the ${g.law}.`]] },
    { key: 'filing', heading: 'Filing checklist — change of directors', title, refs, signers: ['Sankofa One team'], sections: [ident,
      ['Documents to file', ['Signed shareholders’ resolution', ...(m.departure === 'RESIGNATION' ? ['Letter of resignation of the outgoing director'] : []), 'Signed consent to act and certificate of non-disqualification', `Copy of the new director’s ${ID_EN[p.idType]}`, 'Registry form for the change of directors (confirmed by the Sankofa team)', 'Current certificate of incorporation'].join(' ; ')],
      filing, law, ['Status', 'Draft prepared by Sankofa One. Not filed and not registered: only the registry records the change of directors.']] },
  ];
}

type CheckPoint = { id: string; text: string; refs: string };
type CheckOpinion = { id: string; question: string; why: string };
/** Jurist checklist (French) of a national change model outside OHADA. */
export function globalChecklist(country: string, type: string): { points: CheckPoint[]; opinions: CheckOpinion[] } {
  const k = country.toUpperCase(); const g = GLOBAL_LAW[k];
  if (!g || !(globalChangeTypes(k) as readonly string[]).includes(type)) return { points: [], opinions: [] };
  if (type === 'NOM') return globalNameChecklist(k);
  const common = (version: string, url: string): CheckPoint[] => [
    { id: 'gx-version', text: `Le texte lu est : ${version}. Il est toujours en vigueur dans cette rédaction.`, refs: url },
    { id: 'gx-officiel', text: 'Aucune phrase ne laisse croire à un dépôt ou une inscription déjà obtenus.', refs: '—' },
    { id: 'gx-pays', text: 'Aucune règle OHADA ni d’un autre pays n’est citée.', refs: '—' },
  ];
  if (type === 'SIEGE') {
    const r = GLOBAL_SEAT_RULES[k]!;
    return { points: [
      { id: 'gs-organe', text: `Organe cité : ${r.organ}${r.condition ? ` (${r.condition})` : ''}.`, refs: `${g.law}, ${r.sections}` },
      { id: 'gs-depot', text: r.filing ? `Formalité citée : ${r.filing}.` : 'Aucun formulaire ni délai de dépôt n’est cité (non lus dans le texte).', refs: r.sections },
      { id: 'gs-effet', text: r.effect ? `Date d’effet citée : ${r.effect}.` : 'Aucune règle de date d’effet n’est citée (non lue).', refs: r.sections },
      ...(r.publication ? [{ id: 'gs-publication', text: `Publicité citée : ${r.publication}.`, refs: r.sections }] : []),
      ...common(r.version, r.url)],
    opinions: [
      { id: 'gso-ville', question: 'Un changement de ville (et non seulement d’adresse) reste-t-il une décision de cet organe ?', why: 'Le texte lu vise le changement du siège sans distinguer la ville.' },
      { id: 'gso-frais', question: `Formulaire, frais officiels et délai réel au ${g.registry} ?`, why: 'Le modèle renvoie ces éléments à l’équipe Sankofa quand le texte lu ne les fixe pas.' }] };
  }
  const r = GLOBAL_DIRECTOR_RULES[k]!;
  return { points: [
    { id: 'gd-nomination', text: `Nomination citée : ${r.appoint}.`, refs: `${g.law}, ${r.sections}` },
    { id: 'gd-revocation', text: r.removal ? `Révocation citée : ${r.removal}.` : 'Révocation non ouverte : la règle n’a pas été lue.', refs: r.sections },
    { id: 'gd-eligibilite', text: r.eligibility ? `Conditions citées : ${r.eligibility}.` : 'Aucune condition d’éligibilité n’est citée (non lue).', refs: r.sections },
    { id: 'gd-depot', text: r.filing ? `Formalité citée : ${r.filing}.` : 'Aucun formulaire ni délai de déclaration n’est cité (non lus dans le texte).', refs: r.sections },
    ...common(r.version, r.url)],
  opinions: [
    { id: 'gdo-majorite', question: 'Seuil exact de la résolution ordinaire et de la résolution spéciale selon la loi et la constitution type ?', why: 'Le modèle cite la nature de la résolution sans chiffre, le seuil n’ayant pas été relu dans les définitions.' },
    { id: 'gdo-frais', question: `Formulaire, frais officiels et délai réel de déclaration au ${g.registry} ?`, why: 'Le modèle renvoie ces éléments à l’équipe Sankofa.' }] };
}
