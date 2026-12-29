// Browser-safe, deterministic WhatsApp conversation rules (no AI, no network).
// The 5-question path reuses the versioned web simulator rules so both channels give the same answer.
import { COUNTRIES } from './countries';
import { nationalFormOptions } from './countryForms';
import { QUESTIONS, RULESET_VERSION, simulate, type Answers } from './simulator';

export type BotStep = 'menu' | 'q_intent' | 'q_country' | 'q_activity' | 'q_team' | 'q_budget' | 'q_goal';
export type BotState = { step: BotStep; country: string | null; answers: Record<string, string> };
export type BotAction = 'none' | 'link' | 'track' | 'handoff' | 'optout' | 'optin' | 'ai' | 'pay' | 'pin' | 'census' | 'carnet' | 'sales';
/** `privateLog` : la réponse contient des chiffres privés ; elle part sur le téléphone mais n'est pas recopiée dans le journal. */
export type BotTurn = { state: BotState; replies: string[]; action: BotAction; linkCode?: string; pin?: string; privateLog?: boolean };

export const LINK_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const LINK_CODE_LENGTH = 8;
/** Cahier cybersécurité C08.01 : le code de liaison vaut 5 minutes, une seule fois. */
export const LINK_CODE_TTL_MS = 5 * 60 * 1000;
export const LINK_MAX_ATTEMPTS = 5;
export const LINK_LOCK_MS = 60 * 60 * 1000;

export const INITIAL_STATE: BotState = { step: 'menu', country: null, answers: {} };

const QUESTION_STEPS: { step: BotStep; id: (typeof QUESTIONS)[number]['id'] }[] = [
  { step: 'q_activity', id: 'activity' },
  { step: 'q_team', id: 'team' },
  { step: 'q_budget', id: 'budget' },
  { step: 'q_goal', id: 'goal' },
];

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`-]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

export function menuText(): string {
  return [
    '👋 Bonjour ! Ici l’assistant SANKOFA ONE (Legalis Africa). Ravi de te voir !',
    '👉 Envoie simplement le chiffre de ton choix :',
    '1 · Je crée mon entreprise',
    '2 · Suivre mon dossier',
    '3 · Parler à un conseiller',
    '🔕 Écris STOP si tu ne veux plus recevoir de messages.',
  ].join('\n');
}

export function parseCountry(input: string): string | null {
  const raw = input.trim();
  if (/^[A-Za-z]{2}$/.test(raw)) { const code = raw.toUpperCase(); return COUNTRIES.some(c => c.code === code) ? code : null; }
  const q = strip(raw);
  if (q.length < 3) return null;
  const exact = COUNTRIES.find(c => strip(c.name) === q);
  if (exact) return exact.code;
  const partial = COUNTRIES.filter(c => strip(c.name).startsWith(q));
  return partial.length === 1 ? partial[0]!.code : null;
}

/** A platform country named anywhere in a free-text question (« créer une SARL au Sénégal »), only when exactly one matches. */
export function countryMentioned(input: string): string | null {
  const q = ` ${strip(input).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ')} `;
  const hits = COUNTRIES.filter(c => { const n = strip(c.name).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); return n.length >= 4 && q.includes(` ${n} `); });
  return hits.length === 1 ? hits[0]!.code : null;
}

/** Platform country of a WhatsApp number from its calling code (digits only, no « + »); null when unknown or shared. */
export function countryFromWa(wa: string, dial: Record<string, string>): string | null {
  for (const len of [3, 2, 1]) { const code = dial[wa.slice(0, len)]; if (code && COUNTRIES.some(c => c.code === code)) return code; }
  return null;
}

export function parseLinkCode(input: string): string | null {
  const m = /^\s*(?:LIER|LINK)\s+([A-Za-z0-9]{8})\s*$/i.exec(input);
  if (!m) return null;
  const code = m[1]!.toUpperCase();
  return [...code].every(ch => LINK_CODE_ALPHABET.includes(ch)) ? code : null;
}

function questionText(index: number): string {
  const { id } = QUESTION_STEPS[index]!;
  const q = QUESTIONS.find(x => x.id === id)!;
  return [`Question ${index + 2}/5 — ${q.q}`, ...q.a.map(([, label], i) => `${i + 1} · ${label}`)].join('\n');
}

