// Lot 2 hors OHADA (20 nov. 2026) — company changes outside OHADA, under each country's own company law. Browser-safe.
// Only the change of company name is opened for now: it is the one change whose deciding organ, majority and registry step
// were read in the national companies law of these countries (research of November 2026, official or authoritative texts,
// URL and sections kept with each rule). Registered office and director changes stay with an expert until their organ,
// majority and filing rule are read for the country. Nothing here is copied from OHADA or from another country, and every
// model still waits for the Legalis Africa jurist's validation (actTemplates) before serving a real client.
import { GLOBAL_LAW } from './globalLaw';
import { autoActsCountry } from './nationalLaw';
import type { ActDoc, ActCompany } from './corporateActs';
import type { NameAnswers } from './corporateChange';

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

/** Changes opened outside OHADA for a country (only where the national rule was read). */
export const globalChangeTypes = (country: string): readonly 'NOM'[] => {
  const k = country.toUpperCase();
  return !autoActsCountry(k) && k !== 'CI' && GLOBAL_NAME_RULES[k] && GLOBAL_LAW[k] ? ['NOM'] : [];
};
export const isGlobalChangeCountry = (country: string) => globalChangeTypes(country).length > 0;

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
