// Automatic legal & tax watch (54 countries + OHADA): browser-safe, deterministic rules.
// Collection reads only official government websites; Sankofa One IA sorts and summarises; these rules decide
// what may be sent, to whom, and how it is worded. No human step, but nothing leaves without passing every check.
import { COUNTRIES, NATIONAL_FORMALIZATION } from './countries';
import { officialLang } from './simulator';

export const WATCH_RULES_VERSION = 'VEILLE-2026-11-14';
export type WatchScope = string; // ISO 3166-1 alpha-2 or 'OHADA'
export type WatchCategory = 'fiscal' | 'juridique' | 'social' | 'douane' | 'autre';
export const WATCH_CATEGORIES: readonly WatchCategory[] = ['fiscal', 'juridique', 'social', 'douane', 'autre'];
export const MIN_CONFIDENCE = 0.7;
export const MAX_AGE_DAYS = 45;

/** Government domain suffixes per country (official websites only). */
const GOV: Record<string, string[]> = {
  DZ: ['gov.dz'], AO: ['gov.ao'], BJ: ['gouv.bj'], BW: ['gov.bw'], BF: ['gov.bf'], BI: ['gov.bi'], CV: ['gov.cv'], CM: ['gov.cm'],
  CF: ['gouv.cf'], TD: ['gouv.td'], KM: ['gouv.km'], CG: ['gouv.cg'], CD: ['gouv.cd'], DJ: ['gouv.dj'], EG: ['gov.eg'], GQ: ['gob.gq', 'gov.gq'],
  ER: ['gov.er'], SZ: ['gov.sz'], ET: ['gov.et'], GA: ['gouv.ga'], GM: ['gov.gm'], GH: ['gov.gh'], GN: ['gov.gn'], GW: ['gov.gw'],
  CI: ['gouv.ci'], KE: ['go.ke'], LS: ['gov.ls'], LR: ['gov.lr'], LY: ['gov.ly'], MG: ['gov.mg'], MW: ['gov.mw'], ML: ['gouv.ml', 'gov.ml'],
  MR: ['gov.mr'], MU: ['govmu.org'], MA: ['gov.ma'], MZ: ['gov.mz'], NA: ['gov.na'], NE: ['gouv.ne'], NG: ['gov.ng'], RW: ['gov.rw'],
  ST: ['gov.st'], SN: ['gouv.sn'], SC: ['gov.sc'], SL: ['gov.sl'], SO: ['gov.so'], ZA: ['gov.za'], SS: ['gov.ss'], SD: ['gov.sd'],
  TZ: ['go.tz'], TG: ['gouv.tg'], TN: ['gov.tn'], UG: ['go.ug'], ZM: ['gov.zm'], ZW: ['gov.zw'],
};
/** Official bodies that do not use the government suffix (revenue authorities, OHADA). */
const EXTRA_HOSTS: Record<string, string[]> = {
  OHADA: ['ohada.org', 'ohada.com'], CM: ['impots.cm'], GA: ['dgi.ga'], BI: ['obr.bi'], MU: ['mra.mu'], GM: ['gra.gm'], RW: ['rra.gov.rw'],
  UG: ['ura.go.ug'], KE: ['kra.go.ke'], TZ: ['tra.go.tz'], ZA: ['sars.gov.za'], ZM: ['zra.org.zm'], ZW: ['zimra.co.zw'], MW: ['mra.mw'],
  LS: ['rsl.org.ls'], BW: ['burs.org.bw'], NA: ['namra.org.na'], SZ: ['sra.org.sz'], LR: ['lra.gov.lr'], SL: ['nra.gov.sl'], GH: ['gra.gov.gh'], NG: ['firs.gov.ng'],
};

export const watchScopes = (): WatchScope[] => ['OHADA', ...COUNTRIES.map(c => c.code)];
export const scopeName = (scope: WatchScope) => scope === 'OHADA' ? 'OHADA' : COUNTRIES.find(c => c.code === scope)?.name ?? scope;
export const scopeLang = (scope: WatchScope) => scope === 'OHADA' ? 'fr' : officialLang(scope);

const hostOf = (url: string) => { try { const u = new URL(url); return u.protocol === 'https:' || u.protocol === 'http:' ? u.hostname.toLowerCase().replace(/^www\./, '') : ''; } catch { return ''; } };
const endsWith = (host: string, suffix: string) => host === suffix || host.endsWith(`.${suffix}`);

/** Official hosts accepted for a scope: government suffixes, listed authorities and the national creation portal. */
export function officialSuffixes(scope: WatchScope): string[] {
  const portal = scope === 'OHADA' ? '' : hostOf(NATIONAL_FORMALIZATION[scope]?.source ?? '');
  return [...(GOV[scope] ?? []), ...(EXTRA_HOSTS[scope] ?? []), ...(portal ? [portal] : [])];
}
export function isOfficialUrl(scope: WatchScope, url: string): boolean {
  const host = hostOf(url);
  return Boolean(host) && officialSuffixes(scope).some(s => endsWith(host, s));
}

/** Stable key of a publication (protocol, www, fragment and tracking parameters ignored). */
export function normalizeUrl(url: string): string {
  const u = new URL(url);
  u.hash = '';
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(k)) u.searchParams.delete(k);
  return `${u.hostname.toLowerCase().replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}${u.search}`;
}
export const hostName = hostOf;

