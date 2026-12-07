// Produces the creation documents in the CEPICI layout for the OHADA states listed in cepiciFormat.ts.
// Word models: CEPICI text localized for the country (withheld when Ivorian law remains), then filled with the
// dossier's own values only. Information sheet and sworn statement: built in the same Word layout, without the
// CEPICI logo, the Ivorian arms or any CEPICI reference. Every file is stored as an unofficial draft (Word + PDF).
import type { SupabaseClient } from '@supabase/supabase-js';
import PizZip from 'pizzip';
import type { Business, RecordItem } from './types';
import { resolveRoute, type Circuit, type Contribution } from './cepiciLibrary';
import { CEPICI_FORMAT_VERSION, FORMAT_LABEL, NATIONAL_DSV_MARK, NOTARY_DEPOSIT_NOTICE, SARL_NATIONAL_BASIS, formatFormsForRoute, localizeFormParagraph, type FormatKey } from './cepiciFormat';
import { NATIONAL_LAW } from './nationalLaw';
import { docxRules, fillOfficialDocx, formValues, type FormValues } from './cepiciForms.server';
import type { CepiciFormKey } from './cepiciForms';
import { sha256Hex as sha } from './hash';
import { fromBase64, xmlEscape } from './encoding';
import { beninStatuteParagraphs } from './beninStatutes.server';
import { sarlStatuteParagraphs, statuteCountries } from './sarlStatutes.server';
import { beninSwornStatementArticle } from './beninCreation';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const FORMAT_PREFIX = 'Projet non officiel';
const DOTS = '…………………………………………';

const FONT = '<w:rFonts w:ascii="Bookman Old Style" w:eastAsia="Bookman Old Style" w:hAnsi="Bookman Old Style" w:cs="Bookman Old Style"/>';
const p = (text: string, o: { bold?: boolean; size?: number; center?: boolean; before?: number } = {}) =>
  `<w:p><w:pPr><w:spacing w:before="${o.before ?? 60}" w:after="60"/>${o.center ? '<w:jc w:val="center"/>' : ''}</w:pPr><w:r><w:rPr>${FONT}${o.bold ? '<w:b/>' : ''}<w:sz w:val="${o.size ?? 22}"/><w:szCs w:val="${o.size ?? 22}"/></w:rPr><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`;
const line = (label: string, value: string | undefined) => p(`${label} : ${value ?? DOTS}`);

