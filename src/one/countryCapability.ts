// Country capability registry (V5 « Country Packs »). Browser-safe and deterministic.
// Being listed in COUNTRIES, or having a confirmed portal in NATIONAL_FORMALIZATION, is NOT a
// green light for automated filing or for generating local legal acts. Only the Côte d'Ivoire
// pilot has versioned local templates; every other country falls back to assisted support.
import { COUNTRIES, NATIONAL_FORMALIZATION, countryPack } from './countries';

export const CAPABILITY_VERSION = '2026-11-07';

export type LegalBase = 'OHADA' | 'NATIONAL';
export type ServiceLevel = 'PILOT' | 'ASSISTED';

export interface CountryCapability {
  code: string;
  name: string;
  currency: string;
  legalBase: LegalBase;
  /** PILOT = dossier preparation available; ASSISTED = discovery, orientation and expert support. */
  level: ServiceLevel;
  authority: string | null;
  authorityConfirmed: boolean;
  source: string | null;
  /** Constitution rules are applied per legal form only where validated. */
  constitutionRules: 'BY_FORM' | 'TO_VALIDATE';
  /** Local legal templates: versioned (validated pilot), OHADA uniform acts only, or none. */
  templates: 'VERSIONED' | 'UNIFORM_ACTS_ONLY' | 'NONE';
  /** Automated filing always stays blocked without a signed agreement and authorised connector. */
  automatedFiling: 'BLOCKED_NO_AUTHORIZATION';
  /** Whether Sankofa may generate local legal acts for this country. */
  localActs: boolean;
}

const PILOT = new Set(['CI']);

export function countryCapability(code: string): CountryCapability | null {
  const c = countryPack(code.toUpperCase());
  if (!c) return null;
  const nat = NATIONAL_FORMALIZATION[c.code];
  const pilot = PILOT.has(c.code);
  return {
    code: c.code,
    name: c.name,
    currency: c.currency,
    legalBase: c.ohada ? 'OHADA' : 'NATIONAL',
    level: pilot ? 'PILOT' : 'ASSISTED',
    authority: nat?.authority ?? null,
    authorityConfirmed: Boolean(nat?.confirmed),
    source: nat?.source ?? null,
    constitutionRules: pilot ? 'BY_FORM' : 'TO_VALIDATE',
    templates: pilot ? 'VERSIONED' : c.ohada ? 'UNIFORM_ACTS_ONLY' : 'NONE',
    automatedFiling: 'BLOCKED_NO_AUTHORIZATION',
    localActs: pilot,
  };
}

export const ALL_CAPABILITIES: CountryCapability[] = COUNTRIES.map(c => countryCapability(c.code)!);

/** Short label shown under each country: "OHADA · XOF" or "Droit national · NGN". */
export const capabilityTag = (cap: Pick<CountryCapability, 'legalBase' | 'currency'>, nationalLabel = 'Droit national') =>
  `${cap.legalBase === 'OHADA' ? 'OHADA' : nationalLabel} · ${cap.currency}`;
