import PizZip from 'pizzip';
import { fieldLabel, fillClause, type ContractMeta, type ContractRequest } from './contractLibrary';
import { CONTRACT_CATALOG_VERSION, CONTRACT_CATALOG_WARNING } from './contractCatalog.data';
import { CONTRACT_BODIES, CONTRACT_SHELL_B64 } from './contractTemplates.server';
import { fromBase64 } from './libraryPack.server';
import { localizeDocx, localizeXml } from './nationalLaw.server';
import { residualIvorian } from './nationalLaw';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unesc = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const textOf = (para: string) => [...para.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map(m => unesc(m[1]!)).join('');
const setText = (para: string, text: string) => { let i = 0; return para.replace(/<w:t(?: [^>]*)?>[\s\S]*?<\/w:t>/g, () => (i++ === 0 ? `<w:t xml:space="preserve">${esc(text)}</w:t>` : '<w:t></w:t>')); };
const info = (text: string) => `<w:p><w:pPr><w:pStyle w:val="LegalInfo"/></w:pPr><w:r><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
const ARTICLE = /^ARTICLE\s+\d+\s+—\s+/;
const OPTION = /^\[CLAUSE OPTIONNELLE — activer ([a-z0-9_]+)/i;

/** Remplit la mise en page Word fournie (même texte que le catalogue). Jamais présenté comme un contrat validé. */
export function buildContractDocx(m: ContractMeta, r: ContractRequest, country = 'CI'): { content: Uint8Array; missing: string[] } {
  const source = CONTRACT_BODIES[m.id];
  if (!source) throw new Error(`Modèle Word introuvable : ${m.id}`);
  // Adaptation nationale (OHADA) du modèle avant tout remplissage : les valeurs du client ne sont jamais réécrites.
  const localized = localizeXml(source, country);
  if (residualIvorian(localized.text, country).length) throw new Error(`NATIONAL_ADAPTATION_UNAVAILABLE:${m.id}`);
  const body = localized.xml;
  const missing = new Set<string>();
  const start = body.indexOf('<w:body>') + 8; const end = body.lastIndexOf('<w:sectPr');
  const paras = body.slice(start, end).match(/<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g) ?? [];

  // Découpage en sections d'articles pour retirer les clauses optionnelles non retenues.
  const out: string[] = []; let section: string[] = []; let keep = true; let n = 0;
  const flush = () => { if (keep) out.push(...section); section = []; keep = true; };
  for (const para of paras) {
    const t = textOf(para);
    if (ARTICLE.test(t)) { flush(); section.push(para); continue; }
    const opt = t.match(OPTION);
    if (opt) { if (!r.features?.[opt[1]!]) keep = false; continue; }
    if (/^Syntaxe des champs\s*:/.test(t)) continue;
    if (/^Statut\s*:|Statut : PROJET/.test(t) || t.includes('Statut : PROJET')) { section.push(setText(para, t.replace(/Statut : .*$/, 'Statut : PROJET CONTRACTUEL — NON VALIDÉ, NON SIGNABLE EN L’ÉTAT'))); continue; }
    section.push(t.includes('{{') ? setText(para, fillClause(t, m, r.values, missing)) : para);
  }
  flush();
  const filled = out.map(p => { const t = textOf(p); return ARTICLE.test(t) ? setText(p, t.replace(/^ARTICLE\s+\d+/, `ARTICLE ${++n}`)) : p; });
  if (missing.size) filled.push(info(`CHAMPS NON RENSEIGNÉS À VÉRIFIER : ${[...missing].map(fieldLabel).join(", ")}`));
  filled.push(info(`${CONTRACT_CATALOG_WARNING} — Bibliothèque ${CONTRACT_CATALOG_VERSION}, générée par Sankofa One.`));

  const zip = new PizZip(localizeDocx(fromBase64(CONTRACT_SHELL_B64), country).content);
  zip.file('word/document.xml', body.slice(0, start) + filled.join('') + body.slice(end));
  return { content: zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array, missing: [...missing] };
}
