// Lot 60-2 (CDC-EXT-060) : F20 stocks, F40 recouvrement amiable, F43 marques, F52 appels d'offres, F03 nomenclature.
// Règles déterministes et indicatives : aucune n'engage une autorité ni ne remplace un professionnel.
type Row = { id: string; title: string; status: string; data: Record<string, unknown> };
const DAY = 864e5;

/** F20 : valeur du stock et articles sous le seuil d'alerte. */
export function stockSummary(rows: Row[]) {
  const items = rows.filter(r => r.status !== 'ARCHIVED' && r.data['entryType'] === 'STOCK').map(r => {
    const qty = Number(r.data['stockQty']) || 0, cost = Number(r.data['unitCost']) || 0, min = Number(r.data['minQty']) || 0;
    return { id: r.id, name: String(r.data['name'] ?? r.title), qty, value: qty * cost, low: min > 0 && qty <= min };
  });
  return { items, totalValue: items.reduce((s, i) => s + i.value, 0), low: items.filter(i => i.low) };
}

/**
 * STO-01 : quantité en pièces à partir de cartons. 2 cartons de 12 − 7 pièces sorties = 17.
 * Sans le nombre de pièces par carton, rien n'est converti : on le demande.
 */
export function packQuantity(i: { packs: number; perPack: number | null; loose?: number; out?: number }): { qty: number } | { error: string } {
  const whole = (x: number | undefined) => (Number.isFinite(x) && (x as number) > 0 ? Math.floor(x as number) : 0);
  const packs = whole(i.packs), loose = whole(i.loose), out = whole(i.out);
  if (packs > 0 && (i.perPack === null || !Number.isFinite(i.perPack) || i.perPack < 1)) return { error: 'Écris combien de pièces il y a dans un carton.' };
  const qty = packs * whole(i.perPack ?? 0) + loose - out;
  if (qty < 0) return { error: 'Les pièces sorties dépassent ce qui est en stock.' };
  return { qty };
}

/** STO-05 : délai indicatif avant rupture = quantité ÷ sorties par jour (30 ÷ 3 ≈ 10 jours). Sans sorties connues : null, on demande une estimation. */
export function stockRunoutDays(qty: number, dailyOut: number): number | null {
  if (!Number.isFinite(qty) || !Number.isFinite(dailyOut) || qty < 0 || dailyOut <= 0) return null;
  return Math.floor(qty / dailyOut);
}

/** F40 : étape de relance amiable selon le retard après l'échéance (jours). Jamais de procédure judiciaire automatique. */
export function dunningStage(daysLate: number): 'NONE' | 'COURTEOUS' | 'FIRM' | 'FORMAL_NOTICE' {
  if (daysLate <= 0) return 'NONE';
  if (daysLate <= 15) return 'COURTEOUS';
  if (daysLate <= 45) return 'FIRM';
  return 'FORMAL_NOTICE';
}
export const DUNNING_LABELS = { NONE: 'À jour', COURTEOUS: 'Rappel courtois', FIRM: 'Relance ferme', FORMAL_NOTICE: 'Mise en demeure amiable' } as const;

/** F43 : renouvellement d'une marque (durée 10 ans, OAPI/ARIPO/OMPI et la plupart des offices). */
export function trademarkRenewal(filingDate: string, now = Date.now()) {
  const f = new Date(filingDate + 'T00:00:00Z');
  const due = new Date(Date.UTC(f.getUTCFullYear() + 10, f.getUTCMonth(), f.getUTCDate()));
  while (due.getTime() < now - 183 * DAY) due.setUTCFullYear(due.getUTCFullYear() + 10);
  const daysLeft = Math.ceil((due.getTime() - now) / DAY);
  const state = daysLeft < 0 ? 'GRACE' : daysLeft <= 183 ? 'OPEN' : 'LATER';
  return { dueDate: due.toISOString().slice(0, 10), daysLeft, state } as const;
}
export function trademarkAlerts(rows: Row[], now = Date.now()) {
  return rows.filter(r => r.status !== 'ARCHIVED' && r.data['entryType'] === 'TRADEMARK' && typeof r.data['filingDate'] === 'string')
    .map(r => ({ id: r.id, name: String(r.data['name'] ?? r.title), ...trademarkRenewal(String(r.data['filingDate']), now) }))
    .filter(t => t.state !== 'LATER');
}