/** Body of the information sheet / sworn statement; unknown values stay as dotted blanks. */
export function sheetParagraphs(key: 'FICHE_PP' | 'FICHE_PM' | 'DSH_OHADA', v: FormValues, code: string): string[] {
  const n = NATIONAL_LAW[code.toUpperCase()];
  const place = v.ville ?? DOTS;
  const swornArticle = code.toUpperCase() === 'BJ' ? beninSwornStatementArticle(v.formCode) : 47;
  if (key === 'DSH_OHADA') return [
    p('DECLARATION SUR L’HONNEUR', { bold: true, size: 32, center: true }),
    p(`(Article ${swornArticle} de l’Acte uniforme relatif au Droit commercial général adopté le 15 décembre 2010)`, { center: true }),
    line('NOM', v.nom), line('PRENOMS', v.prenoms), line('DE', undefined), line('Et DE', undefined),
    line('DATE DE NAISSANCE', v.naissance), line('NATIONALITE', v.nationalite), line('DOMICILE', v.adresse), line('QUALITE', v.qualite),
    p(`Déclare, conformément à l’article ${swornArticle} de l’Acte uniforme relatif au Droit commercial général adopté le 15 décembre 2010, au titre du Registre du commerce et du crédit mobilier,`, { before: 240 }),
    p('N’avoir fait l’objet d’aucune condamnation pénale, ni de sanction professionnelle ou administrative de nature à m’interdire de gérer, administrer ou diriger une société ou l’exercice d’une activité commerciale.'),
    p('M’engage dans un délai de 75 jours à compter de l’immatriculation à fournir mon casier judiciaire ou tout autre document en tenant lieu.'),
    p('Je prends acte de ce qu’à défaut de produire l’extrait du casier judiciaire ou tout document en tenant lieu dans le délai de soixante-quinze (75) jours, il sera procédé au retrait de mon immatriculation et à ma radiation.'),
    p(`Fait à ${place}, le : ${DOTS}`, { before: 240 }), p('(lu et approuvé suivi de la signature)'),
  ];
  const pm = key === 'FICHE_PM';
  return [
    p('FICHE DE RENSEIGNEMENTS POUR L’IMMATRICULATION', { bold: true, size: 30, center: true }),
    p(pm ? '(PERSONNES MORALES)' : '(PERSONNES PHYSIQUES)', { bold: true, center: true }),
    p(`${n?.name ?? ''} — modèle SANKOFA ONE, à reporter sur le formulaire du guichet${n ? ` (${n.authority})` : ''} s’il en exige un`, { center: true }),
    p('DECLARANT RESPONSABLE POUR L’ACCOMPLISSEMENT DES FORMALITES', { bold: true, before: 240 }),
    line('Déclaration établie par', v.nomComplet), line('Agissant en qualité de', v.qualite), line('Adresse personnelle', v.adresse),
    line('Mobile', v.telephone), line('E-mail', v.email),
    p('I- IDENTIFICATION', { bold: true, before: 240 }),
    ...(pm
      ? [line('Dénomination sociale', v.denomination), line('Nom commercial', undefined), line('Sigle', undefined), line('Durée', v.duree),
        line('Forme juridique', v.forme), line('Montant du capital', v.capital), line('Dont montant en numéraire', v.cash), line('Evaluation des apports en nature', undefined)]
      : [line('Nom', v.nom), line('Prénoms', v.prenoms), line('Date de naissance', v.naissance), line('Nationalité', v.nationalite),
        line('Adresse', v.adresse), line('Nom commercial / enseigne', v.denomination)]),
    p('II- ACTIVITE', { bold: true, before: 240 }),
    line('Activité principale', v.objet), line('Activités secondaires', undefined), line('Date de début d’activité', undefined),
    p('III- LOCALISATION DU SIEGE / DE L’ETABLISSEMENT', { bold: true, before: 240 }),
    line('Ville', v.ville), line('Commune', v.commune), line('Quartier', v.quartier), line('Rue', v.rue), line('Lot n°', v.lot), line('Ilot', v.ilot), line('Adresse postale', undefined),
    ...(pm ? [
      p('IV- DIRIGEANTS SOCIAUX', { bold: true, before: 240 }),
      line('Nom et prénoms', v.nomComplet), line('Date de naissance', v.naissance), line('Fonction', v.qualite), line('Domicile', v.adresse), line('Nationalité', v.nationalite),
    ] : []),
    p(`Fait à ${place}, le ${DOTS}`, { before: 360 }), p('Signature'),
  ];
}

/** Word document in the layout of the CEPICI models (page, margins, font), body replaced. */
export async function sheetDocx(paragraphs: string[]): Promise<Uint8Array> {
  const { CEPICI_FORM_FILES } = await import('./cepiciForms.data.server');
  const zip = new PizZip(fromBase64(CEPICI_FORM_FILES['LISTE_DIRIGEANT']!));
  const xml = zip.file('word/document.xml')!.asText();
  const start = xml.indexOf('<w:body>') + 8; const end = xml.lastIndexOf('<w:sectPr');
  zip.file('word/document.xml', xml.slice(0, start) + paragraphs.join('') + xml.slice(end));
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array;
}

/** Adds a notice at the top of a Word body (the rest of the document is untouched). */
function prependParagraph(docx: Uint8Array, para: string): Uint8Array {
  const zip = new PizZip(docx);
  const xml = zip.file('word/document.xml')!.asText();
  zip.file('word/document.xml', xml.replace('<w:body>', `<w:body>${para}`));
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array;
}

