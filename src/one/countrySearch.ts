// Browser-safe country catalogue and search for every country picker (ISO 3166-1 alpha-2 codes).
// Instant, accent/case-insensitive, typo-tolerant search over fr/en/pt/es/ar names, ISO codes and dialling codes.
import { WORLD_ROWS } from './countryData';
import { COUNTRIES } from './countries';
import { DIAL_CODES } from './authOtp';
import type { UiLang } from './i18n';

export type PickerLang = UiLang;
export type WorldCountry = { code: string; dial: string; names: Record<PickerLang, string>; african: boolean; ohada: boolean; keys: string[]; compactKeys: string[]; tokens: string[] };
/** 'sankofa' = the 54 African countries the platform serves; 'world' = every ISO country (Africa first). */
export type CountryScope = 'sankofa' | 'world';

const LANGS: PickerLang[] = ['fr', 'en', 'pt', 'es', 'ar'];

/** Alternative spellings and common abbreviations (already normalised). */
const ALIASES: Record<string, string[]> = {
  CI: ['cote divoire', 'ivory coast', 'rci', 'costa de marfil', 'cote d ivoire', 'ساحل العاج'],
  CD: ['rdc', 'drc', 'rd congo', 'congo kinshasa', 'congo democratique', 'republique democratique du congo', 'zaire'],
  CG: ['congo brazzaville', 'congo brazza', 'republique du congo', 'congo'],
  CF: ['rca', 'centrafrique', 'car', 'republique centrafricaine'],
  GN: ['guinee conakry', 'guinea conakry'],
  GW: ['guinee bissau'], GQ: ['guinee equatoriale'], CV: ['cap vert', 'cabo verde'], ST: ['sao tome', 'sao tome et principe'],
  SZ: ['swaziland'], BF: ['burkina', 'haute volta'], ZA: ['rsa', 'afrique du sud'], EG: ['misr', 'egypte'], MA: ['marruecos'],
  US: ['usa', 'etats unis', 'etats unis d amerique', 'eua', 'eeuu', 'amerique', 'america'],
  GB: ['uk', 'royaume uni', 'angleterre', 'grande bretagne', 'england', 'great britain'],
  AE: ['emirats', 'uae', 'eau', 'dubai'], NL: ['hollande', 'holland', 'pays bas'], CH: ['suisse'], DE: ['allemagne'],
  KR: ['coree du sud', 'south korea'], KP: ['coree du nord', 'north korea'], MM: ['birmanie', 'burma'],
  CZ: ['tchequie', 'republique tcheque'], TR: ['turkiye', 'turquie'], SA: ['ksa', 'arabie'], RU: ['russie'], CN: ['chine'],
  PS: ['palestine'], VA: ['vatican'], MK: ['macedoine'], TL: ['timor oriental', 'east timor'],
};

