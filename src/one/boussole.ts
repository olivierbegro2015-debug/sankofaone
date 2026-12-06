// SANKOFA BOUSSOLE (cahier V6.3–V7, F08) — browser-safe, deterministic and versioned diagnostic and orientation.
// It recommends the next useful step, not the most expensive one: at most three orientations, each with its
// conditions, its known costs and the rules (with their dates) that chose it. Nothing here files, pays, signs or
// sends anything: answers stay in the browser, and a summary is only produced for a partner after explicit consent.
// It is an orientation, never personalised legal advice; atypical cases are routed to a professional first.
import { countryPack } from './countries';
import { countryCapability, CAPABILITY_VERSION } from './countryCapability';
import { serviceLevel } from './serviceLevel';
import { cepiciBaseFee, leaseFees, SANKOFA_FORMALIZATION_FEE, formalizationFee } from './simulator';
import { PAYABLE } from './payments';
import { NATIONAL_FEES_CHECKED_ON, feeAmount } from './nationalFees';
import { feesFor } from './countryGuide';

export const BOUSSOLE_VERSION = 'BOUSSOLE-2026-11-20.1';
/** Day the sources below were last re-read. */
export const BOUSSOLE_SOURCES_CHECKED = '2026-11-15';
export const BOUSSOLE_MAX_ORIENTATIONS = 3;

export type Stage = 'IDEA' | 'INFORMAL' | 'STARTED' | 'REGISTERED';
export type Team = 'ONE' | 'MANY';
export type UpToDate = 'YES' | 'LATE' | 'UNSURE';
export type Need = 'HIRING' | 'FUNDING' | 'NONE';
export type Special = 'NONE' | 'REGULATED' | 'FOREIGN' | 'DISPUTE' | 'MULTI';
export type BoussoleAnswers = { stage?: Stage; team?: Team; upToDate?: UpToDate; need?: Need; special?: Special };
export type QuestionId = keyof BoussoleAnswers;
export type Question = { id: QuestionId; q: string; options: { id: string; label: string; hint?: string }[] };

export const BOUSSOLE_QUESTIONS: Record<QuestionId, Question> = {
  stage: { id: 'stage', q: 'Où en es-tu aujourd’hui ?', options: [
    { id: 'IDEA', label: 'J’ai un projet', hint: 'Je n’ai pas encore commencé.' },
    { id: 'INFORMAL', label: 'J’ai déjà une activité', hint: 'Sans papiers officiels.' },
    { id: 'STARTED', label: 'J’ai commencé un dossier de création' },
    { id: 'REGISTERED', label: 'Mon entreprise est déjà créée' },
  ] },
  team: { id: 'team', q: 'Tu es seul ou avec des associés ?', options: [
    { id: 'ONE', label: 'Seul(e)' }, { id: 'MANY', label: 'Avec des associés' },
  ] },
  upToDate: { id: 'upToDate', q: 'Tes déclarations d’impôts et sociales sont-elles à jour ?', options: [
    { id: 'YES', label: 'Oui, tout est à jour' }, { id: 'LATE', label: 'Non, j’ai du retard' }, { id: 'UNSURE', label: 'Je ne sais pas' },
  ] },
  need: { id: 'need', q: 'De quoi as-tu besoin maintenant ?', options: [
    { id: 'HIRING', label: 'Embaucher quelqu’un' }, { id: 'FUNDING', label: 'Trouver un financement' }, { id: 'NONE', label: 'Bien gérer au quotidien' },
  ] },
  special: { id: 'special', q: 'Une de ces situations te concerne ?', options: [
    { id: 'NONE', label: 'Aucune' },
    { id: 'REGULATED', label: 'Mon activité demande une autorisation', hint: 'Santé, pharmacie, transport, finance, BTP…' },
    { id: 'FOREIGN', label: 'Je n’habite pas dans ce pays' },
    { id: 'DISPUTE', label: 'J’ai un litige, une dette ou un contrôle en cours' },
    { id: 'MULTI', label: 'J’ai des activités dans plusieurs pays' },
  ] },
};

