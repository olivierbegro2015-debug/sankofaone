import { associatesError, contributionText, parseAssociates, shareAllocation, type AssociateShare } from './associates';
// Remplissage automatique des formulaires officiels CEPICI (Côte d’Ivoire) avec les seules données du dossier.
// Le texte officiel n’est jamais réécrit : seules les zones en pointillés prévues pour le déclarant sont complétées ;
// les cadres réservés au CEPICI / au greffe, les dates de signature et les champs inconnus restent vierges.
import type { SupabaseClient } from '@supabase/supabase-js';
import PizZip from 'pizzip';
import type { Business, RecordItem } from './types';
import { resolveRoute, type Circuit, type Contribution } from './cepiciLibrary';
import { CEPICI_FORM_LABEL, OFFICIAL_FORM_PREFIX, officialFormsForRoute, type CepiciFormKey } from './cepiciForms';
import { frenchNumber } from './frenchNumber';
import { seatCity } from './seatPlan';
import { plainDigits } from './money';
import { sha256Hex as sha } from './hash';
import { fromBase64, xmlEscape, xmlUnescape } from './encoding';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const CEPICI_FORMS_VERSION = 'CEPICI-OFFICIEL-2026-11-23-SANS-LOGO';

const FORM_NAMES: Record<string, string> = { EI: 'Entreprise individuelle', SARLU: 'Société à responsabilité limitée unipersonnelle (SARLU)', SARL: 'Société à responsabilité limitée (SARL)', SASU: 'Société par actions simplifiée unipersonnelle (SASU)', SAS: 'Société par actions simplifiée (SAS)', SA: 'Société anonyme (SA)', SNC: 'Société en nom collectif (SNC)', SCS: 'Société en commandite simple (SCS)', SCI: 'Société civile immobilière (SCI)', GIE: 'Groupement d’intérêt économique (GIE)', SUCCURSALE: 'Succursale', BUREAU_REP: 'Bureau de représentation' };

export type FormValues = {
  denomination?: string | undefined; forme?: string | undefined; formCode: string; objet?: string | undefined; capital?: string | undefined; capitalWords?: string | undefined; capitalFigure?: string | undefined; cash?: string | undefined; duree: string;
  adresse?: string | undefined; ville?: string | undefined; commune?: string | undefined; quartier?: string | undefined; rue?: string | undefined; lot?: string | undefined; ilot?: string | undefined;
  nomComplet?: string | undefined; nom?: string | undefined; prenoms?: string | undefined; naissance?: string | undefined; nationalite?: string | undefined; qualite: string;
  telephone?: string | undefined; email?: string | undefined; pieceType?: string | undefined; pieceNumero?: string | undefined; pieceExpiration?: string | undefined;
  unipersonnelle: boolean;
  associates?: AssociateShare[] | undefined; shareValue?: number | undefined;
};

const day = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : undefined);

