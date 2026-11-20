// États financiers, lot 3 : production déterministe des états (système normal et SMT) à partir des balances importées.
// Règles pures (navigateur + serveur). Les lignes et libellés du système normal suivent la grille e-impôts (efDgiGrid.ts) ;
// tout reste un PROJET à faire vérifier par un professionnel habilité : rien ici n'est une liasse validée ni déposée.
import { DGI_ACTIF, DGI_PASSIF, DGI_RESULTAT, DGI_TFT, EF_DGI_GRID_SOURCE } from './efDgiGrid';
import type { BalanceLine } from './efImport';

export const EF_STATEMENTS_VERSION = 'EF-STATEMENTS-2026-11-1';
/** Montant en centimes de FCFA ; null = non disponible (jamais remplacé par 0). */
export type Amount = number | null;
export type StatementRow = { code: string; label: string; total: boolean; values: Amount[] };
export type StatementTable = { key: 'ACTIF' | 'PASSIF' | 'RESULTAT' | 'TFT'; title: string; columns: string[]; rows: StatementRow[] };
export type StatementIssue = { code: string; level: 'BLOQUANT' | 'ALERTE'; message: string; values?: [string, string][] };
export type Statements = {
  regime: 'SMT' | 'NORMAL'; generatorVersion: string; gridSource: string; fiscalYear: number;
  tables: StatementTable[]; issues: StatementIssue[];
  controls: { actif: number; passif: number; balanced: boolean; result: number; resultMatches: boolean; tftCash?: { computed: number; balanceSheet: number } | null };
};
export type StatementsInput = { regime: 'SMT' | 'NORMAL'; fiscalYear: number; firstFiscalYear: boolean; n: { lines: BalanceLine[]; hasOpening: boolean } ; n1?: { lines: BalanceLine[] } | null };

const net = (l: BalanceLine) => l.cd - l.cc;          // > 0 : solde débiteur
const openNet = (l: BalanceLine) => l.od - l.oc;
const cls = (a: string) => Number(a[0]);
/** Préfixe le plus long trouvé dans la table. */
function lookup(table: Readonly<Record<string, string>>, account: string): string | null {
  for (let k = Math.min(account.length, 5); k >= 1; k--) { const v = table[account.slice(0, k)]; if (v) return v; }
  return null;
}

// ---------- Système normal : correspondance comptes → lignes (SYSCOHADA révisé) ----------
const ACTIF_GROSS: Record<string, string> = {
  '211': 'AE', '212': 'AF', '213': 'AF', '214': 'AF', '215': 'AG', '216': 'AG', '21': 'AH',
  '22': 'AJ',
  '234': 'AL', '235': 'AL', '238': 'AL', '2392': 'AL', '2393': 'AL', '23': 'AK',
  '245': 'AN', '2495': 'AN', '24': 'AM',
  '25': 'AP', '26': 'AR', '27': 'AS',
  '3': 'BB',
};
const PASSIF_EQUITY: Record<string, string> = {
  '109': 'CB', '105': 'CD', '106': 'CE', '10': 'CA',
  '111': 'CF', '112': 'CF', '113': 'CF', '11': 'CG',
  '12': 'CH', '13': 'CJ', '14': 'CL', '15': 'CM', '16': 'DA', '17': 'DB', '18': 'DA', '19': 'DC',
};
/** Tiers et trésorerie : la ligne dépend du sens du solde [débiteur → actif, créditeur → passif]. */
const BY_SIGN: Record<string, [string, string]> = {
  '409': ['BH', 'DJ'], '40': ['BH', 'DJ'],
  '419': ['BI', 'DI'], '41': ['BI', 'DI'],
  '42': ['BJ', 'DK'], '43': ['BJ', 'DK'], '44': ['BJ', 'DK'],
  '478': ['BU', 'DV'], '479': ['BU', 'DV'],
  '485': ['BA', 'DH'], '488': ['BA', 'DH'], '48': ['BA', 'DH'],
  '45': ['BJ', 'DM'], '46': ['BJ', 'DM'], '47': ['BJ', 'DM'],
  '50': ['BQ', 'DR'], '51': ['BR', 'DR'],
  '564': ['BS', 'DQ'], '565': ['BS', 'DQ'], '56': ['BS', 'DR'],
  '52': ['BS', 'DR'], '53': ['BS', 'DR'], '54': ['BS', 'DR'], '55': ['BS', 'DR'], '57': ['BS', 'DR'], '58': ['BS', 'DR'],
};
/** Dépréciations des tiers et de la trésorerie (soldes créditeurs, en diminution de l'actif ; 499/599 au passif). */
const CONTRA_4_5: Record<string, string> = { '490': 'BH', '491': 'BI', '498': 'BA', '499': 'PASSIF:DN', '49': 'BJ', '590': 'BQ', '591': 'BR', '599': 'PASSIF:DN', '59': 'BS' };

