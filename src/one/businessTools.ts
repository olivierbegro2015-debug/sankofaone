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