/** Values read only from the dossier; nothing is invented (unknown values stay undefined and the blank stays printed). */
export function formValues(business: Business, record: RecordItem): FormValues {
  const d = record.data as Record<string, unknown>;
  const s = (k: string) => { const v = d[k]; return v === undefined || v === null || String(v).trim() === '' ? undefined : String(v).trim(); };
  const formCode = s('legalForm') ?? business.legalForm;
  const nom = s('idSurname'), prenoms = s('idGivenNames');
  const nomComplet = s('manager') ?? ([prenoms, nom].filter(Boolean).join(' ') || undefined);
  const capitalN = s('capital') && /^\d+$/.test(s('capital')!) ? Number(s('capital')) : undefined;
  const capital = capitalN !== undefined ? `${plainDigits(capitalN)} F CFA` : undefined;
  const contribution = (s('contributionType') as Contribution | undefined) ?? 'numeraire';
  const contact = s('contact');
  const city = s('city') ?? (business.city || undefined);
  const idType = s('idDocumentType');
  return {
    denomination: s('companyName') ?? business.name, forme: FORM_NAMES[formCode] ?? formCode, formCode, objet: s('activity') ?? (business.activity || undefined),
    capital, capitalWords: capitalN !== undefined ? frenchNumber(capitalN) : undefined, capitalFigure: capitalN !== undefined ? plainDigits(capitalN) : undefined, cash: contribution === 'numeraire' ? capital : undefined, duree: '99 ans',
    adresse: s('address'), ville: seatCity(s('seatCommune'), city) ?? city, commune: s('seatCommune'), quartier: s('seatQuartier'), rue: s('seatStreet'), lot: s('seatLot'), ilot: s('seatIlot'),
    nomComplet, nom: nom ?? (prenoms ? undefined : nomComplet), prenoms, naissance: day(s('idBirthDate')), nationalite: s('idNationality'),
    qualite: formCode === 'EI' ? 'Entrepreneur individuel' : formCode.startsWith('SAS') ? 'Président' : formCode === 'SA' ? 'Directeur général' : formCode.startsWith('SARL') ? 'Gérant' : 'Dirigeant',
    telephone: contact && !contact.includes('@') ? contact : undefined, email: contact?.includes('@') ? contact : undefined,
    pieceType: idType === 'PASSEPORT' ? 'passeport' : idType === 'CNI' ? 'carte nationale d’identité' : undefined, pieceNumero: s('idNumber'), pieceExpiration: day(s('idExpiryDate')),
    unipersonnelle: formCode === 'SARLU' || formCode === 'SASU',
    ...(() => { const list = parseAssociates(d['associates']); const sv = Number(s('shareValue')) || undefined; return list && !associatesError(list, capitalN, sv, formCode) ? { associates: shareAllocation(list, sv!), shareValue: sv } : {}; })(),
  };
}

// ---------- Word (.docx) official forms ----------

/** A dotted blank: at least one ellipsis or two dots, possibly spaced (« ………….…… », « .... », « … … »). */
const BLANK = /(?:…|\.{2,})(?:\s*(?:…|\.))*/g;
type Rule = { when: RegExp; blanks?: (string | undefined)[]; sub?: [RegExp, string | undefined][]; after?: [RegExp, string | undefined][]; set?: string | undefined; once?: boolean };

/** Fills the n-th dotted blanks of a paragraph in order; an undefined value keeps the printed blank. */
export function fillBlanks(text: string, values: (string | undefined)[]): string {
  let i = 0;
  return text.replace(BLANK, (m, at: number) => {
    const v = values[i++]; if (v === undefined) return m;
    if (v === '') return '';
    const before = at > 0 && !/\s/.test(text[at - 1]!) ? ' ' : '';
    const nextChar = text[at + m.length];
    const after = nextChar !== undefined && !/[\s,.;:)]/.test(nextChar) ? ' ' : '';
    return `${before}${v}${after}`;
  });
}
function applyRule(text: string, r: Rule): string {
  if (r.set !== undefined) return r.set;
  let out = text;
  for (const [re, v] of r.sub ?? []) if (v !== undefined) out = out.replace(re, v);
  if (r.blanks) out = fillBlanks(out, r.blanks);
  for (const [re, v] of r.after ?? []) if (v !== undefined) out = out.replace(re, v);
  return out;
}