const RESULT_LINE: Record<string, string> = {
  '701': 'TA', '7091': 'TA', '702': 'TB', '703': 'TB', '704': 'TB', '7092': 'TB', '7093': 'TB', '7094': 'TB', '705': 'TC', '706': 'TC', '7095': 'TC', '7096': 'TC', '709': 'TC', '707': 'TD', '70': 'TD',
  '71': 'TG', '72': 'TF', '73': 'TE', '75': 'TH', '781': 'TI', '787': 'TM', '78': 'TI', '77': 'TK', '797': 'TL', '79': 'TJ',
  '601': 'RA', '6031': 'RB', '602': 'RC', '6032': 'RD', '6033': 'RF', '603': 'RF', '60': 'RE',
  '61': 'RG', '62': 'RH', '63': 'RH', '64': 'RI', '65': 'RJ', '66': 'RK', '67': 'RM', '697': 'RN', '68': 'RL', '69': 'RL',
  '81': 'RO', '82': 'TN', '83': 'RP', '84': 'TO', '85': 'RP', '86': 'TO', '87': 'RQ', '88': 'TO', '89': 'RS',
};

type Sums = Record<string, number>;
const add = (m: Sums, k: string, v: number) => { if (v) m[k] = (m[k] ?? 0) + v; };

type NormalSheet = { gross: Sums; amort: Sums; passif: Sums; result: Sums; plTotal: number; hasPl: boolean; r13: number; unmapped: string[] };
function normalSheet(lines: BalanceLine[]): NormalSheet {
  const s: NormalSheet = { gross: {}, amort: {}, passif: {}, result: {}, plTotal: 0, hasPl: false, r13: 0, unmapped: [] };
  for (const l of lines) {
    const a = l.a, v = net(l), c = cls(a);
    if (!v || c === 9 || c === 0 || Number.isNaN(c)) continue;
    if (c >= 6) { const k = lookup(RESULT_LINE, a); if (!k) { s.unmapped.push(a); continue; } add(s.result, k, -v); s.plTotal += -v; s.hasPl = true; continue; }
    if (c === 1) { if (a.startsWith('13')) { s.r13 += -v; continue; } const k = lookup(PASSIF_EQUITY, a); if (!k) { s.unmapped.push(a); continue; } add(s.passif, k, -v); continue; }
    if (c === 2 && (a.startsWith('28') || a.startsWith('29'))) { const k = lookup(ACTIF_GROSS, `2${a.slice(2)}`); if (!k) { s.unmapped.push(a); continue; } add(s.amort, k, -v); continue; }
    if (c === 3 && a.startsWith('39')) { add(s.amort, 'BB', -v); continue; }
    if (c === 2 || c === 3) { const k = lookup(ACTIF_GROSS, a); if (!k) { s.unmapped.push(a); continue; } add(s.gross, k, v); continue; }
    if (a.startsWith('49') || a.startsWith('59')) { const k = lookup(CONTRA_4_5, a)!; if (k.startsWith('PASSIF:')) add(s.passif, k.slice(7), -v); else add(s.amort, k, -v); continue; }
    const p = lookupPair(a);
    if (!p) { s.unmapped.push(a); continue; }
    if (v > 0) add(s.gross, p[0], v); else add(s.passif, p[1], -v);
  }
  const result = s.hasPl ? s.plTotal : s.r13;
  add(s.passif, 'CJ', result);
  return s;
}
function lookupPair(account: string): [string, string] | null {
  for (let k = Math.min(account.length, 5); k >= 2; k--) { const v = BY_SIGN[account.slice(0, k)]; if (v) return v; }
  return null;
}

