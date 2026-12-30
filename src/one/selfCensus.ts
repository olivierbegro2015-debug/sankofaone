// PNRI (CI only): auto-recensement du secteur informel, browser-safe and deterministic.
// Same orientation rules as the GUDE-PME census (desk/census.ts): a proposal, never a legal status.
import { PATHS_FOR, PATH_LABELS, regulatedTrade, type OrientationPath } from './desk/census';

export const SELF_CENSUS_INFO_VERSION = 'pnri-self-census-info-2026-12';
export const INCOME_BANDS = [
  { id: 'LT50', label: 'Moins de 50 000 FCFA par mois' },
  { id: 'B50_150', label: 'De 50 000 à 150 000 FCFA par mois' },
  { id: 'B150_500', label: 'De 150 000 à 500 000 FCFA par mois' },
  { id: 'GT500', label: 'Plus de 500 000 FCFA par mois' },
  { id: 'UNKNOWN', label: 'Je ne sais pas' },
] as const;
export type IncomeBand = (typeof INCOME_BANDS)[number]['id'];
export const SINCE_CHOICES = [
  { id: 'LT1', label: 'Moins d’un an' }, { id: 'Y1_3', label: 'De 1 à 3 ans' }, { id: 'GT3', label: 'Plus de 3 ans' },
  { id: 'UNKNOWN', label: 'Je ne sais pas' },
] as const;
/** « Je ne sais pas » : réponse acceptée, jamais devinée ; elle demande une précision avec un conseiller. */
export const UNKNOWN_ANSWER = 'UNKNOWN';
export type Since = (typeof SINCE_CHOICES)[number]['id'];
export const SEX_CHOICES = [{ id: 'FEMALE', label: 'Femme' }, { id: 'MALE', label: 'Homme' }, { id: 'OTHER', label: 'Autre' }] as const;
export const AGE_BANDS = [
  { id: 'LT18', label: 'Moins de 18 ans' }, { id: 'A18_24', label: '18 à 24 ans' },
  { id: 'A25_34', label: '25 à 34 ans' }, { id: 'A35_44', label: '35 à 44 ans' },
  { id: 'A45_59', label: '45 à 59 ans' }, { id: 'A60_PLUS', label: '60 ans et plus' },
] as const;
export const DEMOGRAPHICS_CONSENT_TEXT = 'J’accepte que mon sexe et ma tranche d’âge soient enregistrés uniquement pour les statistiques par groupe du guichet. Je peux ne pas répondre ou retirer mon accord ici, sans changer mon accompagnement.';

/** Only consented categories; no individual demographic answers in desk responses. */
export function censusDemographics(rows: { consent_demographics: boolean; sex: string | null; age_band: string | null }[]) {
  const agreed = rows.filter(r => r.consent_demographics === true);
  const bySex: [string, number][] = SEX_CHOICES.map(c => [c.label, agreed.filter(r => r.sex === c.id).length]);
  const byAge: [string, number][] = AGE_BANDS.map(c => [c.label, agreed.filter(r => r.age_band === c.id).length]);
  return { consented: agreed.length, bySex, byAge,
    sexUnanswered: rows.length - bySex.reduce((n, [, v]) => n + v, 0),
    ageUnanswered: rows.length - byAge.reduce((n, [, v]) => n + v, 0) };
}

export type SelfCensusInput = {
  firstName: string; activity: string; commune: string; since: Since; income: IncomeBand; helpers: number | typeof UNKNOWN_ANSWER; hasIdCard: boolean | typeof UNKNOWN_ANSWER;
  consentInfo: boolean; consentReminders: boolean; consentShare: boolean;
  consentDemographics: boolean; sex: string; ageBand: string;
  /** Accord séparé pour être rappelé ; n’existe qu’avec l’accord de partage. Sur WhatsApp le numéro est celui de la conversation. */
  consentCallback: boolean; callbackPhone: string;
};
export type SelfCensusOrientation = { paths: OrientationPath[]; labels: string[]; regulated: boolean; note: string; toClarify: boolean };