/** Search queries per official language, restricted to official websites. */
const TERMS: Record<string, string[]> = {
  fr: ['impôts communiqué', 'décret entreprises'], en: ['tax notice', 'regulations companies'], pt: ['impostos comunicado', 'decreto empresas'],
  es: ['impuestos comunicado', 'decreto empresas'], ar: ['ضرائب بلاغ', 'مرسوم الشركات'],
};
export function searchQueries(scope: WatchScope): string[] {
  const terms = scope === 'OHADA' ? ['acte uniforme', 'actualités journal officiel'] : TERMS[scopeLang(scope)] ?? TERMS['fr']!;
  const sites = officialSuffixes(scope).slice(0, 2);
  return sites.flatMap(site => terms.map(t => `site:${site} ${t}`)).slice(0, 3);
}

/** Next scope to collect: never checked first, then the oldest check. */
export function nextScope(lastCollected: Record<string, string | null | undefined>, scopes = watchScopes()): WatchScope {
  return [...scopes].sort((a, b) => (lastCollected[a] ?? '').localeCompare(lastCollected[b] ?? '') || scopes.indexOf(a) - scopes.indexOf(b))[0]!;
}

/** Reads the AI triage answer: indexes of the results worth reading in full (unknown indexes dropped). */
export function parseTriage(raw: unknown, count: number): number[] {
  try { const m = String(raw ?? '').match(/\{[\s\S]*\}/); const o = m ? JSON.parse(m[0]) : {}; const keep = Array.isArray(o.keep) ? o.keep : [];
    return [...new Set(keep.map(Number).filter((n: number) => Number.isInteger(n) && n >= 0 && n < count))] as number[]; } catch { return []; }
}

export interface AiDecision { relevant: boolean; confidence: number; category: WatchCategory; title: string; summaryFr: string; summaryLocal: string; actionFr: string; actionLocal: string; legalForms: string[]; publishedOn: string | null; reason: string }

const VERDICT = /\b(certifi[ée]e?s?|garanti[es]?|conforme à 100|validé par l['’]état|homologu[ée]e?s?)\b/gi;
const clip = (s: unknown, n: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const VALID_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parses and bounds the AI answer; anything malformed becomes a non-relevant decision. */
export function parseDecision(raw: unknown, knownForms: string[]): AiDecision {
  let o: Record<string, unknown> = {};
  try { const text = String(raw ?? ''); const m = text.match(/\{[\s\S]*\}/); o = m ? JSON.parse(m[0]) : {}; } catch { o = {}; }
  const conf = Number(o['confidence']);
  const cat = String(o['category'] ?? 'autre') as WatchCategory;
  const forms = Array.isArray(o['legalForms']) ? (o['legalForms'] as unknown[]).map(String).filter(f => knownForms.includes(f)) : [];
  const date = String(o['publishedOn'] ?? '');
  return {
    relevant: o['relevant'] === true,
    confidence: Number.isFinite(conf) ? Math.min(1, Math.max(0, conf)) : 0,
    category: WATCH_CATEGORIES.includes(cat) ? cat : 'autre',
    title: clip(o['title'], 140).replace(VERDICT, ''),
    summaryFr: clip(o['summaryFr'], 700).replace(VERDICT, ''),
    summaryLocal: clip(o['summaryLocal'], 700).replace(VERDICT, ''),
    actionFr: clip(o['actionFr'], 300).replace(VERDICT, ''),
    actionLocal: clip(o['actionLocal'], 300).replace(VERDICT, ''),
    legalForms: [...new Set(forms)],
    publishedOn: VALID_DATE.test(date) ? date : null,
    reason: clip(o['reason'], 300),
  };
}

/** The AI frames, these rules decide: official source, relevant, confident, recent, complete and localised. */
export function sendDecision(scope: WatchScope, url: string, d: AiDecision, today = new Date()): { send: boolean; reason: string } {
  if (!isOfficialUrl(scope, url)) return { send: false, reason: 'Source non officielle' };
  if (!d.relevant) return { send: false, reason: d.reason || 'Sans effet pour les entreprises' };
  if (d.confidence < MIN_CONFIDENCE) return { send: false, reason: 'Confiance de l’IA insuffisante' };
  if (d.title.length < 8 || d.summaryFr.length < 40) return { send: false, reason: 'Résumé incomplet' };
  if (scopeLang(scope) !== 'fr' && d.summaryLocal.length < 30) return { send: false, reason: 'Traduction manquante' };
  if (d.publishedOn) {
    const age = (today.getTime() - Date.parse(`${d.publishedOn}T00:00:00Z`)) / 86_400_000;
    if (age > MAX_AGE_DAYS) return { send: false, reason: 'Publication trop ancienne' };
    if (age < -2) return { send: false, reason: 'Date incohérente' };
  }
  return { send: true, reason: 'Source officielle, pertinente et récente' };
}

/** Which companies receive an item: same country (every OHADA state for OHADA items) and, when the AI named forms, those forms only. */
export function concerns(item: { country: WatchScope; legalForms: string[] }, business: { country: string; legalForm: string }): boolean {
  const country = item.country === 'OHADA' ? Boolean(COUNTRIES.find(c => c.code === business.country)?.ohada) : item.country === business.country;
  return country && (item.legalForms.length === 0 || item.legalForms.includes(business.legalForm));
}
export function scopesForBusiness(country: string): WatchScope[] {
  return COUNTRIES.find(c => c.code === country)?.ohada ? [country, 'OHADA'] : [country];
}

export const WATCH_NOTICE = 'Information de veille préparée automatiquement par Sankofa One IA à partir d’un site officiel. Ce n’est pas un conseil juridique : lis le texte officiel avant d’agir.';