const VALUES: { [K in QuestionId]: readonly string[] } = {
  stage: ['IDEA', 'INFORMAL', 'STARTED', 'REGISTERED'], team: ['ONE', 'MANY'], upToDate: ['YES', 'LATE', 'UNSURE'],
  need: ['HIRING', 'FUNDING', 'NONE'], special: ['NONE', 'REGULATED', 'FOREIGN', 'DISPUTE', 'MULTI'],
};

/** The questions asked for these answers, in order (4 at most: well under three minutes). */
export function questionPath(a: BoussoleAnswers): QuestionId[] {
  if (!a.stage) return ['stage'];
  return a.stage === 'REGISTERED' ? ['stage', 'upToDate', 'need', 'special'] : ['stage', 'team', 'special'];
}
/** Next unanswered question, or null when the diagnostic is complete. */
export function nextQuestion(a: BoussoleAnswers): QuestionId | null {
  return questionPath(a).find(id => !a[id]) ?? null;
}
/** Keeps only known values on the current path (used to resume from storage); anything else is dropped. */
export function sanitizeAnswers(raw: unknown): BoussoleAnswers {
  if (!raw || typeof raw !== 'object') return {};
  const r = raw as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const id of Object.keys(VALUES) as QuestionId[]) if (typeof r[id] === 'string' && VALUES[id].includes(r[id] as string)) out[id] = r[id] as string;
  const a = out as BoussoleAnswers;
  const path = questionPath(a);
  return Object.fromEntries(Object.entries(a).filter(([k]) => path.includes(k as QuestionId))) as BoussoleAnswers;
}
/** Changing an answer drops the later answers that no longer apply. */
export function answer(a: BoussoleAnswers, id: QuestionId, value: string): BoussoleAnswers {
  if (!VALUES[id].includes(value)) return a;
  const path = questionPath(a);
  const keep = path.slice(0, path.indexOf(id) + 1);
  const next: Record<string, string> = {};
  for (const k of keep) if (a[k] && k !== id) next[k] = a[k] as string;
  next[id] = value;
  return sanitizeAnswers(next);
}