const str = (v: unknown) => (typeof v === 'string' ? v : '').replace(/[<>*_~`]/g, '').replace(/\s+/g, ' ').trim();
const category = (v: unknown) => typeof v === 'string' ? v.trim() : '';

const phone = (v: unknown) => { const t = typeof v === 'string' ? v.trim() : ''; return (t.startsWith('+') ? '+' : '') + t.replace(/\D/g, '').slice(0, 15); };
export const CALLBACK_CONSENT_TEXT = 'J’accepte d’être rappelé à ce numéro par un conseiller du guichet.';
export const CALLBACK_PHONE_ERROR = 'Écris le numéro où te rappeler (8 à 15 chiffres).';
/** The number the desk may call: only with the separate yes; the typed number, else the WhatsApp number of the conversation. */
export function callbackContact(v: Pick<SelfCensusInput, 'consentCallback' | 'callbackPhone'>, waId: string | null): string | null {
  if (!v.consentCallback) return null;
  const n = v.callbackPhone || (waId ? phone(waId.startsWith('+') ? waId : `+${waId}`) : '');
  return n.replace(/\D/g, '').length >= 8 ? n : null;
}

/** Normalizes untrusted input (web form, WhatsApp state) into a SelfCensusInput; invalid values stay invalid for selfCensusError. */
export function normalizeSelfCensus(o: Record<string, unknown>): SelfCensusInput {
  const helpers = Number(o['helpers']);
  return {
    firstName: str(o['firstName']).slice(0, 40), activity: str(o['activity']).slice(0, 80), commune: str(o['commune']).slice(0, 60),
    since: o['since'] as Since, income: o['income'] as IncomeBand,
    helpers: o['helpers'] === UNKNOWN_ANSWER ? UNKNOWN_ANSWER : Number.isFinite(helpers) ? Math.floor(helpers) : -1,
    hasIdCard: o['hasIdCard'] === UNKNOWN_ANSWER ? UNKNOWN_ANSWER : o['hasIdCard'] === true,
    consentInfo: o['consentInfo'] === true, consentReminders: o['consentReminders'] === true, consentShare: o['consentShare'] === true,
    consentDemographics: o['consentDemographics'] === true,
    sex: o['consentDemographics'] === true ? category(o['sex']) : '',
    ageBand: o['consentDemographics'] === true ? category(o['ageBand']) : '',
    consentCallback: o['consentShare'] === true && o['consentCallback'] === true,
    callbackPhone: o['consentShare'] === true && o['consentCallback'] === true ? phone(o['callbackPhone']) : '',
  };
}

export function selfCensusError(v: SelfCensusInput): string {
  if (v.firstName.length < 2) return 'Écris ton prénom.';
  if (v.activity.length < 2) return 'Décris ton activité en quelques mots.';
  if (v.commune.length < 2) return 'Écris ta ville ou ta commune.';
  if (!SINCE_CHOICES.some(c => c.id === v.since)) return 'Dis depuis quand tu exerces.';
  if (!INCOME_BANDS.some(c => c.id === v.income)) return 'Choisis ce que tu gagnes à peu près chaque mois.';
  if (v.helpers !== UNKNOWN_ANSWER && !(v.helpers >= 0 && v.helpers <= 500)) return 'Indique combien de personnes t’aident (0 si tu es seul).';
  if (!v.consentInfo) return 'Confirme que tu acceptes que ces informations soient notées pour t’orienter.';
  if (v.sex && !SEX_CHOICES.some(c => c.id === v.sex)) return 'Choisis un sexe proposé ou ne réponds pas.';
  if (v.ageBand && !AGE_BANDS.some(c => c.id === v.ageBand)) return 'Choisis une tranche d’âge proposée ou ne réponds pas.';
  if (v.consentCallback && v.callbackPhone && v.callbackPhone.replace(/\D/g, '').length < 8) return CALLBACK_PHONE_ERROR;
  return '';
}

export const UNKNOWN_NOTE = 'Tu as répondu « Je ne sais pas » : ce chemin est proposé sans cette information, tu pourras la préciser avec un conseiller.';
/** Deterministic orientation for an existing informal activity (proposal only). */
export function orientSelfCensus(v: SelfCensusInput): SelfCensusOrientation {
  const regulated = regulatedTrade(v.activity, '');
  let paths: OrientationPath[] = [...PATHS_FOR.INFORMAL];
  const small = (v.income === 'LT50' || v.income === 'B50_150') && typeof v.helpers === 'number' && v.helpers <= 2;
  if (small) paths = ['ENTREPRENANT', ...paths];
  if (regulated) paths = ['AUTHORITY', ...paths.filter(p => p !== 'AUTHORITY')];
  paths = [...new Set(paths)];
  // « Je ne sais pas » sur le revenu : pas de statut d’entreprenant proposé d’office, la réponse reste à préciser.
  const toClarify = v.income === UNKNOWN_ANSWER || v.since === UNKNOWN_ANSWER || v.helpers === UNKNOWN_ANSWER || v.hasIdCard === UNKNOWN_ANSWER;
  const base = regulated ? 'Ton métier demande souvent un agrément : vérifie-le auprès de l’autorité compétente avant de créer.'
    : v.hasIdCard === false ? 'Prépare ta CNI : c’est la seule pièce obligatoire pour créer ton entreprise.'
    : small ? 'Le statut d’entreprenant est gratuit sur e-Entreprenant ; tu pourras créer une entreprise plus tard.'
    : 'Tu peux préparer ton dossier de création ici ; l’équipe le vérifie avant tout dépôt.';
  const note = base;
  return { paths, labels: paths.map(p => PATH_LABELS[p]), regulated, note, toClarify };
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
const YES = /^(1|OUI|YES|O|SIM|SI|نعم)$/, NO = /^(2|NON|NO|N|NAO|لا)$/;
export const WA_CENSUS_QUESTIONS = [
  'Depuis quand exerces-tu ?\n1 · Moins d’un an\n2 · De 1 à 3 ans\n3 · Plus de 3 ans\n4 · Je ne sais pas',
  'Combien gagnes-tu à peu près par mois ?\n1 · Moins de 50 000 FCFA\n2 · 50 000 à 150 000\n3 · 150 000 à 500 000\n4 · Plus de 500 000\n5 · Je ne sais pas',
  'Combien de personnes t’aident dans ton activité ? (0 si tu es seul)\nOu écris : Je ne sais pas',
  'As-tu une CNI valide ? 1 · Oui  2 · Non  3 · Je ne sais pas',
  'Tes réponses servent seulement à t’orienter vers la bonne démarche et à compter les activités informelles (chiffres globaux). Tu es d’accord ? 1 · Oui  2 · Non',
  'Veux-tu recevoir jusqu’à 3 rappels pour avancer ? 1 · Oui  2 · Non',
  'Acceptes-tu que le guichet GUDE-PME voie ta fiche pour t’aider ? 1 · Oui  2 · Non',
  `${DEMOGRAPHICS_CONSENT_TEXT}\n1 · Oui  2 · Non`,
  'Sexe (facultatif) :\n1 · Femme\n2 · Homme\n3 · Autre\n4 · Je préfère ne pas répondre',
  'Tranche d’âge (facultative) :\n1 · Moins de 18 ans\n2 · 18 à 24 ans\n3 · 25 à 34 ans\n4 · 35 à 44 ans\n5 · 45 à 59 ans\n6 · 60 ans et plus\n7 · Je préfère ne pas répondre',
  'Si un conseiller du guichet doit te rappeler, acceptes-tu d’être rappelé sur ce numéro WhatsApp ?\n1 · Oui\n2 · Non',
] as const;

/** One answer of the WhatsApp census. Returns the next question, an error, a refusal (done=false, cancelled) or a complete input. */
export function waCensusAnswer(c: WaCensus, input: string): { census: WaCensus | null; reply: string; done?: SelfCensusInput } {
  const w = input.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const v = c.values;
  const yn = () => (YES.test(w) ? true : NO.test(w) ? false : null);
  switch (c.i) {
    case 0: { const m = { '1': 'LT1', '2': 'Y1_3', '3': 'GT3', '4': 'UNKNOWN' }[w]; if (!m) return { census: c, reply: 'Réponds 1, 2, 3 ou 4.' }; v['since'] = m; break; }
    case 1: { const m = { '1': 'LT50', '2': 'B50_150', '3': 'B150_500', '4': 'GT500', '5': 'UNKNOWN' }[w]; if (!m) return { census: c, reply: 'Réponds 1, 2, 3, 4 ou 5.' }; v['income'] = m; break; }
    case 2: {
      if (w === 'JE NE SAIS PAS') { v['helpers'] = UNKNOWN_ANSWER; break; }
      const n = Number(w); if (!/^\d+$/.test(w) || n > 500) return { census: c, reply: 'Écris un nombre de 0 à 500, ou Je ne sais pas.' };
      v['helpers'] = n; break;
    }
    case 3: {
      const b = yn();
      if (w === '3' || w === 'JE NE SAIS PAS') v['hasIdCard'] = UNKNOWN_ANSWER;
      else if (b !== null) v['hasIdCard'] = b;
      else return { census: c, reply: 'Réponds 1 (oui), 2 (non) ou 3 (Je ne sais pas).' };
      break;
    }
    case 8: { if (!/^[1-4]$/.test(w)) return { census: c, reply: 'Réponds 1, 2, 3 ou 4.' }; v['sex'] = w === '4' ? '' : SEX_CHOICES[Number(w) - 1]?.id ?? ''; break; }
    case 9: { if (!/^[1-7]$/.test(w)) return { census: c, reply: 'Réponds de 1 à 7.' }; v['ageBand'] = w === '7' ? '' : AGE_BANDS[Number(w) - 1]?.id ?? ''; break; }
    case 10: { const b = yn(); if (b === null) return { census: c, reply: 'Réponds 1 (oui) ou 2 (non).' }; v['consentCallback'] = b; break; }
    default: {
      const b = yn(); if (b === null) return { census: c, reply: 'Réponds 1 (oui) ou 2 (non).' };
      const key = ['hasIdCard', 'consentInfo', 'consentReminders', 'consentShare', 'consentDemographics'][c.i - 3];
      if (!key) return { census: null, reply: 'Écris RECENSER pour recommencer.' };
      if (key === 'consentInfo' && !b) return { census: null, reply: 'D’accord, rien n’est enregistré. Tu peux continuer le parcours (SUIVANT).' };
      v[key] = b;
      if (key === 'consentDemographics' && !b) { v['sex'] = ''; v['ageBand'] = ''; }
    }
  }
  // Après les accords (ou les deux questions facultatives) : la question du rappel, seulement si la fiche est partagée.
  const end = v['consentShare'] === true ? 10 : WA_CENSUS_QUESTIONS.length;
  const next = { i: (c.i === 7 && v['consentDemographics'] !== true) || c.i === 9 ? end : c.i + 1, values: v };
  const question = WA_CENSUS_QUESTIONS[next.i];
  if (question) return { census: next, reply: question };
  const input2 = normalizeSelfCensus(v);
  const err = selfCensusError(input2);
  if (err) return { census: null, reply: `${err} Écris RECENSER pour recommencer.` };
  const o = orientSelfCensus(input2);
  return { census: null, done: input2, reply: `Ton activité est recensée ✅ (auto-déclaration, ce n’est pas une immatriculation).\nChemin proposé : ${o.labels[0]}.\n${o.note}${o.toClarify ? `\n${UNKNOWN_NOTE}${input2.consentShare ? '' : `\n${CALLBACK_SHARE_HINT}`}` : ''}\n\nSUIVANT pour continuer le parcours.` };
}

/** Reçu remis à la personne recensée (cahier GUDE-PME, UX-02) : jamais de numéro, de revenu ni de statut officiel. */
export const RECEIPT_NOTICE = 'Ce reçu confirme ton auto-déclaration. Ce n’est ni une immatriculation, ni une carte professionnelle, ni un document officiel.';
export function censusReceipt(saved: { answers: Record<string, unknown>; commune: string; orientation: { labels?: string[] }; updatedAt: string }, tr: (text: string) => string = t => t): string {
  const line = (label: string, value: unknown) => `${tr(label)} : ${String(value ?? '').trim() || '—'}`;
  return [
    `SANKOFA ONE — ${tr('Reçu de recensement')}`,
    '',
    line('Date', new Date(saved.updatedAt).toLocaleDateString('fr-FR', { timeZone: 'UTC' })),
    line('Mon prénom', saved.answers['firstName']),
    line('Mon activité', saved.answers['activity']),
    line('Ma commune', saved.commune),
    line('Chemin proposé', tr(saved.orientation.labels?.[0] ?? '')),
    '',
    tr(RECEIPT_NOTICE),
    '',
  ].join('\n');
}

/** Tâche de rappel du guichet : une fiche partagée avec au moins une réponse « Je ne sais pas », tant qu’aucun conseiller n’a noté le rappel. */
export const CALLBACK_QUESTIONS = { since: 'Depuis quand', income: 'Ce que la personne gagne', helpers: 'Personnes qui l’aident', hasIdCard: 'Carte d’identité' } as const;
export const CALLBACK_SHARE_HINT = 'Pour qu’un conseiller te rappelle, accepte que le guichet voie ta fiche.';
export function unknownAnswers(answers: Record<string, unknown>): string[] {
  return (Object.keys(CALLBACK_QUESTIONS) as (keyof typeof CALLBACK_QUESTIONS)[]).filter(k => answers[k] === UNKNOWN_ANSWER).map(k => CALLBACK_QUESTIONS[k]);
}
export function callbackTask(row: { answers: Record<string, unknown>; orientation: Record<string, unknown>; consentShare: boolean; status: string }): string[] | null {
  if (!row.consentShare || row.status !== 'SELF_DECLARED' || row.orientation['callbackDoneAt']) return null;
  const unknown = unknownAnswers(row.answers);
  return unknown.length ? unknown : null;
}

/** Self-census rows carry no region or site, so named rows go only to people who manage the whole desk; every other role sees totals. */
export const CENSUS_INDIVIDUAL_ROLES = ['OWNER', 'NATIONAL_ADMIN', 'ADMIN'] as const;
export const censusSeesIndividuals = (role: string | null) => role !== null && (CENSUS_INDIVIDUAL_ROLES as readonly string[]).includes(role);
/** Groups below this size are merged into « Autres » so nobody can be recognised from a total. */
// Cahier cybersécurité du 19 décembre 2026 (C10.04) : moins de dix personnes = jamais montré seul.
export const CENSUS_MIN_GROUP = 10;
export const OTHER_GROUPS = 'Autres (petits groupes)';
/** Every group under the threshold is merged ; the merged line absorbs the smallest visible groups until it reaches the
 *  threshold too, so « total − lignes montrées » never gives a small group back. Too few people in all: nothing is shown. */
export function maskSmallGroups(rows: [string, number][], min = CENSUS_MIN_GROUP): [string, number][] {
  const kept = rows.filter(([, n]) => n >= min);
  let merged = rows.filter(([, n]) => n < min).reduce((t, [, n]) => t + n, 0);
  if (!merged) return kept;
  while (merged < min && kept.length) {
    const least = kept.reduce((m, r) => (r[1] < m[1] ? r : m));
    kept.splice(kept.indexOf(least), 1);
    merged += least[1];
  }
  return merged < min ? [] : [...kept, [OTHER_GROUPS, merged]];
}

/** Two channels side by side with the total: if one is small, neither is given. */
export function maskChannels(web: number, whatsapp: number, min = CENSUS_MIN_GROUP): { web: number | null; whatsapp: number | null } {
  const small = (n: number) => n > 0 && n < min;
  return small(web) || small(whatsapp) ? { web: null, whatsapp: null } : { web, whatsapp };
}

export type DeskDemographics = { consented: number | null; bySex: [string, number][]; byAge: [string, number][]; sexUnanswered: number | null; ageUnanswered: number | null };
/** Sex and age totals for desks. « Non renseigné » is a group like the others: it is masked with them. */
export function maskDemographics(d: { consented: number; bySex: [string, number][]; byAge: [string, number][]; sexUnanswered: number; ageUnanswered: number }): DeskDemographics {
  const part = (rows: [string, number][], unanswered: number) => {
    const UNANSWERED = '\u0000';
    const shown = maskSmallGroups([...rows, [UNANSWERED, unanswered]]);
    return { rows: shown.filter(([k]) => k !== UNANSWERED), unanswered: shown.find(([k]) => k === UNANSWERED)?.[1] ?? null };
  };
  const sex = part(d.bySex, d.sexUnanswered), age = part(d.byAge, d.ageUnanswered);
  return { consented: d.consented > 0 && d.consented < CENSUS_MIN_GROUP ? null : d.consented, bySex: sex.rows, byAge: age.rows, sexUnanswered: sex.unanswered, ageUnanswered: age.unanswered };
}