/** F52 : pièces généralement demandées pour soumissionner ; chaque point est déclaré ou constaté, jamais certifié. */
export const TENDER_CHECKS = [
  { key: 'registered', label: 'Entreprise immatriculée (preuve officielle enregistrée)' },
  { key: 'tax', label: 'Attestation de régularité fiscale en cours de validité' },
  { key: 'social', label: 'Attestation de régularité sociale (caisse de sécurité sociale)' },
  { key: 'bank', label: 'Relevé d’identité bancaire de l’entreprise' },
  { key: 'references', label: 'Références de marchés ou prestations similaires' },
  { key: 'statements', label: 'États financiers du dernier exercice' },
] as const;
export type TenderKey = typeof TENDER_CHECKS[number]['key'];
export function tenderEligibility(done: Partial<Record<TenderKey, boolean>>) {
  const missing = TENDER_CHECKS.filter(c => !done[c.key]);
  return { ready: missing.length === 0, missing: missing.map(c => c.label), score: Math.round(100 * (TENDER_CHECKS.length - missing.length) / TENDER_CHECKS.length) };
}

/** F03 : sections de la nomenclature internationale CITI/ISIC rév. 4 (Nations unies). La nomenclature nationale reste la référence. */
export const ACTIVITY_SECTIONS = [
  ['A', 'Agriculture, sylviculture et pêche'], ['B', 'Activités extractives'], ['C', 'Activités de fabrication'],
  ['D', 'Production et distribution d’électricité, de gaz et de vapeur'], ['E', 'Distribution d’eau, assainissement, gestion des déchets'],
  ['F', 'Construction'], ['G', 'Commerce de gros et de détail, réparation de véhicules'], ['H', 'Transport et entreposage'],
  ['I', 'Hébergement et restauration'], ['J', 'Information et communication'], ['K', 'Activités financières et d’assurance'],
  ['L', 'Activités immobilières'], ['M', 'Activités spécialisées, scientifiques et techniques'], ['N', 'Activités de services administratifs et d’appui'],
  ['O', 'Administration publique et défense'], ['P', 'Enseignement'], ['Q', 'Santé humaine et action sociale'],
  ['R', 'Arts, spectacles et loisirs'], ['S', 'Autres activités de services'], ['T', 'Activités des ménages employeurs'], ['U', 'Activités des organisations extraterritoriales'],
] as const;
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function searchActivities(q: string) {
  const n = norm(q.trim());
  return n ? ACTIVITY_SECTIONS.filter(([c, l]) => norm(l).includes(n) || norm(c) === n) : ACTIVITY_SECTIONS;
}

/** F51 : appels d'offres suivis dont la date limite tombe dans `days` jours (ou est passée depuis moins de 7 jours). */
export function tenderDeadlines(rows: Row[], now = Date.now(), days = 30) {
  return rows.filter(r => r.status !== 'ARCHIVED' && r.data['entryType'] === 'TENDER' && typeof r.data['tenderDeadline'] === 'string')
    .map(r => ({ id: r.id, name: String(r.data['name'] ?? r.title), buyer: String(r.data['buyer'] ?? ''), deadline: String(r.data['tenderDeadline']), daysLeft: Math.ceil((Date.parse(String(r.data['tenderDeadline']) + 'T23:59:59Z') - now) / DAY) }))
    .filter(t => Number.isFinite(t.daysLeft) && t.daysLeft <= days && t.daysLeft >= -7).sort((a, b) => a.daysLeft - b.daysLeft);
}

const dLeft = (iso: unknown, now: number) => typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? Math.ceil((Date.parse(iso + 'T23:59:59Z') - now) / DAY) : NaN;