/** Applies paragraph rules to the document body; untouched paragraphs keep their exact runs and layout. */
export function fillOfficialDocx(bytes: Uint8Array, rules: Rule[]): { content: Uint8Array; filled: number } {
  const zip = new PizZip(bytes);
  const used = new Set<Rule>(); let filled = 0;
  const xml = zip.file('word/document.xml')!.asText();
  const out = xml.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, para => {
    const runs = [...para.matchAll(/(<w:t(?: [^>]*)?>)([\s\S]*?)(<\/w:t>)/g)];
    if (!runs.length) return para;
    const full = runs.map(r => xmlUnescape(r[2]!)).join('');
    const rule = rules.find(r => r.when.test(full) && !(r.once && used.has(r)));
    if (!rule) return para;
    const next = applyRule(full, rule);
    if (next === full) return para;
    used.add(rule); filled++;
    let i = 0;
    return para.replace(/(<w:t)(?: [^>]*)?(>)([\s\S]*?)(<\/w:t>)/g, () => (i++ === 0 ? `<w:t xml:space="preserve">${xmlEscape(next)}</w:t>` : '<w:t></w:t>'));
  });
  zip.file('word/document.xml', out);
  return { content: zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array, filled };
}

/** « un million de francs CFA », « cinq cent mille francs CFA ». */
const francs = (words: string) => `${words}${/(millions?|milliards?)$/.test(words) ? ' de' : ''} francs CFA`;
const who = (v: FormValues) => (v.nomComplet ? `M./Mme ${v.nomComplet}${v.adresse ? `, demeurant à ${v.adresse}` : ''}` : undefined);

const SLOTS = 4; // le modèle CEPICI prévoit quatre lignes d'associés
const fr = (n: number) => plainDigits(n);
/** Remplit les lignes d'associés, d'apports et de parts du modèle SARL pluripersonnelle, seulement avec les valeurs du dossier. */
function sarlAssociateRules(v: FormValues): Rule[] {
  const list = v.associates; const sv = v.shareValue;
  if (!list?.length || !sv) return [];
  // Au-delà de quatre associés, la dernière ligne les regroupe.
  const rows = list.length <= SLOTS ? list.map(a => [a]) : [...list.slice(0, SLOTS - 1).map(a => [a]), list.slice(SLOTS - 1)];
  const ident = (g: AssociateShare[]) => g.map(a => `M./Mme ${a.name}${a.address ? `, demeurant à ${a.address}` : ''}`).join(' ; ');
  const total = list.reduce((n, a) => n + a.parts, 0);
  const span = (g: AssociateShare[]) => ({ parts: g.reduce((n, a) => n + a.parts, 0), from: g[0]!.from, to: g[g.length - 1]!.to });
  const r: Rule[] = [];
  rows.forEach(g => r.push({ when: /^\s*M…\s*\(indiquer identité et adresse\)\.?\s*$/, once: true, set: ident(g) }));
  rows.forEach(g => r.push({ when: /^M(?:…|\.){3,}[\s.…]*$/, once: true, set: g.map(a => `M./Mme ${a.name} : ${a.inKind ? contributionText(a, fr) : `${fr(a.contribution)} F CFA`}`).join(' ; ') }));
  rows.forEach(g => r.push({ when: /^A M(?:…|\.)/, once: true, set: `A M./Mme ${g.map(a => a.name).join(', ')}` }));
  rows.forEach((g, i) => { const p = span(g); r.push({ when: /parts sociales numérotées/, once: true, blanks: i === 0 || i === 2 ? [String(p.parts)] : [String(p.parts), String(p.from), String(p.to)] }); });
  const empty = SLOTS - rows.length; // lignes inutilisées du modèle : effacées plutôt que laissées en pointillés
  const clear = (when: RegExp) => { for (let i = 0; i < empty; i++) r.push({ when, once: true, set: '' }); };
  clear(/^\s*M…\s*\(indiquer identité et adresse\)\.?\s*$/); clear(/^M(?:…|\.){3,}[\s.…]*$/); clear(/^A M(?:…|\.)/); clear(/parts sociales numérotées/);
  if (!rows[2]) r.push({ when: /^\s*De\s*(?:…|\.)/, once: true, set: '' });
  if (rows[0]) r.push({ when: /^\s*de 1 à/, once: true, blanks: [String(span(rows[0]).to)] });
  if (rows[2]) { const p = span(rows[2]); r.push({ when: /^\s*De\s*(?:…|\.)/, once: true, blanks: [String(p.from), String(p.to)] }); }
  r.push({ when: /parts sociales, ci -contre/, once: true, blanks: [String(total)] });
  [...rows.map(g => String(span(g).parts)), ...Array<string>(SLOTS - rows.length).fill(''), String(total)].forEach(n => r.push({ when: /^\s*(?:…|\.){2,}\s*PARTS\s*$/, once: true, ...(n === '' ? { set: '' } : { blanks: [n] }) }));
  if (!list.some(a => a.inKind)) r.push({ when: /^Les apports en numéraire de/, once: true, blanks: [v.capitalFigure, String(total), fr(sv)], sub: [[/\s*\(indiquer le montant en lettre et en chiffre\)/, v.capitalWords ? ` (${francs(v.capitalWords)})` : undefined]] });
  r.push({ when: /^Le capital social est fixé à la somme de F CFA/, once: true, blanks: [v.capitalFigure, String(total), fr(sv), String(total)] });
  return r;
}