/** V5.1 § 9 — after « Formaliser », the same situation question as the web diagnostic. */
export const INTENT_ANSWERS = ['ALREADY_OPERATING', 'NEW_ACTIVITY', 'ALREADY_REGISTERED'] as const;
export const intentQuestion = () => ['As-tu déjà une activité ?', '1 · Oui, j’ai une activité', '2 · Non, je veux créer mon entreprise', '3 · Mon entreprise est déjà créée'].join('\n');

const countryQuestion = () => 'Question 1/5 — Dans quel pays veux-tu créer ton entreprise ? Écris son nom (ex. Sénégal) ou son code (ex. SN).';

/** Maps any of the 54 countries onto the simulator's country answer (CI/SN/BJ/TG, other OHADA, or none). */
export function simulatorCountry(code: string): string | null {
  if (['CI', 'SN', 'BJ', 'TG'].includes(code)) return code;
  return COUNTRIES.find(c => c.code === code)?.ohada ? 'OHADA' : null;
}

export function resultText(country: string, answers: Record<string, string>, publicUrl: string | null): string {
  const name = COUNTRIES.find(c => c.code === country)?.name ?? country;
  const link = publicUrl ? `\nContinue en ligne : ${publicUrl}/simulateur?country=${country}${answers['intent'] === 'ALREADY_OPERATING' ? '&intention=exerce' : ''}` : '';
  const simCountry = simulatorCountry(country);
  if (!simCountry) {
    const forms = nationalFormOptions(country) ?? [];
    const list = forms.length ? ` Formes prévues par le droit du pays : ${forms.map(f => f.label).join(' ; ')}.` : ' Les formes de société relèvent du droit national.';
    return `${name} n’applique pas le droit OHADA.${list} Un conseiller vérifie ton projet avant toute recommandation. Écris 3 pour lui parler.${link}\nÉcris MENU pour revenir au menu.`;
  }
  const r = simulate({ ...(answers as Answers), country: simCountry });
  return [
    `Forme conseillée pour ${name} : ${r.recommended}${r.alternative ? ` (autre choix : ${r.alternative})` : ''}.`,
    ...r.reasons.map(x => `• ${x}`),
    answers['intent'] === 'ALREADY_OPERATING' ? 'Tu exerces déjà : ce pré-diagnostic t’oriente vers la formalisation de ton activité ; il ne fixe pas seul ta situation légale.' : '',
    r.requiresHumanReview ? 'Un juriste vérifiera ce choix avant toute démarche.' : '',
    `Pré-diagnostic indicatif, non opposable, pas un conseil juridique (règles ${RULESET_VERSION}).`,
    link.trim(),
    'Écris MENU pour revenir au menu.',
  ].filter(Boolean).join('\n');
}