const ACTIF_TOTALS: Record<string, string[]> = {
  AD: ['AE', 'AF', 'AG', 'AH'], AI: ['AJ', 'AK', 'AL', 'AM', 'AN'], AQ: ['AR', 'AS'], AZ: ['AD', 'AI', 'AP', 'AQ'],
  BG: ['BH', 'BI', 'BJ'], BK: ['BA', 'BB', 'BG'], BT: ['BQ', 'BR', 'BS'], BZ: ['AZ', 'BK', 'BT', 'BU'],
};
const PASSIF_TOTALS: Record<string, string[]> = {
  CP: ['CA', 'CB', 'CD', 'CE', 'CF', 'CG', 'CH', 'CJ', 'CL', 'CM'], DD: ['DA', 'DB', 'DC'], DF: ['CP', 'DD'],
  DP: ['DH', 'DI', 'DJ', 'DK', 'DM', 'DN'], DT: ['DQ', 'DR'], DZ: ['DF', 'DP', 'DT', 'DV'],
};
const RESULT_TOTALS: [string, string[]][] = [
  ['XA', ['TA', 'RA', 'RB']], ['XB', ['TA', 'TB', 'TC', 'TD']],
  ['XC', ['XB', 'RA', 'RB', 'TE', 'TF', 'TG', 'TH', 'TI', 'RC', 'RD', 'RE', 'RF', 'RG', 'RH', 'RI', 'RJ']],
  ['XD', ['XC', 'RK']], ['XE', ['XD', 'TJ', 'RL']], ['XF', ['TK', 'TL', 'TM', 'RM', 'RN']], ['XG', ['XE', 'XF']],
  ['XH', ['TN', 'TO', 'RO', 'RP']], ['XI', ['XG', 'XH', 'RQ', 'RS']],
];
function withTotals(m: Sums, totals: Record<string, string[]> | [string, string[]][]): Sums {
  const out = { ...m };
  for (const [k, parts] of Array.isArray(totals) ? totals : Object.entries(totals)) out[k] = parts.reduce((a, p) => a + (out[p] ?? 0), 0);
  return out;
}
const isTotal = (code: string, totals: Record<string, string[]> | [string, string[]][]) => Array.isArray(totals) ? totals.some(([k]) => k === code) : code in totals;

type NormalView = { gross: Sums; amort: Sums; netA: Sums; passif: Sums; result: Sums; unmapped: string[]; hasPl: boolean; r13: number; plTotal: number };
function normalView(lines: BalanceLine[]): NormalView {
  const s = normalSheet(lines);
  const gross = withTotals(s.gross, ACTIF_TOTALS), amort = withTotals(s.amort, ACTIF_TOTALS);
  const netA: Sums = {}; for (const k of new Set([...Object.keys(gross), ...Object.keys(amort)])) netA[k] = (gross[k] ?? 0) - (amort[k] ?? 0);
  return { gross, amort, netA, passif: withTotals(s.passif, PASSIF_TOTALS), result: withTotals(s.result, RESULT_TOTALS), unmapped: s.unmapped, hasPl: s.hasPl, r13: s.r13, plTotal: s.plTotal };
}