/** Statuts SARL à apports mixtes : identités, apports en numéraire, biens apportés, récapitulatif et parts, seulement avec les valeurs du dossier. */
function sarlMixedRules(v: FormValues): Rule[] {
  const list = v.associates; const sv = v.shareValue;
  if (!list?.length || !sv) return [];
  // The model has four identity lines and two contribution-in-kind lines: the last line groups the others, never drops them.
  const rows = list.length <= SLOTS ? list.map(a => [a]) : [...list.slice(0, SLOTS - 1).map(a => [a]), list.slice(SLOTS - 1)];
  const cashers = list.filter(a => a.contribution > 0); const givers = list.filter(a => a.inKind);
  const cash = cashers.reduce((n, a) => n + a.contribution, 0); const kind = givers.reduce((n, a) => n + (a.inKind ?? 0), 0);
  const total = list.reduce((n, a) => n + a.parts, 0);
  const r: Rule[] = [];
  const ident = /^\s*M…\s*\(indiquer identité et adresse\)\.?\s*$/;
  for (let i = 0; i < SLOTS; i++) r.push({ when: ident, once: true, set: (rows[i] ?? []).map(a => `M./Mme ${a.name}${a.address ? `, demeurant à ${a.address}` : ''}`).join(' ; ') });
  for (let i = 0; i < 2; i++) r.push({ when: /^M(?:…|\.){3,}[\s.…]*$/, once: true, set: i === 0 ? cashers.map(a => `M./Mme ${a.name} : ${fr(a.contribution)} F CFA`).join(' ; ') : '' });
  r.push({ when: /^Total des apports en numéraire/, once: true, set: `Total des apports en numéraire : ${fr(cash)} F CFA.` });
  for (let i = 0; i < 3; i++) r.push({ when: /^\s*(?:…|\.)+\s*F\s*CFA\s*$/, once: true, set: '' });
  r.push({ when: /^Les apports en numéraire de/, once: true, blanks: [fr(cash), String(cash / sv), fr(sv)], sub: [[/\s*\(indiquer le montant en lettre et en chiffre\)/, '']] });
  const gives = [givers.slice(0, 1), givers.slice(1)];
  for (const group of gives) r.push({ when: /^M \.\.\., en s.obligeant/, once: true, set: group.map(a => `M./Mme ${a.name}, en s’obligeant à toutes les garanties ordinaires et de droit, fait apport à la société de ${a.inKindDescription}, évalué à ${fr(a.inKind ?? 0)} F CFA.`).join(' ') });
  r.push({ when: /^En rémunération de son apport, évalué à/, once: true, set: givers.map(a => `En rémunération de son apport, évalué à ${fr(a.inKind ?? 0)} F CFA, M./Mme ${a.name} se voit attribuer ${(a.inKind ?? 0) / sv} parts sociales.`).join(' ') });
  r.push({ when: /^- Apports en numéraire/, once: true, set: `- Apports en numéraire : ${fr(cash)} F CFA` });
  r.push({ when: /^- Apports en nature/, once: true, set: `- Apports en nature : ${fr(kind)} F CFA` });
  r.push({ when: /^Total des apports/, once: true, set: `Total des apports : ${fr(cash + kind)} F CFA` });
  r.push({ when: /^Le capital social est fixé à la somme de F CFA/, once: true, blanks: [v.capitalFigure, String(total), fr(sv), String(total)] });
  const lines = list.map(a => `A M./Mme ${a.name} : ${a.parts} parts sociales numérotées de ${a.from} à ${a.to} inclus, en rémunération de son apport (${contributionText(a, fr)})`).join(' ; ');
  for (let i = 0; i < SLOTS; i++) r.push({ when: /^A M(?:…|\.)/, once: true, set: i === 0 ? lines : '' });
  for (let i = 0; i < SLOTS; i++) r.push({ when: /parts sociales numérotées/, once: true, set: '' });
  r.push({ when: /^\s*de 1 à/, once: true, set: '' }); r.push({ when: /^\s*De\s*(?:…|\.)/, once: true, set: '' });
  r.push({ when: /parts sociales, ci -contre/, once: true, blanks: [String(total)] });
  [...Array<string>(SLOTS).fill(''), String(total)].forEach(n => r.push({ when: /^\s*(?:…|\.){2,}\s*PARTS\s*$/, once: true, ...(n === '' ? { set: '' } : { blanks: [n] }) }));
  return r;
}

