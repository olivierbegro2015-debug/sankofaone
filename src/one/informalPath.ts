// « Mon activité, mon avenir » (CI only): the 7-step guided path opened from « Je suis dans l'informel ».
// Browser-safe and deterministic: the same answers always give the same proposal. A proposal is never a legal
// status, a registration or an eligibility decision; the thresholds are the ones already used by the census.
import { regulatedTrade } from './desk/census';
import { SANKOFA_FORMALIZATION_FEE, formalizationFee } from './simulator';

export const PATH_STEPS = [
  ['Je présente mon activité', 'Mon métier'],
  ['Je décris ma situation', 'Quelques questions simples'],
  ['Je découvre ma solution', 'La démarche qui me convient'],
  ['Je renseigne mon identité', 'Mon compte et ma pièce'],
  ['Je complète mon dossier', 'Mes informations et mes pièces'],
  ['Je valide ma demande', 'Ce qui est gratuit, ce qui est payant'],
  ['Je reçois mes documents', 'Mon suivi'],
] as const;

export const TRADES = [
  { id: 'COMMERCE', label: 'Commerce', subs: ['Vente de vêtements', 'Vente de vivriers', 'Boutique', 'Vente ambulante', 'Commerce en ligne', 'Vente de pièces détachées'] },
  { id: 'FOOD', label: 'Restauration', subs: ['Maquis ou restaurant', 'Vente de plats', 'Boissons et jus', 'Pâtisserie', 'Traiteur'] },
  { id: 'BEAUTY', label: 'Coiffure et beauté', subs: ['Coiffure', 'Tresses', 'Esthétique', 'Barbier', 'Vente de produits de beauté'] },
  { id: 'TRANSPORT', label: 'Transport', subs: ['Taxi ou VTC', 'Moto-taxi', 'Livraison', 'Transport de marchandises'] },
  { id: 'CRAFT', label: 'Artisanat', subs: ['Couture', 'Menuiserie', 'Mécanique', 'Soudure', 'Bijouterie', 'Réparation de téléphones'] },
  { id: 'AGRI', label: 'Agriculture', subs: ['Cultures vivrières', 'Cacao, café, anacarde', 'Élevage', 'Pêche', 'Transformation de produits'] },
  { id: 'BUILDING', label: 'Construction', subs: ['Maçonnerie', 'Électricité', 'Plomberie', 'Peinture', 'Carrelage'] },
  { id: 'DIGITAL', label: 'Services numériques', subs: ['Création de sites', 'Graphisme', 'Réseaux sociaux', 'Maintenance informatique'] },
  { id: 'OTHER', label: 'Autre activité', subs: [] },
] as const;
export type TradeId = (typeof TRADES)[number]['id'];

type Choice = { id: string; label: string };
const yesNo: Choice[] = [{ id: 'YES', label: 'Oui' }, { id: 'NO', label: 'Non' }];
/** One question per screen, in this order. Approximate answers are accepted. */
export const QUESTIONS: readonly { key: QuestionKey; text: string; choices: readonly Choice[] }[] = [
  { key: 'started', text: 'As-tu déjà commencé ton activité ?', choices: yesNo },
  { key: 'ownAccount', text: 'Travailles-tu pour ton propre compte ?', choices: yesNo },
  { key: 'team', text: 'Travailles-tu seul ?', choices: [{ id: 'ALONE', label: 'Seul' }, { id: 'ASSOCIATES', label: 'Avec des associés' }, { id: 'EMPLOYEES', label: 'Avec des employés' }] },
  { key: 'place', text: 'Où exerces-tu ton activité ?', choices: [{ id: 'MARKET', label: 'Marché' }, { id: 'SHOP', label: 'Boutique' }, { id: 'HOME', label: 'Domicile' }, { id: 'STREET', label: 'Rue' }, { id: 'ONLINE', label: 'En ligne' }, { id: 'OTHER', label: 'Autre' }] },
  { key: 'since', text: 'Depuis combien de temps ?', choices: [{ id: 'LT1', label: 'Moins d’un an' }, { id: 'Y1_3', label: 'De 1 à 3 ans' }, { id: 'GT3', label: 'Plus de 3 ans' }] },
  { key: 'income', text: 'Combien vends-tu à peu près par mois ?', choices: [{ id: 'LT50', label: 'Moins de 50 000 FCFA' }, { id: 'B50_150', label: 'De 50 000 à 150 000 FCFA' }, { id: 'B150_500', label: 'De 150 000 à 500 000 FCFA' }, { id: 'GT500', label: 'Plus de 500 000 FCFA' }, { id: 'UNKNOWN', label: 'Je ne sais pas' }] },
  { key: 'registered', text: 'As-tu déjà enregistré ton activité ?', choices: [{ id: 'YES', label: 'Oui' }, { id: 'NO', label: 'Non' }, { id: 'UNKNOWN', label: 'Je ne sais pas' }] },
];
export type QuestionKey = 'started' | 'ownAccount' | 'team' | 'place' | 'since' | 'income' | 'registered';
export type PathAnswers = Partial<Record<QuestionKey, string>> & { trade?: string; sub?: string };

/** Keeps only known ids, so a stored or tampered draft can never carry free text. */
export function cleanAnswers(raw: unknown): PathAnswers {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: PathAnswers = {};
  const trade = TRADES.find(t => t.id === r['trade']);
  if (trade) { out.trade = trade.id; if ((trade.subs as readonly string[]).includes(String(r['sub']))) out.sub = String(r['sub']); }
  for (const q of QUESTIONS) if (q.choices.some(c => c.id === r[q.key])) out[q.key] = String(r[q.key]);
  return out;
}

