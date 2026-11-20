// États financiers, lot 2 : contrôles C01 à C12 (cahier § 8), déterministes, navigateur + serveur.
// C03 et C06 sont calculés sur les états produits (lot 3) ; un contrôle qui dépend du professionnel reste « à l'étape suivante », jamais « réussi ».
import { accountClass, isContraAccount, isResultAccount, mainAccount } from './syscohadaChart';
import { fcfa, type BalanceLine, type LedgerLine } from './efImport';
import { buildStatements } from './efStatements';

export const EF_CHECKS_VERSION = 'EF-CHECKS-2026-11-2';
export type EfCheckStatus = 'OK' | 'BLOQUANT' | 'ALERTE' | 'NON_DISPONIBLE' | 'NON_APPLICABLE' | 'A_VENIR';
export type EfCheck = { code: string; title: string; status: EfCheckStatus; message: string; values?: [string, string][] };
export type BalanceInput = { lines: BalanceLine[]; hasOpening: boolean; hasMovements: boolean; yearsSeen: number[]; currencyHints: string[] };
export type LedgerInput = { lines: LedgerLine[]; currencyHints: string[] };
export type ChecksInput = {
  fiscalYear: number; regime: 'SMT' | 'NORMAL'; rulepack: string; expectedRulepack: string; firstFiscalYear: boolean;
  identity: { formed: boolean; taxpayerId: boolean };
  n?: BalanceInput | null; n1?: BalanceInput | null; gl?: LedgerInput | null;
};

const MAX_VALUES = 15;
const net = (l: BalanceLine) => l.cd - l.cc; // > 0 débiteur
const openNet = (l: BalanceLine) => l.od - l.oc;
const list = (pairs: [string, string][]) => pairs.slice(0, MAX_VALUES);