export function docxRules(key: CepiciFormKey, v: FormValues): Rule[] {
  const uni = v.unipersonnelle;
  if (key === 'LISTE_DIRIGEANT') return [
    { when: /^SOCIETE «/, sub: [[/«\s*\.{2,}\s*»/, v.denomination ? `« ${v.denomination} »` : undefined]] },
    { when: /^COMMUNE DE/, blanks: [v.commune, v.quartier] },
    { when: /^Monsieur \/ Madame/, blanks: [v.nomComplet] },
    { when: /^Demeurant à/, blanks: [v.adresse] },
    { when: /^Né à/, blanks: [undefined, v.naissance, v.nationalite] },
    { when: /^Titulaire de type de pièce/, sub: [[/type de pièce \(carte d’identité\/ passeport \/ titre de séjour\)/, v.pieceType ? `type de pièce ${v.pieceType}` : undefined]], blanks: [v.pieceNumero, undefined, undefined, v.pieceExpiration] },
  ];
  if (key === 'DSV') return [
    { when: /^M… \(indiquer identité et adresse\) M…/, ...(uni ? { set: who(v) } : {}) },
    { when: /^M…\(indiquer identité et adresse\)\.$/, ...(uni && who(v) ? { set: '' } : {}) },
    { when: /a\s+pour\s+dénomination/, blanks: [v.denomination, ''], sub: [[/\s*\(Indiquer\s+sa\s+dénomination\s+et\s+éventuellement\s+son\s+sigle\)/, v.denomination ? '' : undefined]] },
    { when: /a\s+pour\s+objet\s+(?:en|au|aux)\s+/, blanks: [v.objet] },
    { when: /^Le siège social est fixé à/, blanks: [v.adresse], sub: [[/\s*\(Indiquer l’adresse et la\s*$/, v.adresse ? '' : undefined]] },
    { when: /^situation géographique\)\.$/, ...(v.adresse ? { set: '' } : {}) },
    { when: /^Le capital social est fixé à la somme de F CFA/, blanks: [v.capitalFigure] },
    { when: /^M…{2,}\.*$/, once: true, ...(uni && v.nomComplet ? { set: `M./Mme ${v.nomComplet}` } : {}) },
    { when: /^La somme correspondante à l’ensemble des souscriptions/, blanks: [v.cash ? v.capitalFigure : undefined] },
    { when: /^Fait\s+à\s+A\s/, sub: [[/à\s+A\s+(?:…|\.){2,}[.…]*/, v.ville ? `à ${v.ville}` : undefined]] },
  ];
  if (key === 'PV_DEPOT_SSP' || key === 'PV_DEPOT_NOTARIE') {
    // Only the applicant's part: PV and RCCM numbers, dates and the clerk's signature stay with the greffe.
    // The 2019 template years are brought to the current year of filing.
    const year = new Date().getUTCFullYear();
    return [
      { when: /^PV DE DEPOT N°|^N°RCCM N°/, sub: [[/2019/g, String(year)]] },
      { when: /^\s*L’an deux mille dix-neuf/, sub: [[/deux mille dix-neuf/, frenchNumber(year)]] },
      { when: /^-?Monsieur\/Madame\/Mademoiselle/, blanks: [v.nomComplet, v.denomination, ''], sub: [[/Gérant\/associé\/mandataire/, v.qualite]] },
      { when: /^-?Maître .*Mandataire de la Société/, blanks: [undefined, v.denomination] },
      { when: /statuts .*de la Société/, blanks: [v.denomination, v.capitalFigure, v.adresse] },
      { when: /Souscription et de versement de la société dénommée/, blanks: [v.denomination] },
    ];
  }
  // Statuts types SARL / SARLU (sous seing privé).
  return [...(key === 'STATUTS_SARL_NUMERAIRE' ? sarlAssociateRules(v) : key === 'STATUTS_SARL_MIXTE' ? sarlMixedRules(v) : []),
    { when: /\(indiquer la dénomination \)/, blanks: [v.denomination], sub: [[/\s*\(indiquer la dénomination \)/, v.denomination ? ' »' : undefined]] },
    { when: /^\s*M… \(indiquer identité et adresse\)\s*$/, ...(uni ? { set: who(v) } : {}) },
    { when: /La société a pour dénomination/, blanks: [v.denomination, ''], sub: [[/\s*\(Indiquer sa dénomination et éventuellement son sigle\)/, v.denomination ? '' : undefined]] },
    { when: /^\s*\(Indiquer cet objet\)\s*$/, set: v.objet },
    { when: /Le siège social est fixé à/, blanks: [v.adresse], sub: [[/\s*\(Indiquer l’adresse et la situation géographique\)\.?/, v.adresse ? '.' : undefined]] },
    { when: /^M…{3,}\.*\s*$/, once: true, ...(uni && v.nomComplet ? { set: `M./Mme ${v.nomComplet}` } : {}) },
    { when: /^Total des apports en numéraire/, blanks: [v.cash ? v.capitalWords : undefined, v.cash ? `${v.capitalFigure} F CFA` : undefined], after: [[/ de francs/, v.cash && v.capitalWords && !/(millions?|milliards?)$/.test(v.capitalWords) ? ' francs' : undefined]] },
    { when: /^Les apports en numéraire de/, blanks: [v.cash ? v.capitalFigure : undefined], sub: [[/\s*\(indiquer le montant en lettre et en chiffre\)/, v.cash && v.capitalWords ? ` (${francs(v.capitalWords)})` : undefined]] },
    { when: /^Le capital social est fixé à la somme de F CFA/, blanks: [v.capitalFigure] },
    { when: /^A M…[.…]*\s*$/, ...(uni && v.nomComplet ? { set: `A M./Mme ${v.nomComplet}` } : {}) },
    { when: /^Est nommé gérant de la société : M \.\.\. \(nom, prénom, adresse\)/, sub: [[/M \.\.\. \(nom, prénom, adresse\)/, who(v)]] },
    { when: /^Fait\s+à\s+A\s/, sub: [[/à\s+A\s+(?:…|\.){2,}[.…]*/, v.ville ? `à ${v.ville}` : undefined]] },
  ];
}