// ---------- SMT ----------
export const SMT_ACTIF = [['GA', 'Immobilisations'], ['GB', 'Stocks'], ['GC', 'Clients et débiteurs divers'], ['GD', 'Caisse'], ['GF', 'Banque (en + ou en -)'], ['GZ', 'TOTAL ACTIF']] as const;
export const SMT_PASSIF = [['HA', 'Capital'], ['HB', 'Résultat de l’exercice (en + ou en -)'], ['HC', 'Emprunt'], ['HD', 'Fournisseurs et créditeurs divers'], ['HZ', 'TOTAL PASSIF']] as const;
export const SMT_RESULT = [
  ['KA', 'Recettes sur ventes ou prestations de services'], ['KB', 'Autres recettes sur activités'], ['KX', 'TOTAL DES RECETTES SUR PRODUITS (A)'],
  ['JA', 'Dépenses sur achats'], ['JB', 'Dépenses sur loyers'], ['JC', 'Dépenses sur salaires'], ['JD', 'Dépenses sur impôts et taxes'], ['JE', 'Charges d’intérêts'], ['JF', 'Autres dépenses sur activités'],
  ['JX', 'TOTAL DÉPENSES SUR CHARGES (B)'], ['KZ', 'SOLDE (C) : excédent (+) ou insuffisance (-) de recettes (C = A - B)'],
  ['VA', '+ Variation des stocks sur les achats [N - (N-1)] (D)'], ['VB', '+ Variation des créances [N - (N-1)] (E)'], ['VC', '- Variation des dettes d’exploitation [N - (N-1)] (F)'],
  ['JG', 'Dotations aux amortissements (G)'], ['KZC', 'RÉSULTAT DE L’EXERCICE (H = C + D + E - F - G)'],
] as const;
const SMT_TOTALS = new Set(['GZ', 'HZ', 'KX', 'JX', 'KZ', 'KZC']);

type SmtView = { a: Sums; p: Sums; r: Sums; result: number; unmapped: string[]; hasPl: boolean; clients: number; suppliers: number };
function smtView(lines: BalanceLine[]): SmtView {
  const a: Sums = {}, p: Sums = {}, r: Sums = {}; const unmapped: string[] = [];
  let pl = 0, hasPl = false, r13 = 0, clients = 0, suppliers = 0;
  for (const l of lines) {
    const acc = l.a, v = net(l), c = cls(acc);
    if (!v || c === 9 || c === 0 || Number.isNaN(c)) continue;
    if (acc.startsWith('41')) clients += v;
    if (acc.startsWith('40')) suppliers += -v;
    if (c >= 6) {
      hasPl = true; pl += -v;
      const k2 = acc.slice(0, 2), k3 = acc.slice(0, 3);
      if (c === 7 || ['82', '84', '86', '88'].includes(k2)) { add(r, k2 === '70' ? 'SALES' : 'KB', -v); continue; }
      if (k3 === '603') { add(r, 'VA', -v); continue; }
      if (k2 === '60') { add(r, 'PURCHASES', v); continue; }
      if (k3 === '622') { add(r, 'JB', v); continue; }
      if (k2 === '66') { add(r, 'JC', v); continue; }
      if (k2 === '64') { add(r, 'JD', v); continue; }
      if (k2 === '67') { add(r, 'JE', v); continue; }
      if (k2 === '68' || k2 === '69' || k2 === '85') { add(r, 'JG', v); continue; }
      if (c === 6 || c === 8) { add(r, 'JF', v); continue; }
      unmapped.push(acc); continue;
    }
    if (c === 1) { if (acc.startsWith('13')) r13 += -v; else if (['16', '17', '18'].includes(acc.slice(0, 2))) add(p, 'HC', -v); else if (acc.startsWith('19')) add(p, 'HD', -v); else add(p, 'HA', -v); continue; }
    if (c === 2) { add(a, 'GA', v); continue; }
    if (c === 3) { add(a, 'GB', v); continue; }
    if (c === 4) { if (acc.startsWith('499')) add(p, 'HD', -v); else if (acc.startsWith('49')) add(a, 'GC', v); else if (v > 0) add(a, 'GC', v); else add(p, 'HD', -v); continue; }
    if (c === 5) { if (acc.startsWith('599')) add(p, 'HD', -v); else if (acc.startsWith('57')) add(a, 'GD', v); else add(a, 'GF', v); continue; }
    unmapped.push(acc);
  }
  const result = hasPl ? pl : r13;
  p['HB'] = result;
  a['GZ'] = ['GA', 'GB', 'GC', 'GD', 'GF'].reduce((s, k) => s + (a[k] ?? 0), 0);
  p['HZ'] = ['HA', 'HB', 'HC', 'HD'].reduce((s, k) => s + (p[k] ?? 0), 0);
  return { a, p, r, result, unmapped, hasPl, clients, suppliers };
}