/** One document for the country: null when the model still carries Ivorian-only content. */
export async function buildFormatDocument(key: FormatKey, v: FormValues, code: string): Promise<{ docx: Uint8Array; pdf: Uint8Array } | null> {
  if (code.toUpperCase() === 'BJ' && key === 'DSV') return null;
  let docx: Uint8Array;
  if (code.toUpperCase() === 'BJ' && key.startsWith('STATUTS_SARL')) {
    const paragraphs = beninStatuteParagraphs(v);
    if (!paragraphs) return null;
    docx = await sheetDocx(paragraphs.map(item => p(item.text, { bold: item.heading === true || item.title === true, center: item.title === true, size: item.title ? 30 : 22 })));
  }
  else if (statuteCountries().includes(code.toUpperCase()) && key.startsWith('STATUTS_SARL')) {
    const paragraphs = sarlStatuteParagraphs(code, v);
    if (!paragraphs) return null;
    docx = await sheetDocx(paragraphs.map(item => p(item.text, { bold: item.heading === true || item.title === true, center: item.title === true, size: item.title ? 30 : 22 })));
  }
  else if (key === 'FICHE_PP' || key === 'FICHE_PM' || key === 'DSH_OHADA') docx = await sheetDocx(sheetParagraphs(key, v, code));
  else {
    const { CEPICI_FORM_FILES } = await import('./cepiciForms.data.server');
    const { localizeDocx } = await import('./nationalLaw.server');
    const local = localizeDocx(fromBase64(CEPICI_FORM_FILES[key]!), code, t => localizeFormParagraph(t, code));
    if (local.residual.length) return null;
    const national = SARL_NATIONAL_BASIS[code.toUpperCase()]?.privateDsv;
    if (national) {
      const z = new PizZip(local.content);
      z.file('word/document.xml', z.file('word/document.xml')!.asText().split(NATIONAL_DSV_MARK).join(xmlEscape(national.text)));
      local.content = z.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array;
    }
    // The seat city printed « ABIDJAN » in the CEPICI list of managers became a blank: it takes the dossier's city.
    const seat = key === 'LISTE_DIRIGEANT' ? [{ when: /^SOCIETE «.*SIEGE SOCIAL A/, sub: [[/«\s*\.{2,}\s*»/, v.denomination ? `« ${v.denomination} »` : undefined]] as [RegExp, string | undefined][], blanks: [v.ville?.toUpperCase()] }] : [];
    docx = fillOfficialDocx(local.content, [...seat, ...docxRules(key as CepiciFormKey, v)]).content;
    if (key.startsWith('STATUTS_') && !SARL_NATIONAL_BASIS[code.toUpperCase()]?.privateDeed) docx = prependParagraph(docx, p(NOTARY_DEPOSIT_NOTICE, { bold: true }));
  }
  const { docxToPdf } = await import('./docxPdf.server');
  const pdf = await docxToPdf(docx, `${FORMAT_PREFIX} — ${FORMAT_LABEL[key]}`, 'Projet non officiel préparé par SANKOFA ONE — à valider avant signature et dépôt');
  return { docx, pdf };
}

/** Produces and stores the creation documents of the dossier's route (category Formalisation, immutable documents). */
export async function generateCepiciFormatForms(db: SupabaseClient<any>, business: Business, record: RecordItem): Promise<string[]> {
  const d = record.data as Record<string, unknown>;
  const route = resolveRoute(String(d['legalForm'] ?? business.legalForm), (d['circuit'] as Circuit) || 'ssp', (d['contributionType'] as Contribution) || 'numeraire');
  const v = formValues(business, record);
  const store = async (name: string, bytes: Uint8Array, mime: string) => {
    const id = crypto.randomUUID(); const storagePath = `${business.id}/${id}`;
    const up = await db.storage.from('documents').upload(storagePath, bytes, { contentType: mime, upsert: false });
    if (up.error) throw new Error(`storage: ${up.error.message}`);
    const { error } = await db.from('documents').insert({ id, business_id: business.id, name, category: 'Formalisation', mime_type: mime, size: bytes.length, checksum: await sha(bytes), version: 1, storage_path: storagePath });
    if (error) throw new Error(`documents: ${error.message} (${CEPICI_FORMAT_VERSION})`);
    return id;
  };
  const groups = await Promise.all(formatFormsForRoute(route, business.country).map(async key => {
    const doc = await buildFormatDocument(key, v, business.country);
    if (!doc) return [];
    const base = `${FORMAT_PREFIX} — ${FORMAT_LABEL[key]} — ${record.title}`.slice(0, 170);
    return Promise.all([store(`${base}.docx`, doc.docx, DOCX), store(`${base}.pdf`, doc.pdf, 'application/pdf')]);
  }));
  return groups.flat();
}