// ---------- PDF official forms (no form fields: values are written on the dotted lines) ----------

type Spot = { page: number; x: number; y: number; w: number; value: (v: FormValues) => string | undefined };
const S = (page: number, x: number, y: number, w: number, value: Spot['value']): Spot => ({ page, x, y, w, value });
const declarant: (p: number, o: { par: [number, number]; qual: [number, number]; adr: [number, number]; mob: [number, number]; mail: [number, number] }) => Spot[] = (p, o) => [
  S(p, o.par[0], o.par[1], 330, v => v.nomComplet), S(p, o.qual[0], o.qual[1], 330, v => v.qualite), S(p, o.adr[0], o.adr[1], 330, v => v.adresse),
  S(p, o.mob[0], o.mob[1], 140, v => v.telephone), S(p, o.mail[0], o.mail[1], 190, v => v.email),
];
export const PDF_SPOTS: Partial<Record<CepiciFormKey, Spot[]>> = {
  FU_PM: [
    ...declarant(0, { par: [205, 326], qual: [194, 307.5], adr: [196, 270.7], mob: [96, 220.1], mail: [339, 220.1] }),
    S(1, 148, 798.7, 380, v => v.denomination), S(1, 79, 743.4, 440, v => v.duree), S(1, 123, 724.5, 400, v => v.forme),
    S(1, 135, 706.1, 90, v => v.capital), S(1, 380, 706.1, 150, v => v.cash), S(1, 134, 642.9, 390, v => v.objet),
    S(1, 80, 497.1, 140, v => v.ville), S(1, 311, 497.1, 200, v => v.commune), S(1, 89, 483.1, 160, v => v.quartier), S(1, 341, 483.1, 180, v => v.rue),
    S(1, 91, 469.1, 150, v => v.lot), S(1, 284, 469.1, 220, v => v.ilot),
    S(2, 172, 762.5, 125, v => v.nomComplet), S(2, 172, 715.4, 125, v => v.naissance), S(2, 172, 691.9, 125, v => v.qualite), S(2, 172, 668.4, 125, v => v.adresse),
  ],
  FU_PP: [
    ...declarant(0, { par: [226, 430.2], qual: [215, 411.7], adr: [217, 374.6], mob: [117, 319.2], mail: [360, 319.2] }),
    S(1, 92, 798, 420, v => v.nom), S(1, 112, 783.9, 400, v => v.prenoms), S(1, 182, 769.5, 340, v => v.naissance), S(1, 112, 755.3, 410, v => v.adresse), S(1, 122, 740.6, 400, v => v.nationalite),
    S(1, 150, 549.9, 370, v => v.objet), S(1, 150, 387, 370, v => v.denomination), S(1, 165, 349.5, 355, v => v.objet),
    S(1, 99, 266.7, 70, v => v.ville), S(1, 238, 266.7, 90, v => v.commune), S(1, 381, 266.7, 140, v => v.quartier), S(1, 108, 252.3, 150, v => v.lot), S(1, 298, 252.3, 200, v => v.ilot),
    S(1, 186, 168.2, 118, v => v.nom), S(1, 186, 150.1, 118, v => v.prenoms), S(1, 186, 131.8, 118, v => v.naissance), S(1, 186, 113.7, 118, v => v.nationalite), S(1, 186, 95.5, 118, v => v.adresse),
  ],
  DSH: [
    S(0, 110, 608.3, 400, v => v.nom), S(0, 143, 580.7, 380, v => v.prenoms), S(0, 209, 497.9, 300, v => v.naissance), S(0, 163, 470.3, 350, v => v.nationalite),
    S(0, 141, 442.7, 380, v => v.adresse), S(0, 135, 415.1, 380, v => v.qualite),
  ],
};