// ---------- Production ----------
const row = (code: string, label: string, total: boolean, values: Amount[]): StatementRow => ({ code, label, total, values });
const pick = (m: Sums | null, k: string): Amount => m ? (m[k] ?? 0) : null;

export function buildStatements(i: StatementsInput): Statements {
  const issues: StatementIssue[] = [];
  const prev = i.n1?.lines ?? null;
  const noPrev = !prev; // N-1 absent : colonnes « non disponible » (premier exercice : sans objet), jamais 0
  if (i.regime === 'NORMAL') {
    const n = normalView(i.n.lines), p = prev ? normalView(prev) : null;
    if (n.unmapped.length) issues.push({ code: 'S01', level: 'BLOQUANT', message: 'Des comptes ne trouvent pas leur ligne dans les états.', values: n.unmapped.slice(0, 15).map(a => ['Compte', a]) });
    if (!n.hasPl) issues.push({ code: 'S02', level: 'BLOQUANT', message: 'La balance ne contient aucun compte de charges ni de produits : il faut la balance avant l’affectation du résultat.' });
    const actif = n.netA['BZ'] ?? 0, passif = n.passif['DZ'] ?? 0;
    const actifRows = DGI_ACTIF.map(l => row(l.code, l.label, isTotal(l.code, ACTIF_TOTALS), [n.gross[l.code] ?? 0, n.amort[l.code] ?? 0, n.netA[l.code] ?? 0, pick(p?.netA ?? null, l.code)]));
    const passifRows = DGI_PASSIF.map(l => row(l.code, l.label, isTotal(l.code, PASSIF_TOTALS), [n.passif[l.code] ?? 0, pick(p?.passif ?? null, l.code)]));
    const resultRows = DGI_RESULTAT.map(l => row(l.code, l.label, isTotal(l.code, RESULT_TOTALS), [n.result[l.code] ?? 0, pick(p?.result ?? null, l.code)]));
    const tables: StatementTable[] = [
      { key: 'ACTIF', title: 'Bilan — actif', columns: ['Brut', 'Amortissements et dépréciations', 'Net N', 'Net N-1'], rows: actifRows },
      { key: 'PASSIF', title: 'Bilan — passif', columns: ['Net N', 'Net N-1'], rows: passifRows },
      { key: 'RESULTAT', title: 'Compte de résultat', columns: ['Exercice N', 'Exercice N-1'], rows: resultRows },
    ];
    let tftCash: { computed: number; balanceSheet: number } | null = null;
    if (!noPrev || i.firstFiscalYear) {
      const t = tft(n, p);
      tables.push({ key: 'TFT', title: 'Tableau des flux de trésorerie', columns: ['Exercice N', 'Exercice N-1'], rows: DGI_TFT.map(l => row(l.code, l.label, /^Z/.test(l.code), [t.v[l.code] ?? 0, null])) });
      tftCash = { computed: t.v['ZH'] ?? 0, balanceSheet: t.cashN };
      issues.push({ code: 'S05', level: 'ALERTE', message: 'Tableau des flux : acquisitions, cessions et dividendes sont estimés à partir des variations du bilan. Le professionnel les confirme avec le détail des immobilisations.' });
    } else issues.push({ code: 'S04', level: 'ALERTE', message: 'Tableau des flux non produit : il faut la balance N-1, ou indiquer que c’est ton premier exercice.' });
    if (noPrev && !i.firstFiscalYear) issues.push({ code: 'S03', level: 'ALERTE', message: 'Balance N-1 non disponible : les colonnes N-1 sont marquées « non disponible ».' });
    const result = n.result['XI'] ?? 0;
    return { regime: 'NORMAL', generatorVersion: EF_STATEMENTS_VERSION, gridSource: EF_DGI_GRID_SOURCE, fiscalYear: i.fiscalYear, tables, issues,
      controls: { actif, passif, balanced: actif === passif, result, resultMatches: !n.hasPl || result === n.plTotal, tftCash } };
  }

  // SMT
  const n = smtView(i.n.lines), p = prev ? smtView(prev) : null;
  if (n.unmapped.length) issues.push({ code: 'S01', level: 'BLOQUANT', message: 'Des comptes ne trouvent pas leur ligne dans les états.', values: n.unmapped.slice(0, 15).map(a => ['Compte', a]) });
  if (!n.hasPl) issues.push({ code: 'S02', level: 'BLOQUANT', message: 'La balance ne contient aucun compte de charges ni de produits : il faut la balance avant l’affectation du résultat.' });
  // Variations des créances clients et des dettes fournisseurs : N-1, sinon colonnes d'ouverture, sinon non disponibles.
  let openClients: number | null = p ? p.clients : null, openSuppliers: number | null = p ? p.suppliers : null;
  if (!p && i.n.hasOpening) { openClients = i.n.lines.filter(l => l.a.startsWith('41')).reduce((s, l) => s + openNet(l), 0); openSuppliers = -i.n.lines.filter(l => l.a.startsWith('40')).reduce((s, l) => s + openNet(l), 0); }
  if (!p && i.firstFiscalYear) { openClients = 0; openSuppliers = 0; }
  const vb = openClients === null ? null : n.clients - openClients;
  const vc = openSuppliers === null ? null : n.suppliers - openSuppliers;
  if (vb === null) issues.push({ code: 'S06', level: 'ALERTE', message: 'Variations des créances et des dettes non disponibles (pas de N-1 ni d’ouverture) : recettes et dépenses sont présentées comme les ventes et achats de l’exercice.' });
  const r = (k: string) => n.r[k] ?? 0;
  const ka = r('SALES') - (vb ?? 0), ja = r('PURCHASES') - (vc ?? 0);
  const kx = ka + r('KB'), jx = ja + r('JB') + r('JC') + r('JD') + r('JE') + r('JF'), kz = kx - jx;
  const h = kz + r('VA') + (vb ?? 0) - (vc ?? 0) - r('JG');
  const vals: Record<string, Amount> = { KA: ka, KB: r('KB'), KX: kx, JA: ja, JB: r('JB'), JC: r('JC'), JD: r('JD'), JE: r('JE'), JF: r('JF'), JX: jx, KZ: kz, VA: r('VA'), VB: vb, VC: vc, JG: r('JG'), KZC: h };
  const tables: StatementTable[] = [
    { key: 'ACTIF', title: 'Bilan SMT — actif', columns: ['Net N', 'Net N-1'], rows: SMT_ACTIF.map(([c, l]) => row(c, l, SMT_TOTALS.has(c), [n.a[c] ?? 0, pick(p?.a ?? null, c)])) },
    { key: 'PASSIF', title: 'Bilan SMT — passif', columns: ['Net N', 'Net N-1'], rows: SMT_PASSIF.map(([c, l]) => row(c, l, SMT_TOTALS.has(c), [n.p[c] ?? 0, pick(p?.p ?? null, c)])) },
    { key: 'RESULTAT', title: 'Compte de résultat SMT', columns: ['Exercice N', 'Exercice N-1'], rows: SMT_RESULT.map(([c, l]) => row(c, l, SMT_TOTALS.has(c), [c in vals ? vals[c]! : 0, null])) },
  ];
  if (noPrev && !i.firstFiscalYear) issues.push({ code: 'S03', level: 'ALERTE', message: 'Balance N-1 non disponible : les colonnes N-1 sont marquées « non disponible ».' });
  const actif = n.a['GZ'] ?? 0, passif = n.p['HZ'] ?? 0;
  return { regime: 'SMT', generatorVersion: EF_STATEMENTS_VERSION, gridSource: 'Présentation de la liasse SMT DGI-CI (bilan, compte de résultat, notes 1 à 12)', fiscalYear: i.fiscalYear, tables, issues,
    controls: { actif, passif, balanced: actif === passif, result: n.result, resultMatches: h === n.result, tftCash: null } };
}

