// PNRI (CI only): auto-recensement du secteur informel, browser-safe and deterministic.
// Same orientation rules as the GUDE-PME census (desk/census.ts): a proposal, never a legal status.
import { PATHS_FOR, PATH_LABELS, regulatedTrade, type OrientationPath } from './desk/census';

export const SELF_CENSUS_INFO_VERSION = 'pnri-self-census-info-2026-12';
export const INCOME_BANDS = [
  { id: 'LT50', label: 'Moins de 50 000 FCFA par mois' },
  { id: 'B50_150', label: 'De 50 000 à 150 000 FCFA par mois' },
  { id: 'B150_500', label: 'De 150 000 à 500 000 FCFA par mois' },
  { id: 'GT500', label: 'Plus de 500 000 FCFA par mois' },
] as const;
export type IncomeBand = (typeof INCOME_BANDS)[number]['id'];
export const SINCE_CHOICES = [
  { id: 'LT1', label: 'Moins d’un an' }, { id: 'Y1_3', label: 'De 1 à 3 ans' }, { id: 'GT3', label: 'Plus de 3 ans' },
] as const;
export type Since = (typeof SINCE_CHOICES)[number]['id'];

export type SelfCensusInput = {
  firstName: string; activity: string; commune: string; since: Since; income: IncomeBand; helpers: number; hasIdCard: boolean;
  consentInfo: boolean; consentReminders: boolean; consentShare: boolean;
};
export type SelfCensusOrientation = { paths: OrientationPath[]; labels: string[]; regulated: boolean; note: string };