/** Questions that matter for these answers: an employee is not asked about associates, sales or registration. */
export function askedQuestions(a: PathAnswers) {
  if (a.ownAccount === 'NO') return QUESTIONS.filter(q => q.key === 'started' || q.key === 'ownAccount');
  if (a.started === 'NO') return QUESTIONS.filter(q => q.key !== 'since' && q.key !== 'income' && q.key !== 'registered' && q.key !== 'place');
  return QUESTIONS;
}
export const firstUnanswered = (a: PathAnswers) => askedQuestions(a).findIndex(q => !a[q.key]);
export const diagnosisDone = (a: PathAnswers) => Boolean(a.trade) && firstUnanswered(a) === -1;

export type Solution = 'SOCIAL' | 'UPDATE' | 'CENSUS' | 'ENTREPRENANT' | 'EI' | 'COMPANY' | 'COOP';
export const SOLUTIONS: Record<Solution, { title: string; points: readonly string[]; paid: boolean }> = {
  SOCIAL: { title: 'Protection sociale du travailleur', paid: false, points: ['Tu travailles pour quelqu’un : tu n’as pas à créer une entreprise.', 'Tu peux demander la CMU pour toi et ta famille.', 'Ton employeur doit te déclarer à la CNPS.'] },
  UPDATE: { title: 'Mise à jour de mon entreprise', paid: true, points: ['Ton activité est déjà enregistrée.', 'On vérifie tes papiers avec toi.', 'On prépare les mises à jour utiles.'] },
  CENSUS: { title: 'Recensement de mon activité', paid: false, points: ['Gratuit, sans papiers.', 'Tu te fais connaître du guichet GUDE-PME.', 'Tu choisis plus tard si tu crées ton entreprise.'] },
  ENTREPRENANT: { title: 'Statut de l’entreprenant', paid: false, points: ['Adapté à certaines petites activités indépendantes.', 'Déclaration gratuite sur la plateforme officielle e-Entreprenant.', 'Tu peux passer à une entreprise plus tard.'] },
  EI: { title: 'Entreprise individuelle', paid: true, points: ['Tu es seul propriétaire de ton activité.', 'Tu obtiens un RCCM quand l’administration l’a délivré.', 'Tu peux embaucher et facturer.'] },
  COMPANY: { title: 'Société : SARL ou SAS', paid: true, points: ['Faite pour travailler à plusieurs, ou seul avec une société.', 'Ton argent personnel est séparé de celui de la société.', 'On choisit la forme exacte avec toi en 5 questions.'] },
  COOP: { title: 'Société coopérative', paid: true, points: ['Faite pour des producteurs qui s’organisent ensemble.', 'Chaque membre a une voix.', 'On étudie avec toi si cette forme convient.'] },
};

export interface Orientation { solution: Solution; alternatives: Solution[]; regulated: boolean; checkRegistration: boolean }
const SMALL = new Set(['LT50', 'B50_150']);

/** Requires diagnosisDone(a). Order matters: the first matching situation wins. */
export function orientPath(a: PathAnswers): Orientation {
  const regulated = regulatedTrade(`${a.sub ?? ''} ${TRADES.find(t => t.id === a.trade)?.label ?? ''}`, '');
  const base = { regulated, checkRegistration: a.registered === 'UNKNOWN' };
  if (a.ownAccount === 'NO') return { ...base, solution: 'SOCIAL', alternatives: [], checkRegistration: false };
  if (a.registered === 'YES') return { ...base, solution: 'UPDATE', alternatives: [] };
  if (a.team === 'ASSOCIATES') return a.trade === 'AGRI'
    ? { ...base, solution: 'COOP', alternatives: ['COMPANY', 'CENSUS'] }
    : { ...base, solution: 'COMPANY', alternatives: a.started === 'NO' ? [] : ['CENSUS'] };
  if (a.started === 'NO') return { ...base, solution: 'EI', alternatives: ['COMPANY'] };
  if (a.income === 'UNKNOWN') return { ...base, solution: 'CENSUS', alternatives: ['ENTREPRENANT', 'EI'] };
  if (a.team === 'ALONE' && SMALL.has(a.income ?? '')) return { ...base, solution: 'ENTREPRENANT', alternatives: ['CENSUS', 'EI'] };
  return { ...base, solution: 'EI', alternatives: ['COMPANY', 'CENSUS'] };
}

/** What SANKOFA ONE charges for the chosen route. Administration fees are separate and never included here. */
export function sankofaFee(s: Solution): { amount: number; from: boolean } | null {
  if (!SOLUTIONS[s].paid) return null;
  if (s === 'COMPANY') return { amount: formalizationFee('SARL'), from: true };
  if (s === 'COOP') return { amount: formalizationFee('SCOOPS'), from: false };
  return { amount: SANKOFA_FORMALIZATION_FEE, from: false };
}

/** Always free, whatever the route. */
export const FREE_SERVICES = ['Mon diagnostic', 'Mon recensement', 'L’orientation vers le programme national', 'L’estimation des frais de l’administration'] as const;

/** Where the chosen route continues. Existing screens only: nothing is filed or registered from here. */
export function nextAction(s: Solution): { label: string; href: string; external?: boolean } {
  switch (s) {
    case 'SOCIAL': return { label: 'Voir la CMU et la CNPS', href: '/outils-informel?etape=5' };
    case 'UPDATE': return { label: 'Vérifier mon entreprise', href: '/simulateur?country=CI&intention=enregistree' };
    case 'CENSUS': return { label: 'Je recense mon activité', href: '#pnri-census-title' };
    case 'ENTREPRENANT': return { label: 'Aller vers e-Entreprenant', href: '/entreprenant' };
    default: return { label: 'Je prépare mon dossier', href: '/simulateur?country=CI&intention=exerce' };
  }
}
