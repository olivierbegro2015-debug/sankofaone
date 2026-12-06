/** Outils de gestion sans partenaire (F21, F22, F26, F47) — calculs purs, rien n'est enregistré. */

export type Line = { date: string; amount: number; label: string };

/** Lit des lignes « date;montant;libellé » (séparateur ; , ou tabulation). Dates JJ/MM/AAAA ou AAAA-MM-JJ. */
export function parseLines(text: string): Line[] {
  const out: Line[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const cells = raw.split(/[;\t]|,(?=\s*-?\d)/).map(c => c.trim());
    if (cells.length < 2) continue;
    const d = cells[0]!; const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d);
    const date = m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '';
    const amount = Number(cells[1]!.replace(/[\s\u00a0]/g, '').replace(',', '.'));
    if (!date || !Number.isFinite(amount) || amount === 0) continue;
    out.push({ date, amount: Math.round(amount), label: cells.slice(2).join(' ').slice(0, 120) });
  }
  return out;
}

const days = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/** F21/F22 — rapprochement : même montant, dates à ±maxDays jours ; chaque ligne n'est utilisée qu'une fois. */
export function reconcile(statement: Line[], books: Line[], maxDays = 3) {
  const used = new Set<number>(); const matched: [Line, Line][] = []; const onlyStatement: Line[] = [];
  for (const s of statement) {
    let best = -1, gap = Infinity;
    books.forEach((b, i) => { if (!used.has(i) && b.amount === s.amount) { const g = days(s.date, b.date); if (g <= maxDays && g < gap) { best = i; gap = g; } } });
    if (best >= 0) { used.add(best); matched.push([s, books[best]!]); } else onlyStatement.push(s);
  }
  return { matched, onlyStatement, onlyBooks: books.filter((_, i) => !used.has(i)) };
}

/** F26 — ITS Côte d'Ivoire (ordonnance 2023-719, en vigueur au 1er janvier 2024, barème DGI) : tranches mensuelles. */
export const ITS_CI_BRACKETS: readonly [number, number][] = [[75_000, 0], [240_000, 0.16], [800_000, 0.21], [2_400_000, 0.24], [8_000_000, 0.28], [Infinity, 0.32]];
/** Réduction d'impôt pour charges de famille (RICF), mensuelle, selon le nombre de parts (1 à 5). */
export const RICF_CI: Record<string, number> = { '1': 0, '1.5': 5_500, '2': 11_000, '2.5': 16_500, '3': 22_000, '3.5': 27_500, '4': 33_000, '4.5': 38_500, '5': 44_000 };
export function itsCi(taxableMonthly: number, parts = 1) {
  const g = Math.max(0, Math.round(Number(taxableMonthly) || 0));
  let gross = 0, low = 0;
  for (const [high, rate] of ITS_CI_BRACKETS) { if (g > low) gross += (Math.min(g, high) - low) * rate; low = high; }
  gross = Math.round(gross);
  const p = Math.min(5, Math.max(1, Math.round((Number(parts) || 1) * 2) / 2));
  return { gross, ricf: Math.min(gross, RICF_CI[String(p)] ?? 0), net: Math.max(0, gross - (RICF_CI[String(p)] ?? 0)) };
}
/** CNPS salariés (CLEISS 2025) : retraite 6,3 % salarié / 7,7 % employeur, plafond 3 375 000 ; employeur : PF 5 %, maternité 0,75 %, AT 2 à 5 %, plafond 70 000 ; CMU 1 000/personne (500 + 500). */
export const CI_SMIG = 75_000;
export function cnpsCi(grossMonthly: number, atRate = 0.02) {
  const raw = Math.max(0, Math.round(Number(grossMonthly) || 0));
  const g = raw > 0 ? Math.max(raw, CI_SMIG) : 0; // CLEISS 2025: the contribution base cannot be below the SMIG
  const pension = Math.min(g, 3_375_000), small = Math.min(g, 70_000);
  const at = Math.min(0.05, Math.max(0.02, atRate));
  return { employee: Math.round(pension * 0.063), employer: Math.round(pension * 0.077 + small * (0.05 + 0.0075 + at)) };
}

/** F47 — comparateur d'offres de financement saisies par l'utilisateur : coût total des intérêts et des frais. */
export type Offer = { name: string; amount: number; ratePct: number; months: number; fees: number };
export function compareOffers(offers: Offer[]) {
  return offers.filter(o => o.amount > 0 && o.months > 0).map(o => {
    const r = Math.max(0, o.ratePct) / 1200, n = Math.round(o.months);
    const monthly = Math.round(r === 0 ? o.amount / n : (o.amount * r) / (1 - Math.pow(1 + r, -n)));
    return { ...o, monthly, totalCost: monthly * n - o.amount + Math.max(0, o.fees) };
  }).sort((a, b) => a.totalCost - b.totalCost);
}