// ---------- Rules (F08-05): each orientation cites the rules used and the date of their source. ----------
export type RuleKind = 'LAW' | 'OFFICIAL' | 'SANKOFA';
export type Rule = { id: string; kind: RuleKind; text: string; source: string; sourceDate: string };
const RULES: Record<string, Omit<Rule, 'id'>> = {
  'ENT-OHADA': { kind: 'LAW', text: 'Une personne seule peut se déclarer entreprenant, sans frais et sans créer de société.', source: 'Acte uniforme OHADA sur le droit commercial général (AUDCG), art. 30, 62 et 63', sourceDate: '2010-12-15' },
  'ENT-CI': { kind: 'LAW', text: 'En Côte d’Ivoire, la déclaration d’entreprenant est gratuite auprès de Côte d’Ivoire PME, sur pde.ci.', source: 'Décret n° 2017-409 du 21 juin 2017, art. 3 et 4', sourceDate: '2017-06-21' },
  'RCCM-OHADA': { kind: 'LAW', text: 'Une société existe officiellement à partir de son inscription au registre du commerce (RCCM).', source: 'Acte uniforme OHADA sur les sociétés commerciales (AUSCGIE révisé), art. 98', sourceDate: '2014-01-30' },
  'FORMS-OHADA': { kind: 'LAW', text: 'À plusieurs, la SARL ou la SAS limite l’engagement de chacun à ses apports.', source: 'AUSCGIE révisé, art. 309 (SARL) et 853-1 (SAS)', sourceDate: '2014-01-30' },
  'NATIONAL': { kind: 'OFFICIAL', text: 'Dans ce pays, la création suit le droit national et passe par l’organisme officiel du pays.', source: 'Droit national du pays — fiche pays Sankofa One', sourceDate: CAPABILITY_VERSION },
  'CEPICI-FEES': { kind: 'OFFICIAL', text: 'Frais officiels de base du CEPICI : 10 000 FCFA pour une entreprise individuelle, 15 000 FCFA pour une société.', source: 'Fiches tarifaires du CEPICI', sourceDate: '2026-10-29' },
  'LEASE-CI': { kind: 'OFFICIAL', text: 'Le bail du local est obligatoire : son enregistrement coûte 2,5 % des loyers d’une année, au moins 25 000 FCFA, plus les timbres.', source: 'Barème d’enregistrement des baux en Côte d’Ivoire appliqué par Sankofa One', sourceDate: '2026-11-08' },
  'TAX-CI': { kind: 'OFFICIAL', text: 'Les déclarations et paiements d’impôts se font sur e-Impôts, le site de la Direction générale des impôts.', source: 'Direction générale des impôts de Côte d’Ivoire (e-impots.gouv.ci)', sourceDate: '2026-11-15' },
  'NATIONAL-FEES': { kind: 'OFFICIAL', text: 'Frais officiels publiés par l’organisme de création du pays, repris tels quels ; ils peuvent changer et sont confirmés au dépôt.', source: 'Barème officiel de l’organisme du pays (lien sur la page du pays)', sourceDate: NATIONAL_FEES_CHECKED_ON },
  'PRICES': { kind: 'SANKOFA', text: 'Création : 20 000 FCFA hors frais officiels. Abonnement TPE : 5 000 FCFA par mois. PME : 15 000 FCFA par mois.', source: 'Tarifs Sankofa One', sourceDate: '2026-11-15' },
  'MODULES': { kind: 'SANKOFA', text: 'Les outils Gérer, Sécuriser et Développer s’ouvrent après la preuve officielle de création et un abonnement adapté.', source: 'Conditions d’accès Sankofa One', sourceDate: '2026-11-15' },
  'EXPERT-BOOKING': { kind: 'SANKOFA', text: 'Réserver un professionnel par Sankofa One demande un abonnement ; les frais de réservation sont de 10 % de ses honoraires.', source: 'Conditions des rendez-vous Sankofa One', sourceDate: '2026-11-15' },
  'PRUDENCE': { kind: 'SANKOFA', text: 'Activité soumise à autorisation, résidence hors du pays, litige ou dette, plusieurs pays : un professionnel doit vérifier ta situation.', source: 'Règle de prudence Sankofa One (ce n’est pas un avis juridique)', sourceDate: '2026-11-15' },
  'LATE': { kind: 'SANKOFA', text: 'Une déclaration en retard peut coûter des pénalités : mieux vaut régulariser vite avec un comptable.', source: 'Règle de prudence Sankofa One (ce n’est pas un avis juridique)', sourceDate: '2026-11-15' },
};
export const rule = (id: string): Rule => ({ id, ...RULES[id]! });
export const ALL_RULE_IDS = Object.keys(RULES);

// ---------- Result ----------
export type Situation = 'INFORMAL' | 'CREATING' | 'REGISTERED' | 'COMPLIANCE' | 'GROWTH';
export const SITUATION_LABEL: Record<Situation, string> = {
  INFORMAL: 'Tu travailles sans papiers officiels',
  CREATING: 'Tu es en train de créer ton entreprise',
  REGISTERED: 'Ton entreprise est créée',
  COMPLIANCE: 'Ton entreprise doit se mettre à jour',
  GROWTH: 'Ton entreprise grandit',
};
export type CostKind = 'FREE' | 'OFFICIAL' | 'SANKOFA' | 'QUOTE' | 'TO_CONFIRM';
/** `xof` is the known amount in FCFA (null when free, on quote or unknown); `from` = minimum amount. */
export type Cost = { label: string; kind: CostKind; xof: number | null; from?: boolean; monthly?: boolean; local?: string; localNote?: string };
export type Target = 'entreprenant' | 'simulator' | 'country' | 'djeli' | 'experts' | 'resume' | 'tax' | 'manage' | 'secure' | 'grow';
export type Orientation = { id: string; title: string; why: string; conditions: string[]; costs: Cost[]; target: Target; rules: string[]; authority?: string | null };
export type BoussoleResult = {
  situation: Situation; country: string; orientations: Orientation[];
  /** F08-04: atypical case — a professional is shown first, before any automated path. */
  professional: { reasons: string[] } | null;
  rules: Rule[]; version: string; sourcesChecked: string; status: 'ORIENTATION_NON_OPPOSABLE';
};

