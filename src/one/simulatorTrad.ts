// Simulateur dans une langue traditionnelle : règles pures, partagées par l'écran, le serveur et les tests.
// Le résultat reste celui du simulateur déterministe (simulator.ts) : la langue ne change que l'affichage.
// Écrit/voix SANS IA = phrases enregistrées et validées par un locuteur (bibliothèque des voix natives, même texte français).
// Écrit AVEC IA = traduction pilote d'une liste fixe de textes, jamais relue ; voix AVEC IA = seulement un moteur autorisé.
import { COUNTRY_LANGUAGES, INTERNATIONAL_LANGS, LEGAL_FORMS, QUESTIONS, simulate, type Answers } from './simulator';
import { INTENTS, PARTIAL_OPTIONS, SINCE_OPTIONS } from './intake';

export const SIM_TRAD_VERSION = 'SIM-TRAD-2026-11-23';

/** Traditional languages offered by the simulator for a country (never a modern interface language). */
export const simTradLangs = (country: string): string[] => (COUNTRY_LANGUAGES[country] ?? []).filter(l => !INTERNATIONAL_LANGS.includes(l));
/** Every traditional language the server accepts for a simulator translation (fixed list, no free language code). */
export const ALL_SIM_TRAD_LANGS: string[] = [...new Set(Object.keys(COUNTRY_LANGUAGES).flatMap(simTradLangs))].sort();
export const isSimTradLang = (l: unknown): l is string => typeof l === 'string' && ALL_SIM_TRAD_LANGS.includes(l);

/** Simulator screen labels shown in the traditional language. */
export const SIM_TRAD_UI = ['Aujourd’hui, tu veux…', 'Choisis ta situation. Pas besoin de papiers ni de payer.', 'Depuis quand as-tu ton activité ?', 'As-tu déjà un document officiel ?', 'Notre conseil', 'Pourquoi ce choix', 'Étapes', 'Je crée mon entreprise', 'Conseil, pas une décision officielle'] as const;

/** Every reason and step the deterministic simulator can show (all answer combinations). */
function resultTexts(): string[] {
  const out = new Set<string>();
  const ids = QUESTIONS.map(q => q.id);
  const walk = (i: number, a: Answers) => {
    if (i === ids.length) { const r = simulate(a); r.reasons.forEach(x => out.add(x)); r.steps.forEach(x => out.add(x)); return; }
    const q = QUESTIONS[i]!;
    for (const [code] of q.a) walk(i + 1, { ...a, [ids[i]!]: code });
  };
  walk(0, {});
  return [...out];
}

/** The fixed French texts the server may translate: questions, answers, starting choices, legal forms, result. */
export function simTradSource(): string[] {
  const s = new Set<string>(SIM_TRAD_UI);
  for (const i of INTENTS) { s.add(i.title); s.add(i.text); }
  for (const [, l] of [...SINCE_OPTIONS, ...PARTIAL_OPTIONS]) s.add(l);
  for (const q of QUESTIONS) { s.add(q.q); if (q.id !== 'country') for (const [, l] of q.a) s.add(l); }
  for (const f of LEGAL_FORMS) { s.add(f.name); s.add(f.who); }
  for (const t of resultTexts()) s.add(t);
  return [...s];
}

/** Comparison form of a text: lower case, no accents, no punctuation, single spaces. */
export const normalizeSpoken = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Validated recording whose French translation is exactly this text (same meaning, checked by a native speaker). */
export function validatedFor<P extends { translationFr: string }>(phrases: readonly P[], fr: string): P | undefined {
  const k = normalizeSpoken(fr);
  return k ? phrases.find(p => normalizeSpoken(p.translationFr) === k) : undefined;
}

/**
 * Spoken answer → the option it names, by word overlap with the option's texts (traditional and modern).
 * Deterministic: no AI. Returns null when no option clearly wins; the person always confirms by touching it.
 */
export function matchSpoken(said: string, options: readonly { code: string; texts: readonly string[] }[]): string | null {
  const words = new Set(normalizeSpoken(said).split(' ').filter(w => w.length > 1));
  if (!words.size) return null;
  const scored = options.map(o => {
    let best = 0;
    for (const t of o.texts) {
      const tw = [...new Set(normalizeSpoken(t).split(' ').filter(w => w.length > 1))];
      if (!tw.length) continue;
      const hit = tw.filter(w => words.has(w)).length;
      best = Math.max(best, hit / tw.length);
    }
    return { code: o.code, best };
  }).sort((a, b) => b.best - a.best);
  const [first, second] = scored;
  if (!first || first.best < 0.5) return null;
  if (second && second.best >= first.best) return null;
  return first.code;
}
