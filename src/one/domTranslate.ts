// Browser-only automatic interface translation. The French reference strings of the whole app (pages, menus, forms,
// footer, dialogs) were machine-translated once into EN / PT / ES / AR (src/one/i18n/ui.*.json, generated from the
// source code). Curated L() rows always win because they render already translated; this layer only replaces visible
// French text nodes and a few attributes that still match a reference string. Typed values are never touched.
import { useEffect } from 'react';
import type { UiLang } from './i18n';
import { curatedText, setStaticTranslations } from './appI18n';

type Raw = { exact: Record<string, string>; patterns: [string, string][] };
type Dict = { exact: Map<string, string>; pats: { head: string; tail: string; re: RegExp; out: string }[] };
const LOADERS: Record<Exclude<UiLang, 'fr'>, () => Promise<{ default: Raw }>> = {
  en: () => import('./i18n/ui.en.json') as unknown as Promise<{ default: Raw }>,
  pt: () => import('./i18n/ui.pt.json') as unknown as Promise<{ default: Raw }>,
  es: () => import('./i18n/ui.es.json') as unknown as Promise<{ default: Raw }>,
  ar: () => import('./i18n/ui.ar.json') as unknown as Promise<{ default: Raw }>,
};
const cache: Partial<Record<UiLang, Dict>> = {};
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Compiles a raw dictionary: "{0}" placeholders become lazy capture groups. Exported for tests. */
export function compileDict(raw: Raw): Dict {
  const pats = raw.patterns.map(([fr, out]) => {
    const parts = fr.split(/\{\d\}/);
    const order = [...fr.matchAll(/\{(\d)\}/g)].map(m => Number(m[1]));
    const re = new RegExp('^' + parts.map(escRe).join('(.+?)') + '$', 's');
    // Re-number the output to the capture order.
    const mapped = out.replace(/\{(\d)\}/g, (_m, d) => `{${order.indexOf(Number(d))}}`);
    return { head: parts[0] ?? '', tail: parts[parts.length - 1] ?? '', re, out: mapped };
  // Patterns need some fixed words at an end, or (« {0} — période {1} ») at least 6 letters in the middle.
  }).filter((p, i) => p.head.trim().length + p.tail.trim().length >= 3 || (raw.patterns[i]?.[0] ?? '').replace(/\{\d\}/g, '').replace(/[^\p{L}]/gu, '').length >= 6);
  return { exact: new Map(Object.entries(raw.exact)), pats };
}

/** Translates one reference string with a compiled dictionary; null when nothing matches. */
export function translateWith(d: Dict, text: string, lang?: UiLang): string | null {
  const core = norm(text);
  if (core.length < 2 || !/\p{L}/u.test(core)) return null;
  const hit = d.exact.get(core);
  let out: string | null = hit ?? (lang ? curatedText(lang, core) : null);
  if (out === null) {
    for (const p of d.pats) {
      if (!core.startsWith(p.head) || !core.endsWith(p.tail)) continue;
      const m = p.re.exec(core);
      if (m) { const g = m.slice(1).map(x => translateWith(d, x, lang) ?? x); out = p.out.replace(/\{(\d)\}/g, (_x, i) => g[Number(i)] ?? ''); break; }
    }
  }
  // A count in front of a known phrase (« 3 clients apportés », « 1 pièce douteuse ») : keep the number, translate the rest.
  if (out === null) { const m = /^(\d[\d\s.,]*)\s+(\D.{1,200})$/su.exec(core); if (m && m[2]) { const rest = translateWith(d, m[2], lang); if (rest !== null) out = `${(m[1] ?? '').trim()} ${rest.trim()}`; } }
  // Values joined with « · » (« CNPS Côte d’Ivoire · Code de prévoyance sociale CI ») : translate each known part.
  if (out === null && core.includes(' · ')) { let any = false; const parts = core.split(' · ').map(x => { const t = translateWith(d, x, lang); if (t !== null) any = true; return t?.trim() ?? x; }); if (any) out = parts.join(' · '); }
  // Curated L() rows registered by page modules (e.g. a page whose text was rendered before its language was known).
  if (out === null && lang) out = curatedText(lang, core);
  if (out === null) return null;
  const lead = text.match(/^\s*/)?.[0] ?? '', trail = text.match(/\s*$/)?.[0] ?? '';
  return lead + out + trail;
}