export function situation(a: BoussoleAnswers): Situation | null {
  if (nextQuestion(a)) return null;
  if (a.stage === 'INFORMAL') return 'INFORMAL';
  if (a.stage === 'IDEA' || a.stage === 'STARTED') return 'CREATING';
  if (a.upToDate !== 'YES') return 'COMPLIANCE';
  return a.need === 'NONE' ? 'REGISTERED' : 'GROWTH';
}

const FREE = (label = 'Gratuit'): Cost => ({ label, kind: 'FREE', xof: null });
const djeli: Orientation = { id: 'djeli', title: 'Poser tes questions à l’assistant IA', why: 'Il t’explique les démarches de ton pays, dans ta langue, à tout moment.', conditions: ['Il explique ; il ne décide pas à ta place.'], costs: [FREE()], target: 'djeli', rules: [] };

/** Lot 3 : the country's own published fees (in its currency), each on its own line, never summed; else « à confirmer ». */
function nationalCosts(country: string, team: Team | undefined): Cost[] {
  const fees = feesFor(country, team === 'MANY' ? 'SOCIETE' : 'EI').filter(f => feeAmount(f)).slice(0, 3);
  if (!fees.length) return [{ label: 'Frais officiels du pays', kind: 'TO_CONFIRM', xof: null }];
  return fees.map(f => ({ label: f.label, kind: f.amount === 0 ? 'FREE' : 'OFFICIAL', xof: null, local: feeAmount(f)!, ...(f.note ? { localNote: f.note } : {}) }));
}

function creationCosts(country: string, team: Team | undefined): Cost[] {
  const sankofa: Cost = { label: 'Honoraires Sankofa One', kind: 'SANKOFA', xof: team === 'MANY' ? formalizationFee('SARL') : SANKOFA_FORMALIZATION_FEE };
  if (country !== 'CI') return [sankofa, ...nationalCosts(country, team)];
  const lease = leaseFees(0);
  return [sankofa,
    { label: team === 'MANY' ? 'Frais CEPICI (société)' : 'Frais CEPICI', kind: 'OFFICIAL', xof: cepiciBaseFee(team === 'MANY' ? 'SARL' : 'EI'), from: team !== 'MANY' },
    { label: 'Bail : enregistrement et timbres', kind: 'OFFICIAL', xof: lease.total, from: true }];
}

function diy(country: string, team?: Team): Orientation {
  const cap = countryCapability(country);
  return { id: 'diy', title: 'Faire la démarche toi-même au guichet officiel', why: 'Tu vas directement à l’organisme officiel de ton pays.', authority: cap?.authority ?? null,
    conditions: ['Tu prépares et déposes toi-même toutes les pièces.'],
    costs: country === 'CI' ? creationCosts(country, team).filter(c => c.kind !== 'SANKOFA') : nationalCosts(country, team),
    target: 'country', rules: country === 'CI' ? ['CEPICI-FEES', 'LEASE-CI'] : [cap?.legalBase === 'OHADA' ? 'RCCM-OHADA' : 'NATIONAL', ...(nationalCosts(country, team)[0]?.local ? ['NATIONAL-FEES'] : [])] };
}

function expert(reasons: string[]): Orientation {
  return { id: 'expert', title: 'Parler d’abord à un professionnel', why: reasons[0] ?? 'Ta situation demande un avis personnalisé.',
    conditions: ['Tu peux contacter les professionnels de l’annuaire directement.', 'Pour réserver par Sankofa One : abonnement TPE ou PME, et 10 % de frais de réservation.'],
    costs: [{ label: 'Honoraires fixés par le professionnel', kind: 'QUOTE', xof: null }], target: 'experts', rules: ['PRUDENCE', 'EXPERT-BOOKING'] };
}