/** Lower-case, no accents/diacritics (incl. Arabic harakat), unified Arabic letters, punctuation → spaces. */
export function normalizeCountryQuery(s: string): string {
  return (s ?? '').normalize('NFKD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss')
    .replace(/[’'`´‘"«»\-_.,;:()/&]+/g, ' ').replace(/\s+/g, ' ').trim();
}
const compact = (s: string) => s.replace(/ /g, '');

let cache: WorldCountry[] | null = null;
/** Every ISO country; names of the 54 platform countries use the curated French names. */
export function worldCountries(): WorldCountry[] {
  if (cache) return cache;
  const african = new Map<string, { name: string; ohada: boolean }>(COUNTRIES.map(c => [c.code, { name: c.name, ohada: c.ohada }]));
  cache = WORLD_ROWS.split('\n').map(line => {
    const [code = '', dial = '', fr = '', en = '', pt = '', es = '', ar = ''] = line.split('|');
    const a = african.get(code);
    const names = { fr: a?.name ?? fr, en, pt, es, ar } as Record<PickerLang, string>;
    const keys = [...new Set([...LANGS.map(l => names[l]), fr, ...(ALIASES[code] ?? [])].map(normalizeCountryQuery).filter(Boolean))];
    return { code, dial: DIAL_CODES[code] ?? dial, names, african: Boolean(a), ohada: Boolean(a?.ohada), keys, compactKeys: keys.map(compact), tokens: [...new Set(keys.flatMap(k => k.split(' ')))] };
  }).filter(c => /^[A-Z]{2}$/.test(c.code));
  return cache;
}

const byCode = () => new Map(worldCountries().map(c => [c.code, c]));
let codeMap: Map<string, WorldCountry> | null = null;
export function findCountry(code: string | null | undefined): WorldCountry | undefined {
  if (!code) return undefined;
  codeMap ??= byCode();
  return codeMap.get(code.toUpperCase());
}

/** Accepts legacy values (lower-case, spaces) and returns a valid ISO 3166-1 alpha-2 code, or ''. */
export function toIso2(value: string | null | undefined): string {
  const v = (value ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(v) && findCountry(v) ? v : '';
}

export function countryLabel(c: WorldCountry, lang: PickerLang): string {
  return c.names[lang] || c.names.fr;
}

/** OHADA states first (Côte d’Ivoire leading), then the rest of Africa, then the world. */
const PRIORITY = ['CI', 'SN', 'CM', 'BJ', 'TG', 'BF', 'ML', 'NE', 'GN', 'GA', 'CG', 'CD', 'TD', 'CF', 'GQ', 'GW', 'KM'];
export function priorityRank(c: WorldCountry): number {
  const i = PRIORITY.indexOf(c.code);
  return i >= 0 ? i : c.african ? 100 : 1000;
}
export const SUGGESTED = PRIORITY.slice(0, 8);

export function scopeCountries(scope: CountryScope): WorldCountry[] {
  const all = worldCountries();
  return scope === 'sankofa' ? all.filter(c => c.african) : all;
}

/** Optimal string alignment distance, bounded (stops early above `max`). */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v; if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length]![b.length]!;
}

/** Lower is better; null = no match. */
export function matchScore(c: WorldCountry, rawQuery: string): number | null {
  const raw = rawQuery.trim();
  if (!raw) return 0;
  const digits = raw.replace(/[\s()-]/g, '');
  if (/^(\+|00)?\d{1,4}$/.test(digits)) {
    const d = digits.replace(/^(\+|00)/, '');
    if (c.dial === d) return 0;
    return c.dial.startsWith(d) ? 2 : null;
  }
  const q = normalizeCountryQuery(raw);
  if (!q) return null;
  const cq = compact(q);
  if (cq.length === 2 && c.code.toLowerCase() === cq) return 0;
  let best: number | null = null;
  const take = (s: number) => { if (best === null || s < best) best = s; };
  const qTokens = q.split(' ');
  for (let k = 0; k < c.keys.length; k++) {
    const key = c.keys[k]!; const ck = c.compactKeys[k]!;
    if (ck === cq) { take(0.5); break; }
    if (ck.startsWith(cq)) take(1);
    else if (qTokens.every(t => key.split(' ').some(w => w.startsWith(t)))) take(1.5);
    else if (cq.length >= 3 && ck.includes(cq)) take(3);
  }
  if (best !== null) return best;
  if (cq.length < 4) return null;
  const allowed = cq.length >= 8 ? 2 : 1;
  for (const ck of c.compactKeys) {
    // Typo in what was typed so far: compare with the key's prefix of similar length, or with the whole key.
    for (const len of [cq.length - 1, cq.length, cq.length + 1]) {
      if (len < 3 || len > ck.length) continue;
      const dist = editDistance(cq, ck.slice(0, len), allowed);
      if (dist <= allowed) take(4 + dist);
    }
  }
  for (const t of c.tokens) if (t.length >= 4) { const dist = editDistance(cq, t, allowed); if (dist <= allowed) take(4.5 + dist); }
  return best;
}

/** Ranked results: best match, then Sankofa priority (Africa first), then alphabetical in the interface language. */
export function searchCountries(list: WorldCountry[], query: string, lang: PickerLang): WorldCountry[] {
  const collator = new Intl.Collator(lang, { sensitivity: 'base' });
  const scored: { c: WorldCountry; s: number }[] = [];
  for (const c of list) { const s = matchScore(c, query); if (s !== null) scored.push({ c, s }); }
  return scored.sort((a, b) => a.s - b.s || (query.trim() ? priorityRank(a.c) - priorityRank(b.c) : 0) || collator.compare(countryLabel(a.c, lang), countryLabel(b.c, lang))).map(x => x.c);
}

export function sortAlpha(list: WorldCountry[], lang: PickerLang): WorldCountry[] {
  const collator = new Intl.Collator(lang, { sensitivity: 'base' });
  return [...list].sort((a, b) => collator.compare(countryLabel(a, lang), countryLabel(b, lang)));
}

// ——— Remembered choices (per picker kind: residence, registration, phone…). Read only in effects/handlers. ———
const RECENT_MAX = 3;
const recentKey = (kind: string) => `sankofa.countryPicker.${kind}`;
export function readRecent(kind: string): string[] {
  try { const v = JSON.parse(localStorage.getItem(recentKey(kind)) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && Boolean(toIso2(x))).slice(0, RECENT_MAX) : []; } catch { return []; }
}
export function rememberCountry(kind: string, code: string): void {
  const iso = toIso2(code);
  if (!iso) return;
  try { localStorage.setItem(recentKey(kind), JSON.stringify([iso, ...readRecent(kind).filter(c => c !== iso)].slice(0, RECENT_MAX))); } catch { /* storage unavailable */ }
}