/** F29 : prospects ouverts, relances dues (date passée ou dans 7 jours) et montant espéré. */
export function crmPipeline(rows: Row[], now = Date.now()) {
  const items = rows.filter(r => r.status !== 'ARCHIVED' && r.data['entryType'] === 'PROSPECT');
  const open = items.filter(r => r.data['crmStage'] === 'NEW' || r.data['crmStage'] === 'QUOTE');
  const due = open.map(r => ({ id: r.id, name: String(r.data['name'] ?? r.title), date: String(r.data['nextAction'] ?? ''), daysLeft: dLeft(r.data['nextAction'], now) }))
    .filter(x => Number.isFinite(x.daysLeft) && x.daysLeft <= 7).sort((a, b) => a.daysLeft - b.daysLeft);
  const sum = (l: Row[]) => l.reduce((t, r) => t + (Number(r.data['dealAmount']) || 0), 0);
  return { open: open.length, won: items.filter(r => r.data['crmStage'] === 'WON').length, expected: sum(open), due };
}

/** DEV-04 : prochaine action de chaque prospect ouvert — en retard d'abord, puis la plus proche, sans date en dernier. */
export function prospectActions(rows: Row[], today: string) {
  const day = (iso: unknown) => typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY) : null;
  return rows.filter(r => r.status !== 'ARCHIVED' && r.data['entryType'] === 'PROSPECT' && (r.data['crmStage'] === 'NEW' || r.data['crmStage'] === 'QUOTE'))
    .map(r => { const days = day(r.data['nextAction']); return { id: r.id, name: String(r.data['name'] ?? r.title), stage: String(r.data['crmStage']), date: days === null ? null : String(r.data['nextAction']), days,
      action: days === null ? 'Choisir une date de relance' : days < 0 ? 'Relancer maintenant : la date est passée' : r.data['crmStage'] === 'QUOTE' ? 'Relancer pour le devis' : 'Prendre contact' }; })
    .sort((a, b) => (a.days === null ? 1 : 0) - (b.days === null ? 1 : 0) || (a.days ?? 0) - (b.days ?? 0));
}

/** F24 : dettes fournisseurs (commandes non payées) et échéances proches ou dépassées. */
export function supplierDebts(rows: Row[], now = Date.now()) {
  const unpaid = rows.filter(r => r.status !== 'ARCHIVED' && r.data['entryType'] === 'PURCHASE' && r.data['purchaseStage'] !== 'PAID')
    .map(r => ({ id: r.id, name: String(r.data['name'] ?? r.title), supplier: String(r.data['supplier'] ?? ''), amount: Number(r.data['purchaseAmount']) || 0, stage: String(r.data['purchaseStage']), daysLeft: dLeft(r.data['purchaseDue'], now) }));
  return { total: unpaid.reduce((t, x) => t + x.amount, 0), due: unpaid.filter(x => Number.isFinite(x.daysLeft) && x.daysLeft <= 15).sort((a, b) => a.daysLeft - b.daysLeft) };
}