const str = (v: unknown) => (typeof v === 'string' ? v : '').replace(/[<>*_~`]/g, '').replace(/\s+/g, ' ').trim();

/** Normalizes untrusted input (web form, WhatsApp state) into a SelfCensusInput; invalid values stay invalid for selfCensusError. */
export function normalizeSelfCensus(o: Record<string, unknown>): SelfCensusInput {
  const helpers = Number(o['helpers']);
  return {
    firstName: str(o['firstName']).slice(0, 40), activity: str(o['activity']).slice(0, 80), commune: str(o['commune']).slice(0, 60),
    since: o['since'] as Since, income: o['income'] as IncomeBand,
    helpers: Number.isFinite(helpers) ? Math.floor(helpers) : -1, hasIdCard: o['hasIdCard'] === true,
    consentInfo: o['consentInfo'] === true, consentReminders: o['consentReminders'] === true, consentShare: o['consentShare'] === true,
  };
}

export function selfCensusError(v: SelfCensusInput): string {
  if (v.firstName.length < 2) return 'Écris ton prénom.';
  if (v.activity.length < 2) return 'Décris ton activité en quelques mots.';
  if (v.commune.length < 2) return 'Écris ta ville ou ta commune.';
  if (!SINCE_CHOICES.some(c => c.id === v.since)) return 'Dis depuis quand tu exerces.';
  if (!INCOME_BANDS.some(c => c.id === v.income)) return 'Choisis ce que tu gagnes à peu près chaque mois.';
  if (!(v.helpers >= 0 && v.helpers <= 500)) return 'Indique combien de personnes t’aident (0 si tu es seul).';
  if (!v.consentInfo) return 'Confirme que tu acceptes que ces informations soient notées pour t’orienter.';
  return '';
}

/** Deterministic orientation for an existing informal activity (proposal only). */
export function orientSelfCensus(v: SelfCensusInput): SelfCensusOrientation {
  const regulated = regulatedTrade(v.activity, '');
  let paths: OrientationPath[] = [...PATHS_FOR.INFORMAL];
  const small = (v.income === 'LT50' || v.income === 'B50_150') && v.helpers <= 2;
  if (small) paths = ['ENTREPRENANT', ...paths];
  if (regulated) paths = ['AUTHORITY', ...paths.filter(p => p !== 'AUTHORITY')];
  paths = [...new Set(paths)];
  const note = regulated ? 'Ton métier demande souvent un agrément : vérifie-le auprès de l’autorité compétente avant de créer.'
    : !v.hasIdCard ? 'Prépare ta CNI : c’est la seule pièce obligatoire pour créer ton entreprise.'
    : small ? 'Le statut d’entreprenant est gratuit sur e-Entreprenant ; tu pourras créer une entreprise plus tard.'
    : 'Tu peux préparer ton dossier de création ici ; l’équipe le vérifie avant tout dépôt.';
  return { paths, labels: paths.map(p => PATH_LABELS[p]), regulated, note };
}

/** Automatic follow-up: at most 3 reminders, 7, 21 and 45 days after the census, only with a clear yes. */
export const REMINDER_DAYS = [7, 21, 45] as const;
export function reminderDue(row: { consentReminders: boolean; status: string; createdAt: string; remindersSent: number }, now: Date): boolean {
  if (!row.consentReminders || row.status !== 'SELF_DECLARED') return false;
  const day = REMINDER_DAYS[row.remindersSent];
  if (day === undefined) return false;
  return now.getTime() - new Date(row.createdAt).getTime() >= day * 86_400_000;
}

// ---------- WhatsApp sub-flow (inside the PNRI chat) ----------
export type WaCensus = { i: number; values: Record<string, unknown> };
const YES = /^(1|OUI|YES|O)$/, NO = /^(2|NON|NO|N)$/;
export const WA_CENSUS_QUESTIONS = [
  'Depuis quand exerces-tu ?\n1 · Moins d’un an\n2 · De 1 à 3 ans\n3 · Plus de 3 ans',
  'Combien gagnes-tu à peu près par mois ?\n1 · Moins de 50 000 FCFA\n2 · 50 000 à 150 000\n3 · 150 000 à 500 000\n4 · Plus de 500 000',
  'Combien de personnes t’aident dans ton activité ? (0 si tu es seul)',
  'As-tu une CNI valide ? 1 · Oui  2 · Non',
  'Tes réponses servent seulement à t’orienter vers la bonne démarche et à compter les activités informelles (chiffres globaux). Tu es d’accord ? 1 · Oui  2 · Non',
  'Veux-tu recevoir jusqu’à 3 rappels pour avancer ? 1 · Oui  2 · Non',
  'Acceptes-tu que le guichet GUDE-PME voie ta fiche pour t’aider ? 1 · Oui  2 · Non',
] as const;

/** One answer of the WhatsApp census. Returns the next question, an error, a refusal (done=false, cancelled) or a complete input. */
export function waCensusAnswer(c: WaCensus, input: string): { census: WaCensus | null; reply: string; done?: SelfCensusInput } {
  const w = input.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const v = c.values;
  const yn = () => (YES.test(w) ? true : NO.test(w) ? false : null);
  switch (c.i) {
    case 0: { const m = { '1': 'LT1', '2': 'Y1_3', '3': 'GT3' }[w]; if (!m) return { census: c, reply: 'Réponds 1, 2 ou 3.' }; v['since'] = m; break; }
    case 1: { const m = { '1': 'LT50', '2': 'B50_150', '3': 'B150_500', '4': 'GT500' }[w]; if (!m) return { census: c, reply: 'Réponds 1, 2, 3 ou 4.' }; v['income'] = m; break; }
    case 2: { const n = Number(w.replace(/[^\d]/g, '')); if (!/\d/.test(w) || n > 500) return { census: c, reply: 'Écris seulement un nombre (0 si tu es seul).' }; v['helpers'] = n; break; }
    default: {
      const b = yn(); if (b === null) return { census: c, reply: 'Réponds 1 (oui) ou 2 (non).' };
      const key = ['hasIdCard', 'consentInfo', 'consentReminders', 'consentShare'][c.i - 3]!;
      if (key === 'consentInfo' && !b) return { census: null, reply: 'D’accord, rien n’est enregistré. Tu peux continuer le parcours (SUIVANT).' };
      v[key] = b;
    }
  }
  const next = { i: c.i + 1, values: v };
  if (next.i < WA_CENSUS_QUESTIONS.length) return { census: next, reply: WA_CENSUS_QUESTIONS[next.i]! };
  const input2 = normalizeSelfCensus(v);
  const err = selfCensusError(input2);
  if (err) return { census: null, reply: `${err} Écris RECENSER pour recommencer.` };
  const o = orientSelfCensus(input2);
  return { census: null, done: input2, reply: `Ton activité est recensée ✅ (auto-déclaration, ce n’est pas une immatriculation).\nChemin proposé : ${o.labels[0]}.\n${o.note}\n\nSUIVANT pour continuer le parcours.` };
}