async function load(lang: UiLang): Promise<Dict | null> {
  if (lang === 'fr') return null;
  if (cache[lang]) return cache[lang]!;
  const raw = (await LOADERS[lang]()).default;
  setStaticTranslations(lang, raw.exact);
  return (cache[lang] = compileDict(raw));
}

const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'] as const;
const ORIG = new WeakMap<Node, string>();
const MINE = new WeakMap<Node, string>();
const ORIG_ATTR = new WeakMap<Element, Record<string, string>>();
const MINE_ATTR = new WeakMap<Element, Record<string, string>>();
const SKIP = 'script,style,textarea,code,pre,[contenteditable="true"],[translate="no"],.notranslate';
let active: Dict | null = null;
let activeLang: UiLang | undefined;
let observer: MutationObserver | null = null;

const skipped = (el: Element | null) => !el || Boolean(el.closest(SKIP));
function doText(n: Text) {
  const cur = n.nodeValue ?? '';
  const src = MINE.get(n) === cur ? ORIG.get(n) ?? cur : cur;
  if (MINE.get(n) !== cur) ORIG.set(n, cur);
  const next = active && !skipped(n.parentElement) ? translateWith(active, src, activeLang) : null;
  const value = next ?? src;
  if (value !== cur) { MINE.set(n, value); n.nodeValue = value; } else if (next) MINE.set(n, value); else MINE.delete(n);
}
function doAttrs(el: Element) {
  // A textarea's typed value is never touched, but its placeholder / label attributes are translated.
  if (el.tagName === 'TEXTAREA' ? skipped(el.parentElement) : skipped(el)) return;
  const orig = ORIG_ATTR.get(el) ?? {}, mine = MINE_ATTR.get(el) ?? {};
  for (const a of ATTRS) {
    const cur = el.getAttribute(a); if (cur === null) continue;
    const src = mine[a] === cur ? orig[a] ?? cur : cur;
    if (mine[a] !== cur) orig[a] = cur;
    const value = (active && translateWith(active, src, activeLang)) ?? src;
    mine[a] = value; if (value !== cur) el.setAttribute(a, value);
  }
  ORIG_ATTR.set(el, orig); MINE_ATTR.set(el, mine);
}
function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) { doText(root as Text); return; }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  if (root.nodeType === Node.ELEMENT_NODE) doAttrs(root as Element);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = it.nextNode(); n; n = it.nextNode()) { if (n.nodeType === Node.TEXT_NODE) doText(n as Text); else doAttrs(n as Element); }
}

/** Public pages whose body text is translated only by this layer: their content stays hidden until translated (no French first). */
export const waitsForDomTranslation = (path: string) => /^\/(partenaires|osc|olivier-begro|cgu|cgv|mentions-legales|confidentialite|annuaire|whatsapp)(\/|$)/.test(path);
export const TR_WAIT_ATTR = 'data-tr-wait';
/** Safety net run with the page HTML: never keep the content hidden more than a moment, even if the dictionary fails to load. */
export const TR_WAIT_SCRIPT = `setTimeout(function(){document.documentElement.removeAttribute('${TR_WAIT_ATTR}')},2500)`;
const reveal = () => { try { document.documentElement.removeAttribute(TR_WAIT_ATTR); } catch { /* ignore */ } };

/** Applies the automatic interface translation for the chosen language to the whole document (portals included). */
export function useDomTranslation(lang: UiLang): void {
  useEffect(() => {
    let cancelled = false;
    void load(lang).then(d => {
      if (cancelled) return;
      active = d; activeLang = d ? lang : undefined;
      observer?.disconnect(); observer = null;
      walk(document.body);
      reveal();
      if (!d) return;
      observer = new MutationObserver(list => {
        for (const m of list) {
          if (m.type === 'characterData') doText(m.target as Text);
          else if (m.type === 'attributes') doAttrs(m.target as Element);
          else m.addedNodes.forEach(walk);
        }
      });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
    }).catch(() => { reveal(); /* dictionary unavailable: curated texts stay */ });
    return () => { cancelled = true; };
  }, [lang]);
}