/** Standard PDF fonts only encode WinAnsi: typographic characters are folded, anything else dropped. */
export const winAnsi = (t: string) => t.replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, '-').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/[\u00a0\u202f]/g, ' ').replace(/[^\x20-\x7e\xa0-\xff]/g, '');

export async function fillOfficialPdf(bytes: Uint8Array, spots: Spot[], v: FormValues): Promise<{ content: Uint8Array; filled: number }> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.load(bytes);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = pdf.getPages(); let filled = 0;
  for (const s of spots) {
    const raw = s.value(v); const page = pages[s.page];
    if (!raw || !page) continue;
    const text = winAnsi(raw);
    let size = 9.5; while (size > 6 && font.widthOfTextAtSize(text, size) > s.w) size -= 0.5;
    let t = text; while (t.length > 1 && font.widthOfTextAtSize(t, size) > s.w) t = t.slice(0, -1);
    // White band over the dotted leader so the value stays readable, then the value in dark ink.
    page.drawRectangle({ x: s.x - 1, y: s.y - 2.5, width: font.widthOfTextAtSize(t, size) + 2, height: size + 2, color: rgb(1, 1, 1) });
    page.drawText(t, { x: s.x, y: s.y, size, font, color: rgb(0.05, 0.1, 0.35) });
    filled++;
  }
  return { content: await pdf.save(), filled };
}


