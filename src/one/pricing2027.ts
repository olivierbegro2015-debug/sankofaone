import { OSC_FLOOR } from './oscPricing';
// Offres 2027 (CDC-PRICE-2027 V1.0), validées par Olivier le 6 déc. 2026 pour préparation.
// PRÉPARÉ SEULEMENT : rien n'est vendu ni affiché aux clients tant que PRICING_2027_LIVE reste false
// (accord écrit d'Olivier requis). Les prix actuels de payments.ts restent la seule source des paiements.
export const PRICING_2027_LIVE = true; // Olivier, 6 déc. 2026 : appliquer les tarifs 2027 (aucun prélèvement automatique des clients existants).
export const PRICE_VERSION_2027 = 'CDC-PRICE-2027/V1.0';

export type Tier2027 = 'FREE' | 'TPE' | 'PME' | 'BUSINESS_PRO' | 'ENTERPRISE' | 'INSTITUTION';
export const TIER_ORDER: readonly Tier2027[] = ['FREE', 'TPE', 'PME', 'BUSINESS_PRO', 'ENTERPRISE', 'INSTITUTION'];

/** Annuel = 10 mensualités (16,67 % de réduction). */
export const ANNUAL_MONTHS_BILLED = 10;
export const annualPrice = (monthly: number) => monthly * ANNUAL_MONTHS_BILLED;

type Offer = { name: string; monthly: number | null; from: boolean; target: string };
export const OFFERS_2027: Record<Tier2027, Offer> = {
  FREE: { name: 'DÉCOUVERTE', monthly: 0, from: false, target: 'Découverte / informel' },
  TPE: { name: 'TPE', monthly: 5_000, from: false, target: 'Commerce, artisan, microentreprise' },
  PME: { name: 'PME', monthly: 15_000, from: false, target: 'Entreprise structurée' },
  BUSINESS_PRO: { name: 'PRO', monthly: 30_000, from: false, target: 'PME en croissance' },
  ENTERPRISE: { name: 'ENTREPRISE', monthly: 75_000, from: true, target: 'Groupes et multisociétés' },
  INSTITUTION: { name: 'INSTITUTION', monthly: null, from: false, target: 'Banques, États, réseaux (sur devis)' },
};

/** Prix d'une offre pour une périodicité ; null = sur devis/contrat. ENTERPRISE est un prix plancher. */
export function offerPrice(tier: Tier2027, period: 'monthly' | 'annual'): number | null {
  const m = OFFERS_2027[tier].monthly;
  if (m === null) return null;
  return period === 'annual' ? annualPrice(m) : m;
}

/** Les niveaux supérieurs héritent des droits des niveaux inférieurs. */
export const tierIncludes = (have: Tier2027, need: Tier2027) => TIER_ORDER.indexOf(have) >= TIER_ORDER.indexOf(need);

/** Passage à un niveau supérieur : différence mensuelle × jours restants / jours de la période, arrondi au franc supérieur. */
export function upgrade2027(from: Tier2027, to: Tier2027, daysLeft: number, periodDays: number): number | null {
  const a = OFFERS_2027[from].monthly, b = OFFERS_2027[to].monthly;
  if (a === null || b === null || OFFERS_2027[to].from || !tierIncludes(to, from) || from === to) return null;
  if (!Number.isFinite(daysLeft) || !Number.isFinite(periodDays) || periodDays <= 0 || daysLeft <= 0) return 0;
  return Math.ceil((b - a) * Math.min(daysLeft, periodDays) / periodDays);
}

type Quota = { entities: number; users: number; sites: number; entries: number; invoices: number; payroll: number; storageGb: number; ocr: number; djeliText: number; djeliVoiceMin: number };
export const QUOTAS_2027: Record<Exclude<Tier2027, 'INSTITUTION'>, Quota> = {
  FREE: { entities: 1, users: 1, sites: 1, entries: 30, invoices: 10, payroll: 0, storageGb: 0.25, ocr: 5, djeliText: 20, djeliVoiceMin: 5 },
  TPE: { entities: 1, users: 2, sites: 1, entries: 500, invoices: 200, payroll: 0, storageGb: 2, ocr: 20, djeliText: 100, djeliVoiceMin: 15 },
  PME: { entities: 1, users: 5, sites: 1, entries: 3_000, invoices: 1_000, payroll: 10, storageGb: 10, ocr: 100, djeliText: 300, djeliVoiceMin: 60 },
  BUSINESS_PRO: { entities: 1, users: 10, sites: 3, entries: 15_000, invoices: 5_000, payroll: 50, storageGb: 30, ocr: 500, djeliText: 1_000, djeliVoiceMin: 180 },
  ENTERPRISE: { entities: 5, users: 25, sites: 10, entries: 50_000, invoices: 20_000, payroll: 100, storageGb: 100, ocr: 1_500, djeliText: 3_000, djeliVoiceMin: 600 },
};
/** Alertes à 80 % et 100 % ; jamais de dépassement payant sans accord. */
export const quotaAlert = (used: number, limit: number): null | 80 | 100 => (limit <= 0 ? null : used >= limit ? 100 : used >= limit * 0.8 ? 80 : null);

export const EXTENSIONS_2027 = { EXTRA_USER: 2_000, PAYROLL_10: 5_000, EXTRA_SITE: 5_000, EXTRA_ENTITY_ENTERPRISE: 15_000, STORAGE_10GB: 2_000 } as const;

/** Honoraires de formalisation et modifications (prix de départ, hors frais officiels, capital et débours). */
export const SERVICES_2027 = {
  FORM_EI: { amount: 20_000, from: false }, FORM_SARL: { amount: 35_000, from: true }, FORM_SAS: { amount: 50_000, from: true },
  FORM_GIE: { amount: 40_000, from: true }, FORM_COOP: { amount: 50_000, from: true }, FORM_ASSOC: { amount: OSC_FLOOR, from: true },
  FORM_SA: { amount: 150_000, from: true }, FORM_BRANCH: { amount: 100_000, from: true }, FORM_FOREIGN: { amount: 150_000, from: true },
  MOD_SIMPLE: { amount: 20_000, from: false }, MOD_COMPLEX: { amount: 50_000, from: true },
} as const;

/** Migration : un devis ou abonnement existant garde son prix historique jusqu'à son échéance. */
export function priceForExisting(historicAmount: number, validUntil: number, now: number, newAmount: number): number {
  return now <= validUntil ? historicAmount : newAmount;
}
