// PNRI (Côte d'Ivoire only): the 9-step informal → formal journey run entirely in the WhatsApp chat.
// Pure and deterministic: progress lives in the contact's conversation state; calculations reuse pnriCi.ts.
import { PNRI_STEPS, dailySurplus, unitMargin, cmuMonthly, maxLoan } from './pnriCi';
import { WA_CENSUS_QUESTIONS, waCensusAnswer, type SelfCensusInput, type WaCensus } from './selfCensus';

export const PNRI_KEY = '_pnri';
export const E_ENTREPRENANT_URL = 'https://pde.ci/';
type Phase = 'name' | 'activity' | 'commune' | 'step' | 'ask';
export type PnriData = { v: 1; phase: Phase; step: number; ask: string | null; nums: number[]; name: string; activity: string; commune: string; done: number[]; paused?: boolean; census?: WaCensus | null };
export type PnriTurn = { data: PnriData | null; replies: string[]; exit?: 'create' | 'menu'; census?: SelfCensusInput };

const fcfa = (n: number) => `${Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`;
const num = (s: string) => { const d = s.replace(/[^\d]/g, ''); return d ? Number(d.slice(0, 12)) : NaN; };
const clean = (s: string, max = 60) => s.replace(/[*_~`<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

export function readPnri(raw: string | undefined): PnriData | null {
  try {
    const d = JSON.parse(raw ?? 'null') as Partial<PnriData> | null;
    if (!d || d.v !== 1 || typeof d.step !== 'number' || d.step < 1 || d.step > 9) return null;
    return { v: 1, phase: (['name', 'activity', 'commune', 'step', 'ask'] as Phase[]).includes(d.phase as Phase) ? d.phase as Phase : 'step', step: d.step, ask: typeof d.ask === 'string' ? d.ask : null,
      nums: Array.isArray(d.nums) ? d.nums.filter(n => typeof n === 'number').slice(0, 4) : [], name: clean(String(d.name ?? '')), activity: clean(String(d.activity ?? '')), commune: clean(String(d.commune ?? '')),
      paused: d.paused === true,
      census: d.census && typeof d.census === 'object' && typeof d.census.i === 'number' && d.census.values && typeof d.census.values === 'object' ? { i: d.census.i, values: d.census.values } : null,
      done: Array.isArray(d.done) ? [...new Set(d.done.filter(n => Number.isInteger(n) && n >= 1 && n <= 9))] : [] };
  } catch { return null; }
}

const bar = (d: PnriData) => `${'●'.repeat(d.done.length)}${'○'.repeat(9 - d.done.length)} ${d.done.length}/9`;
const NAV = 'SUIVANT pour avancer · ETAPES pour voir ton suivi · MENU pour quitter';
/** Questions asked inside a step: [prompt, …]; answers are collected in nums. */
const ASKS: Record<string, string[]> = {
  surplus: ['Combien as-tu encaissé aujourd’hui ? (en FCFA, ex. 25000)', 'Et combien as-tu dépensé aujourd’hui pour ton commerce ?'],
  cmu: ['Combien de personnes veux-tu protéger avec la CMU (toi compris) ?'],
  margin: ['Combien as-tu payé ton dernier lot de marchandise ? (FCFA)', 'Combien de pièces dans ce lot ?', 'À combien vends-tu une pièce ? (FCFA)'],
  loan: ['Combien te reste-t-il en moyenne chaque mois, une fois tout payé ? (FCFA)'],
};
const STEP_ASK: Record<number, string> = { 1: 'surplus', 5: 'cmu', 6: 'margin', 8: 'loan' };

function stepText(d: PnriData): string[] {
  const [title, sub] = PNRI_STEPS[d.step - 1]!;
  const head = `*Étape ${d.step}/9 · ${title}*\n${sub}`;
  const body: Record<number, string> = {
    1: 'Regardons ce qu’il te reste chaque jour. Pas besoin de papiers.',
    2: `Pour être compté et orienté, écris *RECENSER* (2 minutes, gratuit).\n\nTu fais : ${d.activity || 'ton activité'}${d.commune ? `, à ${d.commune}` : ''}. Être informel n’est pas une faute : c’est un point de départ. Les étapes suivantes te montrent ce qui change si tu te mets en règle.`,
    3: ['Ce que ça peut changer (rien n’est automatique) :',
      '1 · Un dossier de crédit plus complet : la banque décide seule.',
      '2 · Pouvoir t’affilier à la CNPS et à la CMU, selon tes cotisations.',
      '3 · Répondre à plus de clients qui demandent un RCCM et des factures. Pas de marché garanti.',
      '4 · Prouver que ton entreprise existe. Protéger un nom demande un dépôt à part.',
      '5 · Accéder à certains programmes d’appui, selon leurs conditions.'].join('\n'),
    4: 'Maintenant, c’est toi qui choisis :\n1 · *Oui, je crée mon entreprise* : on prépare ton dossier ici, l’équipe le vérifie.\n2 · *Pas maintenant* : je me déclare gratuitement comme entreprenant sur e-Entreprenant.\nRéponds 1 ou 2.',
    5: 'Protéger ta famille : la CMU couvre la santé, la CNPS (RSTI) la retraite des travailleurs indépendants.',
    6: 'Calculons ce que tu gagnes vraiment sur chaque pièce vendue.',
    7: 'Pour apprendre à ton rythme, écris *Djeli IA* suivi de ta question (ex. Djeli IA comment faire une facture ?). Djeli IA t’explique, en français ou dans ta langue.',
    8: 'Voyons quel crédit tu pourrais rembourser sans te mettre en danger.',
    9: 'Pour aller plus loin : factures, caisse et rappels d’impôts avec l’offre TPE (5 000 FCFA/mois), ou écris MENU puis *Gérer*. Tu as terminé le parcours, bravo !',
  };
  const ask = STEP_ASK[d.step];
  return [`${head}\n\n${body[d.step]}${ask ? `\n\n${ASKS[ask]![0]}` : d.step === 4 ? '' : `\n\n${NAV}`}`];
}

function enterStep(d: PnriData, step: number): PnriTurn {
  d.step = Math.min(9, Math.max(1, step)); d.nums = [];
  const ask = STEP_ASK[d.step];
  d.phase = ask || d.step === 4 ? 'ask' : 'step'; d.ask = ask ?? (d.step === 4 ? 'choice' : null);
  if (!ask && d.step !== 4 && !d.done.includes(d.step)) d.done.push(d.step);
  return { data: d, replies: stepText(d) };
}

function result(d: PnriData): string {
  const n = d.nums;
  switch (d.ask) {
    case 'surplus': { const s = dailySurplus(n[0]!, n[1]!); return `Il te reste aujourd’hui : *${fcfa(s)}*. Ce n’est pas forcément ton bénéfice, mais c’est un bon repère.`; }
    case 'cmu': return `CMU : environ *${fcfa(cmuMonthly(n[0]!))}* par mois pour ${Math.max(1, n[0]!)} personne(s) (1 000 FCFA par personne, source IPS-CNAM). La CNPS (RSTI) dépend de ton métier et de ton revenu.`;
    case 'margin': { const m = unitMargin(n[0]!, 0, n[1]!, n[2]!); return `Une pièce te coûte *${fcfa(m.unitCost)}*. Tu gagnes *${fcfa(m.margin)}* par pièce (${String(m.ratePct).replace('.', ',')} %).${m.margin < 0 ? ' Attention : tu vends à perte.' : ''}`; }
    case 'loan': return `Avec un tiers de ce qui te reste, tu pourrais rembourser environ *${fcfa(maxLoan(n[0]!, 12, 12))}* sur 12 mois (taux indicatif de 12 %/an). Estimation seulement : la banque décide.`;
    default: return '';
  }
}

export function startPnri(): PnriTurn {
  const d: PnriData = { v: 1, phase: 'name', step: 1, ask: null, nums: [], name: '', activity: '', commune: '', done: [] };
  return { data: d, replies: ['*De l’informel au formel* 🇨🇮\n9 étapes simples, ici dans WhatsApp, à ton rythme.\n\nPour commencer ton inscription : quel est ton prénom ?'] };
}

/** Resume a paused journey where it stopped, or start the sign-up. */
export function resumePnri(d: PnriData | null): PnriTurn {
  if (!d) return startPnri();
  d.paused = false;
  if (d.phase === 'name') return { data: d, replies: startPnri().replies };
  if (d.phase === 'activity') return { data: d, replies: [`Enchanté ${d.name} ! Que fais-tu comme activité ? (ex. vente de pagnes, couture, maquis)`] };
  if (d.phase === 'commune') return { data: d, replies: ['Dans quelle ville ou commune travailles-tu ?'] };
  if (d.phase === 'ask') {
    const question = d.ask ? ASKS[d.ask]?.[d.nums.length] : undefined;
    const title = PNRI_STEPS[d.step - 1]?.[0] ?? '';
    return { data: d, replies: [`Content de te revoir${d.name ? `, ${d.name}` : ''} ! On reprend.`, tracking(d), ...(question ? [`*Étape ${d.step}/9 · ${title}*\n${question}`] : stepText(d))] };
  }
  const next = d.done.includes(d.step) ? ([1, 2, 3, 4, 5, 6, 7, 8, 9].find(n => !d.done.includes(n)) ?? 9) : d.step;
  const t = enterStep(d, next);
  return { data: t.data, replies: [`Content de te revoir${d.name ? `, ${d.name}` : ''} ! On reprend.`, tracking(d), ...t.replies] };
}

export function tracking(d: PnriData): string {
  const lines = PNRI_STEPS.map(([t], i) => `${d.done.includes(i + 1) ? '✅' : i + 1 === d.step ? '👉' : '▫️'} ${i + 1} · ${t}`);
  return [`*Mon suivi${d.name ? ` — ${d.name}` : ''}*  ${bar(d)}`, ...lines, '', 'Écris ETAPE suivi du numéro (ex. ETAPE 5) pour y aller.'].join('\n');
}

export function pnriTurn(d: PnriData, input: string): PnriTurn {
  const text = input.trim();
  const word = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toUpperCase();
  if (/^(ETAPES|SUIVI|MON SUIVI)$/.test(word)) return { data: d, replies: [tracking(d)] };
  if (d.census) {
    const r = waCensusAnswer(d.census, text);
    d.census = r.census;
    if (r.done) { if (!d.done.includes(1)) d.done.push(1); return { data: d, replies: [r.reply], census: r.done }; }
    return { data: d, replies: [r.reply] };
  }
  if (/^(RECENSER|RECENSEMENT|WA:PNRI:CENSUS)$/.test(word) && d.phase !== 'name' && d.phase !== 'activity' && d.phase !== 'commune') {
    d.census = { i: 0, values: { firstName: d.name, activity: d.activity, commune: d.commune } };
    return { data: d, replies: [`*Recensement de mon activité* (auto-déclaration, CI)\n${d.activity} à ${d.commune}.\n\n${WA_CENSUS_QUESTIONS[0]}`] };
  }
  const jump = /^(?:ETAPE|WA:PNRI:)\s*([1-9])$/.exec(word);
  if (jump && d.phase !== 'name' && d.phase !== 'activity' && d.phase !== 'commune') return enterStep(d, Number(jump[1]));
  if (d.phase === 'name') {
    const name = clean(text, 40);
    if (name.length < 2) return { data: d, replies: ['Écris simplement ton prénom.'] };
    d.name = name; d.phase = 'activity';
    return { data: d, replies: [`Enchanté ${name} ! Que fais-tu comme activité ? (ex. vente de pagnes, couture, maquis)`] };
  }
  if (d.phase === 'activity') {
    const a = clean(text); if (a.length < 2) return { data: d, replies: ['Décris ton activité en quelques mots.'] };
    d.activity = a; d.phase = 'commune';
    return { data: d, replies: ['Dans quelle ville ou commune travailles-tu ?'] };
  }
  if (d.phase === 'commune') {
    const c = clean(text); if (c.length < 2) return { data: d, replies: ['Écris le nom de ta ville ou commune.'] };
    d.commune = c;
    const t = enterStep(d, 1);
    return { data: t.data, replies: [`C’est noté, ${d.name} : ${d.activity} à ${c}. Ton inscription au parcours est faite ✅\nÀ tout moment : ETAPES pour ton suivi, RECENSER pour recenser ton activité.`, ...t.replies] };
  }
  if (d.phase === 'ask' && d.ask === 'choice') {
    if (/^(1|OUI|WA:PNRI:YES)$/.test(word)) { if (!d.done.includes(4)) d.done.push(4); d.phase = 'step'; d.ask = null; return { data: d, replies: ['Super choix ! On prépare ton dossier de création ici. Ton entreprise sera immatriculée seulement quand l’administration aura délivré la preuve officielle.'], exit: 'create' }; }
    if (/^(2|NON|PAS MAINTENANT|WA:PNRI:NO)$/.test(word)) {
      if (!d.done.includes(4)) d.done.push(4); d.phase = 'step'; d.ask = null;
      return { data: d, replies: [`Pas de souci. Tu peux te déclarer gratuitement comme entreprenant sur le portail officiel e-Entreprenant :\n${E_ENTREPRENANT_URL}\nTu pourras créer ton entreprise plus tard (écris ETAPE 4).\n\n${NAV}`] };
    }
    return { data: d, replies: ['Réponds 1 (je crée mon entreprise) ou 2 (pas maintenant).'] };
  }
  const qsAsk = d.ask ? ASKS[d.ask] : undefined;
  if (d.phase === 'ask' && qsAsk) {
    const v = num(text);
    if (!Number.isFinite(v)) return { data: d, replies: [`Écris seulement un nombre. ${qsAsk[d.nums.length] ?? ''}`] };
    d.nums.push(v);
    const qs = qsAsk;
    if (d.nums.length < qs.length) return { data: d, replies: [qs[d.nums.length]!] };
    const r = result(d);
    if (!d.done.includes(d.step)) d.done.push(d.step);
    d.phase = 'step'; d.ask = null; d.nums = [];
    return { data: d, replies: [`${r}\n\n${NAV}`] };
  }
  if (/^(SUIVANT|SUITE|OK|NEXT|WA:PNRI:NEXT)$/.test(word)) {
    if (d.step >= 9) return { data: d, replies: [tracking(d)] };
    return enterStep(d, d.step + 1);
  }
  if (/^(RETOUR|BACK|PRECEDENT)$/.test(word)) return enterStep(d, d.step - 1);
  return { data: d, replies: [NAV] };
}