/** Tableau des flux (méthode indirecte), estimé à partir des bilans N et N-1 (N-1 = 0 pour un premier exercice). */
function tft(n: NormalView, p: NormalView | null) {
  const g = (m: Sums | undefined, k: string) => (m?.[k] ?? 0);
  const R = n.result, v: Sums = {};
  const cash = (x: NormalView | null) => x ? g(x.netA, 'BT') - g(x.passif, 'DT') : 0;
  v['ZA'] = cash(p);
  v['FA'] = g(R, 'XI') - g(R, 'RL') - g(R, 'RN') - g(R, 'TJ') - g(R, 'TL') - g(R, 'TN') - g(R, 'RO');
  const d = (k: string, side: 'A' | 'P') => side === 'A' ? g(n.netA, k) - g(p?.netA, k) : g(n.passif, k) - g(p?.passif, k);
  v['FB'] = -d('BA', 'A'); v['FC'] = -d('BB', 'A'); v['FD'] = -d('BG', 'A'); v['FE'] = d('DP', 'P');
  v['ZB'] = v['FA'] + v['FB'] + v['FC'] + v['FD'] + v['FE'];
  const dg = (k: string) => g(n.gross, k) - g(p?.gross, k);
  v['FF'] = -Math.max(0, dg('AD')); v['FG'] = -Math.max(0, dg('AI') + dg('AP')); v['FH'] = -Math.max(0, dg('AQ')); v['FI'] = g(R, 'TN'); v['FJ'] = 0;
  v['ZC'] = v['FF'] + v['FG'] + v['FH'] + v['FI'] + v['FJ'];
  const dk = d('CA', 'P') + d('CB', 'P') + d('CD', 'P');
  v['FK'] = Math.max(0, dk); v['FM'] = Math.min(0, dk); v['FL'] = Math.max(0, d('CL', 'P'));
  v['FN'] = -Math.max(0, g(p?.passif, 'CJ') - (d('CF', 'P') + d('CG', 'P') + d('CH', 'P')));
  v['ZD'] = v['FK'] + v['FL'] + v['FM'] + v['FN'];
  const df = d('DA', 'P') + d('DB', 'P');
  v['FO'] = Math.max(0, df); v['FP'] = 0; v['FQ'] = Math.min(0, df);
  v['ZE'] = v['FO'] + v['FP'] + v['FQ']; v['ZF'] = v['ZD'] + v['ZE']; v['ZG'] = v['ZB'] + v['ZC'] + v['ZF']; v['ZH'] = v['ZG'] + v['ZA'];
  return { v, cashN: cash(n) };
}

/** Points qui empêchent de produire les états (contrôles C01–C12 bloquants exclus, vérifiés à part). */
export const statementsBlocking = (s: Statements) => s.issues.filter(x => x.level === 'BLOQUANT').length > 0 || !s.controls.balanced || !s.controls.resultMatches;