/** One conversation turn. Database-dependent actions (link, track, handoff) are returned for the server to perform. */
export function botTurn(prev: BotState, input: string, publicUrl: string | null = null): BotTurn {
  const text = input.trim().slice(0, 500);
  const word = strip(text);
  const state: BotState = { step: prev.step, country: prev.country, answers: { ...prev.answers } };
  if (word === 'stop' || word === 'arret' || word === 'desabonner') return { state: { ...INITIAL_STATE }, replies: ['C’est noté : tu ne recevras plus de messages de SANKOFA ONE. Écris START pour revenir.'], action: 'optout' };
  if (word === 'start' || word === 'menu' || word === 'bonjour' || word === 'salut' || word === 'hello' || word === 'aide' || word === '0') {
    return { state: { ...INITIAL_STATE, country: prev.country }, replies: [menuText()], action: word === 'start' ? 'optin' : 'none' };
  }
  const linkCode = parseLinkCode(text);
  if (linkCode) return { state, replies: [], action: 'link', linkCode };
  if (/^\s*(lier|link)\b/i.test(text)) return { state, replies: ['Code invalide. Ouvre SANKOFA ONE › Paramètres › WhatsApp, puis envoie : LIER suivi du code à 8 caractères.'], action: 'none' };

  if (state.step === 'menu') {
    if (word === '1') { state.step = 'q_intent'; state.country = null; state.answers = {}; return { state, replies: [intentQuestion()], action: 'none' }; }
    if (word === '2' || word === 'suivi') return { state, replies: [], action: 'track' };
    if (word === '3' || word === 'conseiller') return { state, replies: [], action: 'handoff' };
    return { state, replies: [menuText()], action: 'none' };
  }
  if (state.step === 'q_intent') {
    const n = Number(word);
    if (!Number.isInteger(n) || n < 1 || n > 3) return { state, replies: ['Réponds avec un chiffre de 1 à 3.\n' + intentQuestion()], action: 'none' };
    const intent = INTENT_ANSWERS[n - 1]!;
    if (intent === 'ALREADY_REGISTERED') {
      const link = publicUrl ? ` : ${publicUrl}/simulateur?intention=enregistree` : '';
      return { state: { ...INITIAL_STATE }, replies: [`Ajoute ton entreprise dans ton espace SANKOFA ONE${link}. L’équipe vérifie ton RCCM ou ton certificat avant de confirmer ton entreprise. Ne m’envoie pas ta pièce ici.\nÉcris MENU pour revenir au menu.`], action: 'none' };
    }
    state.answers = { intent }; state.step = 'q_country';
    return { state, replies: [countryQuestion()], action: 'none' };
  }
  if (word === '3' && state.step === 'q_country') return { state: { ...INITIAL_STATE }, replies: [], action: 'handoff' };
  if (state.step === 'q_country') {
    // « En Côte d’Ivoire. » or « au Sénégal » must not loop on the same question.
    const code = parseCountry(text) ?? countryMentioned(text);
    if (!code) return { state, replies: ['Je n’ai pas reconnu ce pays. ' + countryQuestion()], action: 'none' };
    state.country = code; state.step = 'q_activity';
    return { state, replies: [questionText(0)], action: 'none' };
  }
  const index = QUESTION_STEPS.findIndex(q => q.step === state.step);
  if (index < 0) return { state: { ...INITIAL_STATE, country: prev.country }, replies: [menuText()], action: 'none' };
  const q = QUESTIONS.find(x => x.id === QUESTION_STEPS[index]!.id)!;
  const n = Number(word);
  if (!Number.isInteger(n) || n < 1 || n > q.a.length) return { state, replies: [`Réponds avec un chiffre de 1 à ${q.a.length}.\n${questionText(index)}`], action: 'none' };
  state.answers[q.id] = q.a[n - 1]![0];
  if (index + 1 < QUESTION_STEPS.length) { state.step = QUESTION_STEPS[index + 1]!.step; return { state, replies: [questionText(index + 1)], action: 'none' }; }
  const country = state.country ?? 'CI';
  return { state: { step: 'menu', country, answers: state.answers }, replies: [resultText(country, state.answers, publicUrl)], action: 'none' };
}

export function normalizeState(raw: { step?: unknown; country?: unknown; answers?: unknown } | null | undefined): BotState {
  const steps: BotStep[] = ['menu', 'q_intent', 'q_country', 'q_activity', 'q_team', 'q_budget', 'q_goal'];
  const step = steps.includes(raw?.step as BotStep) ? raw!.step as BotStep : 'menu';
  const country = typeof raw?.country === 'string' && COUNTRIES.some(c => c.code === raw.country) ? raw.country : null;
  const answers: Record<string, string> = {};
  if (raw?.answers && typeof raw.answers === 'object') for (const [k, v] of Object.entries(raw.answers as Record<string, unknown>)) if (typeof v === 'string' && (v.length <= 20 || (['_recent', '_tx'].includes(k) && v.length <= 4000) || (k === '_waDraft' && v.length <= 64000) || (['_waCarnet', '_waSales'].includes(k) && v.length <= 4000))) answers[k] = v;
  return { step, country, answers };
}

export const maskWa = (wa: string) => (wa.length > 4 ? `•••• ${wa.slice(-4)}` : '••••');

export function trackingText(items: { name: string; status: string }[]): string {
  if (!items.length) return 'Aucun dossier n’est encore rattaché à ton compte. Écris 1 pour commencer.';
  const label: Record<string, string> = { DRAFT: 'brouillon', PENDING: 'en préparation', IN_REVIEW: 'en revue', ACTIVE: 'actif', REGISTERED: 'immatriculé' };
  return ['Tes dossiers :', ...items.slice(0, 5).map(i => `• ${i.name.slice(0, 60)} — ${label[i.status] ?? i.status.toLowerCase()}`), 'Le détail et les documents sont dans ton espace SANKOFA ONE.'].join('\n');
}