export function runEfChecks(i: ChecksInput): EfCheck[] {
  const n = i.n ?? null, n1 = i.n1 ?? null, gl = i.gl ?? null;
  const out: EfCheck[] = [];
  const missingN = (code: string, title: string): EfCheck => ({ code, title, status: 'NON_DISPONIBLE', message: 'Il faut d’abord la balance de l’exercice.' });

  // C01 — balance équilibrée
  if (!n) out.push({ code: 'C01', title: 'Balance équilibrée', status: 'BLOQUANT', message: 'Importe la balance de l’exercice.' });
  else {
    const s = (f: (l: BalanceLine) => number) => n.lines.reduce((a, l) => a + f(l), 0);
    const gaps: [string, string][] = [];
    if (n.hasOpening && s(l => l.od) !== s(l => l.oc)) gaps.push(['Écart à l’ouverture', fcfa(Math.abs(s(l => l.od) - s(l => l.oc)))]);
    if (n.hasMovements && s(l => l.md) !== s(l => l.mc)) gaps.push(['Écart des mouvements', fcfa(Math.abs(s(l => l.md) - s(l => l.mc)))]);
    if (s(l => l.cd) !== s(l => l.cc)) gaps.push(['Écart des soldes', fcfa(Math.abs(s(l => l.cd) - s(l => l.cc)))]);
    out.push(gaps.length
      ? { code: 'C01', title: 'Balance équilibrée', status: 'BLOQUANT', message: 'Les totaux au débit et au crédit ne sont pas égaux.', values: gaps }
      : { code: 'C01', title: 'Balance équilibrée', status: 'OK', message: 'Les totaux au débit et au crédit sont égaux.', values: [['Total des soldes', fcfa(s(l => l.cd))]] });
  }

  // C02 — comptes reconnus
  if (!n) out.push(missingN('C02', 'Comptes reconnus'));
  else {
    const amount = (l: BalanceLine) => l.od || l.oc || l.md || l.mc || l.cd || l.cc;
    const unknown = n.lines.filter(l => amount(l) && !mainAccount(l.a));
    const class9 = n.lines.filter(l => amount(l) && accountClass(l.a) === 9);
    const accounts = n.lines.map(l => l.a);
    const prefixes = n.lines.filter(l => (l.cd || l.cc) && accounts.some(b => b !== l.a && b.startsWith(l.a)));
    if (unknown.length) out.push({ code: 'C02', title: 'Comptes reconnus', status: 'BLOQUANT', message: 'Des comptes n’existent pas dans le plan SYSCOHADA révisé.', values: list(unknown.map(l => ['Compte', `${l.a} ${l.l}`.trim()])) });
    else if (prefixes.length) out.push({ code: 'C02', title: 'Comptes reconnus', status: 'ALERTE', message: 'Un compte et ses sous-comptes ont tous les deux un solde : vérifie qu’il ne s’agit pas d’un sous-total.', values: list(prefixes.map(l => ['Compte', l.a])) });
    else if (class9.length) out.push({ code: 'C02', title: 'Comptes reconnus', status: 'ALERTE', message: 'Comptes de classe 9 (hors bilan, analytique) : ils ne sont pas repris dans les états.', values: list(class9.map(l => ['Compte', l.a])) });
    else out.push({ code: 'C02', title: 'Comptes reconnus', status: 'OK', message: 'Tous les comptes existent dans le plan SYSCOHADA révisé.' });
  }

  // C03 — actif = passif, sur le bilan produit à partir de la balance (lot 3)
  const st = n ? buildStatements({ regime: i.regime, fiscalYear: i.fiscalYear, firstFiscalYear: i.firstFiscalYear, n: { lines: n.lines, hasOpening: n.hasOpening }, n1: n1 ? { lines: n1.lines } : null }) : null;
  if (!st) out.push(missingN('C03', 'Actif = passif'));
  else out.push(st.controls.balanced
    ? { code: 'C03', title: 'Actif = passif', status: 'OK', message: 'Le total de l’actif est égal au total du passif.', values: [['Total du bilan', fcfa(st.controls.actif)]] }
    : { code: 'C03', title: 'Actif = passif', status: 'BLOQUANT', message: 'Le total de l’actif n’est pas égal au total du passif.', values: [['Actif', fcfa(st.controls.actif)], ['Passif', fcfa(st.controls.passif)]] });

  // C04 — résultat cohérent
  if (!n) out.push(missingN('C04', 'Résultat cohérent'));
  else {
    const result = -n.lines.filter(l => isResultAccount(l.a)).reduce((a, l) => a + net(l), 0);
    const r13 = -n.lines.filter(l => l.a.startsWith('13')).reduce((a, l) => a + net(l), 0);
    if (result !== 0 && r13 !== 0 && result !== r13) out.push({ code: 'C04', title: 'Résultat cohérent', status: 'BLOQUANT', message: 'Le résultat du compte 13 ne correspond pas aux comptes de charges et de produits.', values: [['Résultat des classes 6 à 8', fcfa(result)], ['Compte 13', fcfa(r13)]] });
    else out.push({ code: 'C04', title: 'Résultat cohérent', status: 'OK', message: 'Le résultat est cohérent.', values: [[(result || r13) >= 0 ? 'Bénéfice' : 'Perte', fcfa(Math.abs(result || r13))]] });
  }

  // C05 — ouverture N = clôture N-1
  if (i.firstFiscalYear) out.push({ code: 'C05', title: 'Ouverture = clôture N-1', status: 'NON_APPLICABLE', message: 'Premier exercice déclaré : pas d’exercice précédent (à confirmer par le professionnel).' });
  else if (!n) out.push(missingN('C05', 'Ouverture = clôture N-1'));
  else if (!n1) out.push({ code: 'C05', title: 'Ouverture = clôture N-1', status: 'NON_DISPONIBLE', message: 'Balance N-1 non disponible.' });
  else if (!n.hasOpening) out.push({ code: 'C05', title: 'Ouverture = clôture N-1', status: 'ALERTE', message: 'Ta balance n’a pas de colonnes d’ouverture : comparaison impossible. Ajoute-les, ou explique l’écart au professionnel.' });
  else {
    const prev = new Map<string, number>(), open = new Map<string, number>();
    for (const l of n1.lines) if (accountClass(l.a) >= 2 && accountClass(l.a) <= 5) prev.set(l.a, (prev.get(l.a) ?? 0) + net(l));
    for (const l of n.lines) if (accountClass(l.a) >= 2 && accountClass(l.a) <= 5) open.set(l.a, (open.get(l.a) ?? 0) + openNet(l));
    const diffs: [string, string][] = [];
    for (const a of [...new Set([...prev.keys(), ...open.keys()])].sort()) { const d = (open.get(a) ?? 0) - (prev.get(a) ?? 0); if (d) diffs.push(['Compte', `${a} : ${fcfa(d)}`]); }
    const equityPrev = n1.lines.filter(l => accountClass(l.a) === 1 || isResultAccount(l.a)).reduce((a, l) => a + net(l), 0);
    const equityOpen = n.lines.filter(l => accountClass(l.a) === 1).reduce((a, l) => a + openNet(l), 0);
    if (equityOpen !== equityPrev) diffs.unshift(['Classe 1 (avec le résultat N-1)', fcfa(equityOpen - equityPrev)]);
    out.push(diffs.length
      ? { code: 'C05', title: 'Ouverture = clôture N-1', status: 'BLOQUANT', message: 'L’ouverture de l’exercice ne correspond pas à la clôture N-1.', values: list(diffs) }
      : { code: 'C05', title: 'Ouverture = clôture N-1', status: 'OK', message: 'L’ouverture correspond à la clôture N-1.' });
  }

  // C06 — trésorerie du tableau des flux (système normal seulement)
  out.push(i.regime === 'SMT'
    ? { code: 'C06', title: 'Trésorerie du tableau des flux', status: 'NON_APPLICABLE', message: 'Pas de tableau des flux de trésorerie du système normal en SMT.' }
    : !st?.controls.tftCash ? { code: 'C06', title: 'Trésorerie du tableau des flux', status: 'NON_DISPONIBLE', message: 'Il faut la balance N-1, ou indiquer que c’est ton premier exercice.' }
    : st.controls.tftCash.computed === st.controls.tftCash.balanceSheet ? { code: 'C06', title: 'Trésorerie du tableau des flux', status: 'OK', message: 'La trésorerie de fin du tableau des flux est égale à celle du bilan.', values: [['Trésorerie nette', fcfa(st.controls.tftCash.balanceSheet)]] }
    : { code: 'C06', title: 'Trésorerie du tableau des flux', status: 'ALERTE', message: 'Écart entre le tableau des flux et la trésorerie du bilan (cessions, réévaluations ou dividendes à préciser au professionnel).', values: [['Tableau des flux', fcfa(st.controls.tftCash.computed)], ['Bilan', fcfa(st.controls.tftCash.balanceSheet)]] });

  // C07 — immobilisations, stocks, amortissements : sens des soldes
  if (!n) out.push(missingN('C07', 'Immobilisations, stocks et amortissements'));
  else {
    const wrong: [string, string][] = [];
    for (const l of n.lines) {
      const c = Number(l.a.slice(0, 2));
      if (isContraAccount(l.a)) { if (l.cd) wrong.push(['Solde débiteur anormal', `${l.a} · ${fcfa(l.cd)}`]); }
      else if ((c >= 21 && c <= 27) || (c >= 31 && c <= 38)) { if (l.cc) wrong.push(['Solde créditeur anormal', `${l.a} · ${fcfa(l.cc)}`]); }
    }
    const depreciable = n.lines.some(l => ['21', '23', '24'].includes(l.a.slice(0, 2)) && l.cd);
    const amortised = n.lines.some(l => l.a.startsWith('28') && (l.cc || l.cd));
    if (wrong.length) out.push({ code: 'C07', title: 'Immobilisations, stocks et amortissements', status: 'BLOQUANT', message: 'Des comptes ont un solde dans le mauvais sens.', values: list(wrong) });
    else if (depreciable && !amortised) out.push({ code: 'C07', title: 'Immobilisations, stocks et amortissements', status: 'ALERTE', message: 'Des immobilisations sans aucun amortissement : à justifier au professionnel.' });
    else out.push({ code: 'C07', title: 'Immobilisations, stocks et amortissements', status: 'OK', message: 'Le sens des soldes est normal.' });
  }

  // C08 — pièces, banque et caisse
  if (!n) out.push(missingN('C08', 'Pièces, banque et caisse'));
  else {
    const cash = n.lines.filter(l => l.a.startsWith('57') && l.cc);
    const issues: EfCheck[] = [];
    if (cash.length) issues.push({ code: 'C08', title: 'Pièces, banque et caisse', status: 'BLOQUANT', message: 'Une caisse ne peut pas avoir un solde créditeur.', values: list(cash.map(l => ['Compte', `${l.a} · ${fcfa(l.cc)}`])) });
    if (gl) {
      const glNet = new Map<string, number>(); for (const l of gl.lines) glNet.set(l.a, (glNet.get(l.a) ?? 0) + l.db - l.cr);
      const balClose = new Map<string, number>(), balMov = new Map<string, number>();
      for (const l of n.lines) { balClose.set(l.a, (balClose.get(l.a) ?? 0) + net(l)); balMov.set(l.a, (balMov.get(l.a) ?? 0) + l.md - l.mc); }
      const diffs: [string, string][] = [];
      for (const a of [...new Set([...glNet.keys(), ...balClose.keys()])].sort()) {
        const g = glNet.get(a) ?? 0;
        if (g !== (balClose.get(a) ?? 0) && !(n.hasMovements && g === (balMov.get(a) ?? 0))) diffs.push(['Compte', `${a} : ${fcfa(g - (balClose.get(a) ?? 0))}`]);
      }
      if (diffs.length) issues.push({ code: 'C08', title: 'Pièces, banque et caisse', status: 'BLOQUANT', message: 'Le grand livre ne correspond pas à la balance.', values: list(diffs) });
      const noPiece = gl.lines.filter(l => !l.p).length;
      if (noPiece) issues.push({ code: 'C08', title: 'Pièces, banque et caisse', status: 'ALERTE', message: 'Des écritures n’ont pas de numéro de pièce.', values: [['Écritures', String(noPiece)]] });
    } else issues.push({ code: 'C08', title: 'Pièces, banque et caisse', status: 'ALERTE', message: 'Grand livre non fourni : les pièces ne sont pas contrôlées.' });
    out.push(issues.find(x => x.status === 'BLOQUANT') ?? issues[0] ?? { code: 'C08', title: 'Pièces, banque et caisse', status: 'OK', message: 'Le grand livre correspond à la balance et chaque écriture a sa pièce.' });
  }

  // C09 — identité de l'entreprise ; notes annexes au lot 3
  if (!i.identity.formed) out.push({ code: 'C09', title: 'Identité de l’entreprise et notes annexes', status: 'BLOQUANT', message: 'L’immatriculation de l’entreprise n’est pas encore prouvée.' });
  else if (!i.identity.taxpayerId) out.push({ code: 'C09', title: 'Identité de l’entreprise et notes annexes', status: 'BLOQUANT', message: 'Ton numéro de compte contribuable (NCC) manque dans ton profil fiscal.' });
  else out.push({ code: 'C09', title: 'Identité de l’entreprise et notes annexes', status: 'A_VENIR', message: 'Identité complète. Les notes annexes sont vérifiées à l’étape de production des états.' });

  // C10 — fiscalité : vérifiée séparément
  out.push({ code: 'C10', title: 'Impôts, TVA et retraitements fiscaux', status: 'A_VENIR', message: 'Vérifiés séparément par le professionnel habilité.' });

  // C11 — comparatif N-1 (« non disponible », jamais 0)
  if (i.firstFiscalYear) out.push({ code: 'C11', title: 'Comparatif N-1', status: 'NON_APPLICABLE', message: 'Premier exercice déclaré (à confirmer par le professionnel).' });
  else if (!n1) out.push({ code: 'C11', title: 'Comparatif N-1', status: 'BLOQUANT', message: 'Balance N-1 non disponible : importe-la, ou indique que c’est ton premier exercice.' });
  else {
    const d = n1.lines.reduce((a, l) => a + l.cd - l.cc, 0);
    const otherYear = n1.yearsSeen.length > 0 && !n1.yearsSeen.includes(i.fiscalYear - 1);
    if (d !== 0) out.push({ code: 'C11', title: 'Comparatif N-1', status: 'BLOQUANT', message: 'La balance N-1 n’est pas équilibrée.', values: [['Écart des soldes', fcfa(Math.abs(d))]] });
    else if (otherYear) out.push({ code: 'C11', title: 'Comparatif N-1', status: 'ALERTE', message: 'Le fichier N-1 semble porter sur une autre année.', values: [['Années lues', n1.yearsSeen.join(', ')]] });
    else out.push({ code: 'C11', title: 'Comparatif N-1', status: 'OK', message: 'La balance N-1 est équilibrée.' });
  }

  // C12 — exercice, monnaie et paquet de règles
  {
    const hints = [...(n?.currencyHints ?? []), ...(n1?.currencyHints ?? []), ...(gl?.currencyHints ?? [])];
    const from = `${i.fiscalYear}-01-01`, to = `${i.fiscalYear}-12-31`;
    const outside = gl ? gl.lines.filter(l => l.d && (l.d < from || l.d > to)).length : 0;
    if (i.rulepack !== i.expectedRulepack) out.push({ code: 'C12', title: 'Exercice, monnaie et règles', status: 'BLOQUANT', message: 'Le dossier a été ouvert avec d’autres règles : un conseiller doit le reprendre.' });
    else if (hints.length) out.push({ code: 'C12', title: 'Exercice, monnaie et règles', status: 'BLOQUANT', message: 'Une autre monnaie que le FCFA apparaît dans un fichier.', values: list(hints.map(h => ['Texte lu', h.slice(0, 60)])) });
    else if (outside) out.push({ code: 'C12', title: 'Exercice, monnaie et règles', status: 'BLOQUANT', message: 'Des écritures du grand livre sont datées hors de l’exercice.', values: [['Écritures', String(outside)]] });
    else if (n && n.yearsSeen.length && !n.yearsSeen.includes(i.fiscalYear)) out.push({ code: 'C12', title: 'Exercice, monnaie et règles', status: 'ALERTE', message: 'Le fichier de la balance semble porter sur une autre année.', values: [['Années lues', n.yearsSeen.join(', ')]] });
    else out.push({ code: 'C12', title: 'Exercice, monnaie et règles', status: 'OK', message: 'Exercice, monnaie (FCFA) et règles cohérents.', values: [['Exercice', String(i.fiscalYear)], ['Règles', i.rulepack]] });
  }
  return out;
}

export function efChecksSummary(checks: readonly EfCheck[]) {
  const blocking = checks.filter(c => c.status === 'BLOQUANT').length;
  const alerts = checks.filter(c => c.status === 'ALERTE').length;
  const later = checks.filter(c => c.status === 'A_VENIR').length;
  return { blocking, alerts, later, ready: blocking === 0 };
}