const SPECIAL_REASON: Record<Exclude<Special, 'NONE'>, string> = {
  REGULATED: 'Ton activité demande une autorisation : un professionnel doit vérifier les conditions avant de créer.',
  FOREIGN: 'Tu n’habites pas dans ce pays : les règles de séjour et de représentation doivent être vérifiées.',
  DISPUTE: 'Un litige, une dette ou un contrôle est en cours : un professionnel doit t’accompagner.',
  MULTI: 'Tu travailles dans plusieurs pays : le choix du pays et de la forme doit être vérifié.',
};

export function boussole(a: BoussoleAnswers, countryCode: string): BoussoleResult | null {
  const s = situation(a);
  const country = countryCode.toUpperCase();
  const pack = countryPack(country);
  if (!s || !pack) return null;
  const ohada = pack.ohada === true;
  const ci = country === 'CI';
  const tier = serviceLevel(country).tier;
  const reasons: string[] = [];
  if (a.special && a.special !== 'NONE') reasons.push(SPECIAL_REASON[a.special]);
  if (s === 'COMPLIANCE') reasons.push(a.upToDate === 'LATE' ? 'Tu as du retard dans tes déclarations : un comptable peut t’aider à régulariser et à limiter les pénalités.' : 'Tu ne sais pas si tes déclarations sont à jour : un comptable peut le vérifier avec toi.');
  let list: Orientation[] = [];

  if (s === 'INFORMAL' || s === 'CREATING') {
    const create: Orientation = { id: 'create', title: 'Créer ton entreprise avec Sankofa One', why: a.team === 'MANY' ? 'À plusieurs, une société protège chaque associé ; Sankofa One prépare tout le dossier.' : 'Sankofa One prépare ton dossier et le dépose pour toi.',
      conditions: ['Ta pièce d’identité (CNI ou passeport) suffit pour commencer.', ...(tier === 'INFORMATION' ? ['La liste officielle des pièces de ce pays est encore à compléter : un juriste vérifie ton dossier.'] : [])],
      costs: creationCosts(country, a.team), target: 'simulator', rules: [ohada ? (a.team === 'MANY' ? 'FORMS-OHADA' : 'RCCM-OHADA') : 'NATIONAL', ...(ci ? ['CEPICI-FEES', 'LEASE-CI'] : nationalCosts(country, a.team)[0]?.local ? ['NATIONAL-FEES'] : []), 'PRICES'] };
    if (a.stage === 'STARTED') {
      list = [{ id: 'resume', title: 'Reprendre ton dossier sur Sankofa One', why: 'Ton dossier garde tout ce que tu as déjà rempli.', conditions: ['Si ton dossier a été commencé sur Sankofa One.'], costs: [FREE('Aucun frais en plus')], target: 'resume', rules: [] },
        { ...diy(country, a.team), id: 'follow', title: 'Suivre ton dossier au guichet officiel', why: 'Si tu as commencé au guichet, suis ton dossier directement là-bas.' }, djeli];
    } else if (a.team === 'ONE' && ohada) {
      const ent: Orientation = { id: 'entreprenant', title: 'Te déclarer entreprenant', why: ci ? 'C’est gratuit et rapide sur pde.ci : tu reçois ta carte d’entreprenant.' : 'C’est la façon la plus simple et gratuite de travailler en règle quand on est seul.',
        conditions: ['Tu travailles seul(e), en ton nom.', 'Ton chiffre d’affaires reste sous le plafond fixé par ton pays.', ...(ci ? ['Tu fais la déclaration toi-même sur pde.ci ; Sankofa One ne prépare pas ce dossier.'] : [])],
        costs: [FREE('Déclaration gratuite')], target: 'entreprenant', rules: ['ENT-OHADA', ...(ci ? ['ENT-CI'] : [])] };
      list = [ent, create, diy(country, a.team)];
    } else {
      list = [create, diy(country, a.team), djeli];
    }
  } else if (s === 'COMPLIANCE') {
    list = [...(ci ? [{ id: 'tax', title: 'Faire tes déclarations sur e-Impôts', why: 'C’est le site officiel pour déclarer et payer tes impôts.', conditions: ['Tu as ton numéro de compte contribuable.'], costs: [FREE('Accès gratuit (impôts dus en plus)')], target: 'tax' as const, rules: ['TAX-CI'] }] : [djeli]),
      { id: 'calendar', title: 'Ne plus rater une échéance', why: 'Le calendrier fiscal de l’espace Gérer te rappelle chaque date.', conditions: ['Preuve officielle de création enregistrée.'], costs: [{ label: 'Abonnement TPE', kind: 'SANKOFA', xof: PAYABLE.TPE.amount, monthly: true }], target: 'manage', rules: ['MODULES', 'PRICES', 'LATE'] }];
  } else if (s === 'REGISTERED') {
    list = [djeli, { id: 'manage', title: 'Gérer ton entreprise au quotidien', why: 'Factures, caisse et calendrier fiscal au même endroit.', conditions: ['Preuve officielle de création enregistrée.'], costs: [{ label: 'Abonnement TPE', kind: 'SANKOFA', xof: PAYABLE.TPE.amount, monthly: true }], target: 'manage', rules: ['MODULES', 'PRICES'] },
      ...(ci ? [{ id: 'tax', title: 'Déclarer tes impôts sur e-Impôts', why: 'C’est le site officiel pour déclarer et payer tes impôts.', conditions: ['Tu as ton numéro de compte contribuable.'], costs: [FREE('Accès gratuit (impôts dus en plus)')], target: 'tax' as const, rules: ['TAX-CI'] }] : [])];
  } else {
    const hiring = a.need === 'HIRING';
    list = [{ id: hiring ? 'contract' : 'financing', title: hiring ? 'Préparer le contrat de ton salarié' : 'Monter ton dossier de financement', why: hiring ? 'Le contrat est préparé selon le droit de ton pays, à faire relire si besoin.' : 'Un dossier clair pour ta banque ou un investisseur.',
      conditions: ['Preuve officielle de création enregistrée.', 'Abonnement PME (Sécuriser et Développer).'], costs: [{ label: 'Abonnement PME', kind: 'SANKOFA', xof: PAYABLE.PME.amount, monthly: true }], target: hiring ? 'secure' : 'grow', rules: ['MODULES', 'PRICES'] },
      djeli, expert([hiring ? 'Un professionnel peut relire le contrat avant la signature.' : 'Un professionnel peut t’aider à présenter ton projet.'])];
  }

  const professional = reasons.length ? { reasons } : null;
  if (professional) list = [expert(reasons), ...list.filter(o => o.id !== 'expert')];
  const orientations = list.slice(0, BOUSSOLE_MAX_ORIENTATIONS);
  const ruleIds = [...new Set(orientations.flatMap(o => o.rules))];
  return { situation: s, country, orientations, professional, rules: ruleIds.map(rule), version: BOUSSOLE_VERSION, sourcesChecked: BOUSSOLE_SOURCES_CHECKED, status: 'ORIENTATION_NON_OPPOSABLE' };
}

/** Lowest known Sankofa One amount of an orientation (0 when nothing is paid to Sankofa One). */
export const sankofaCost = (o: Orientation) => o.costs.filter(c => c.kind === 'SANKOFA').reduce((n, c) => n + (c.xof ?? 0), 0);

/** F08-06: a summary for a partner exists only after the person's explicit consent. Contains no identity data. */
export function partnerSummary(result: BoussoleResult, consent: boolean, t: (fr: string) => string = s => s): string | null {
  if (!consent) return null;
  return [
    `${t('Diagnostic Boussole')} — ${countryPack(result.country)?.name ?? result.country}`,
    `${t('Situation')} : ${t(SITUATION_LABEL[result.situation])}`,
    ...(result.professional ? result.professional.reasons.map(r => `• ${t(r)}`) : []),
    `${t('Pistes proposées')} : ${result.orientations.map(o => t(o.title)).join(' ; ')}`,
    `${t('Version des règles')} : ${result.version}`,
  ].join('\n');
}