/** Fills one official form (Word stays Word with a PDF twin; PDF forms stay PDF). */
export async function fillCepiciForm(key: CepiciFormKey, v: FormValues): Promise<{ docx?: Uint8Array; pdf: Uint8Array; filled: number }> {
  const { CEPICI_FORM_FILES } = await import('./cepiciForms.data.server');
  const src = fromBase64(CEPICI_FORM_FILES[key]!);
  const spots = PDF_SPOTS[key];
  if (spots) { const r = await fillOfficialPdf(src, spots, v); return { pdf: r.content, filled: r.filled }; }
  const r = fillOfficialDocx(src, docxRules(key, v));
  const { docxToPdf } = await import('./docxPdf.server');
  const pdf = await docxToPdf(r.content, `${OFFICIAL_FORM_PREFIX} — ${CEPICI_FORM_LABEL[key]}`, `Formulaire officiel CEPICI rempli par SANKOFA ONE — à signer avant dépôt`);
  return { docx: r.content, pdf, filled: r.filled };
}

/** Produces and stores the official CEPICI forms of the dossier's route (category Formalisation, immutable documents). */
export async function generateCepiciOfficialForms(db: SupabaseClient<any>, business: Business, record: RecordItem): Promise<string[]> {
  const d = record.data as Record<string, unknown>;
  const route = resolveRoute(String(d['legalForm'] ?? business.legalForm), (d['circuit'] as Circuit) || 'ssp', (d['contributionType'] as Contribution) || 'numeraire');
  const keys = officialFormsForRoute(route);
  const v = formValues(business, record);
  const store = async (name: string, bytes: Uint8Array, mime: string) => {
    const id = crypto.randomUUID(); const storagePath = `${business.id}/${id}`;
    const up = await db.storage.from('documents').upload(storagePath, bytes, { contentType: mime, upsert: false });
    if (up.error) throw new Error(`storage: ${up.error.message}`);
    const { error } = await db.from('documents').insert({ id, business_id: business.id, name, category: 'Formalisation', mime_type: mime, size: bytes.length, checksum: await sha(bytes), version: 1, storage_path: storagePath });
    if (error) throw new Error(`documents: ${error.message} (${CEPICI_FORMS_VERSION})`);
    return id;
  };
  const groups = await Promise.all(keys.map(async key => {
    const f = await fillCepiciForm(key, v);
    const base = `${OFFICIAL_FORM_PREFIX} — ${CEPICI_FORM_LABEL[key]} — ${record.title}`.slice(0, 170);
    return Promise.all([...(f.docx ? [store(`${base}.docx`, f.docx, DOCX)] : []), store(`${base}.pdf`, f.pdf, 'application/pdf')]);
  }));
  return groups.flat();
}