/** F25 : fins de période d'essai et de contrat dans les 30 jours (rappel seulement). */
export function hrDeadlines(rows: Row[], now = Date.now(), days = 30) {
  const out: { id: string; name: string; kind: 'TRIAL' | 'END'; date: string; daysLeft: number }[] = [];
  for (const r of rows) {
    if (r.status === 'ARCHIVED' || r.data['entryType'] !== 'EMPLOYEE') continue;
    const name = String(r.data['name'] ?? r.title);
    for (const [k, kind] of [['trialEnd', 'TRIAL'], ['contractEnd', 'END']] as const) {
      const n = dLeft(r.data[k], now);
      if (Number.isFinite(n) && n >= 0 && n <= days) out.push({ id: r.id + k, name, kind, date: String(r.data[k]), daysLeft: n });
    }
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

/** F46 : préparation au financement, score interne expliqué (jamais un score de crédit officiel). */
export const BANK_CHECKS = [
  { key: 'registered', label: 'Entreprise immatriculée (preuve officielle enregistrée)', weight: 30 },
  { key: 'invoices', label: 'Au moins 3 factures enregistrées', weight: 20 },
  { key: 'paid', label: 'Plus de la moitié des factures payées', weight: 15 },
  { key: 'noLate', label: 'Aucune facture client en retard de plus de 60 jours', weight: 15 },
  { key: 'contracts', label: 'Au moins un contrat enregistré', weight: 10 },
  { key: 'registry', label: 'Registre des associés tenu', weight: 10 },
] as const;
export type BankInput = { registered: boolean; invoices: number; paidInvoices: number; maxDaysLate: number; contracts: number; associates: number };
export function bankReadiness(i: BankInput) {
  const ok: Record<typeof BANK_CHECKS[number]['key'], boolean> = {
    registered: i.registered, invoices: i.invoices >= 3, paid: i.invoices > 0 && i.paidInvoices * 2 > i.invoices,
    noLate: i.maxDaysLate <= 60, contracts: i.contracts >= 1, registry: i.associates >= 1,
  };
  return { score: BANK_CHECKS.reduce((t, c) => t + (ok[c.key] ? c.weight : 0), 0), todo: BANK_CHECKS.filter(c => !ok[c.key]).map(c => c.label) };
}

/** F42 : licences et agréments qui expirent dans `days` jours ou sont expirés. */
export function licenceAlerts(rows: Row[], now = Date.now(), days = 90) {
  return rows.filter(r => r.status !== 'ARCHIVED' && r.data['entryType'] === 'LICENCE')
    .map(r => ({ id: r.id, name: String(r.data['name'] ?? r.title), authority: String(r.data['authority'] ?? ''), date: String(r.data['licenceExpiry'] ?? ''), daysLeft: dLeft(r.data['licenceExpiry'], now) }))
    .filter(x => Number.isFinite(x.daysLeft) && x.daysLeft <= days).sort((a, b) => a.daysLeft - b.daysLeft);
}

/** F34 : dernières cessions de titres inscrites. */
export function recentTransfers(rows: Row[]) {
  return rows.filter(r => r.status !== 'ARCHIVED' && r.data['entryType'] === 'TRANSFER')
    .map(r => ({ id: r.id, from: String(r.data['fromHolder']), to: String(r.data['toHolder']), shares: Number(r.data['sharesMoved']) || 0, date: String(r.data['transferDate'] ?? '') }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** F35 : quorum et majorité d'une assemblée (AUSCGIE, règles par défaut ; les statuts peuvent être plus exigeants).
 * SA : AGO quorum 1/4 sur 1re convocation, aucun sur 2e, majorité des voix exprimées ; AGE quorum 1/2 puis 1/4, majorité 2/3.
 * SARL : ordinaire = plus de la moitié des parts (1re consultation) puis majorité des votes émis ; extraordinaire = 3/4 des parts. */
export type AssemblyInput = { form: 'SA' | 'SARL'; kind: 'AGO' | 'AGE'; second: boolean; presentPct: number; forPct: number };
export function assemblyCheck(i: AssemblyInput) {
  const p = Math.max(0, Math.min(100, i.presentPct)), f = Math.max(0, Math.min(100, i.forPct));
  if (i.form === 'SA') {
    const quorum = i.kind === 'AGO' ? (i.second ? 0 : 25) : (i.second ? 25 : 50);
    const quorumOk = p >= quorum && p > 0;
    const forOfVotes = p ? (100 * f) / p : 0;
    const majorityOk = i.kind === 'AGO' ? forOfVotes > 50 : forOfVotes >= 200 / 3;
    return { quorum, quorumOk, majorityOk, adopted: quorumOk && majorityOk };
  }
  const ok = i.kind === 'AGE' ? f >= 75 : (i.second ? p > 0 && (100 * f) / p > 50 : f > 50);
  return { quorum: 0, quorumOk: p > 0, majorityOk: ok, adopted: p > 0 && ok };
}
