// V5.1 § 10 — country × service × channel matrix. Browser-safe and deterministic: it reads the versioned
// country capability, service level and legal-act rules, and never authorises a filing by itself.
import { COUNTRIES } from './countries';
import { countryCapability, CAPABILITY_VERSION } from './countryCapability';
import { serviceLevel } from './serviceLevel';
import { autoActsCountry } from './nationalLaw';
import { globalActsCountry } from './globalLaw';

export const MATRIX_VERSION = `V51-MATRIX-${CAPABILITY_VERSION}`;
export type Service = 'INFORMATION' | 'DIAGNOSTIC_VALIDE' | 'DOSSIER_ASSISTE' | 'GENERATION_VALIDEE' | 'DEPOT_AUTORISE';
export const SERVICES: [Service, string][] = [
  ['INFORMATION', 'Information'], ['DIAGNOSTIC_VALIDE', 'Diagnostic validé'], ['DOSSIER_ASSISTE', 'Dossier assisté'],
  ['GENERATION_VALIDEE', 'Génération validée'], ['DEPOT_AUTORISE', 'Dépôt autorisé'],
];
/** VALIDATED = versioned and reviewed; PREPARATORY = draft or pre-diagnostic to validate; STAFF = done by the team under mandate. */
export type ServiceState = 'VALIDATED' | 'PREPARATORY' | 'STAFF' | 'UNAVAILABLE';
export const SERVICE_STATE_LABEL: Record<ServiceState, string> = { VALIDATED: 'Validé', PREPARATORY: 'Préparatoire', STAFF: 'Par l’équipe', UNAVAILABLE: '—' };
export type Channel = 'web' | 'mobile' | 'whatsapp' | 'partner';
export const CHANNELS: [Channel, string][] = [['web', 'Web'], ['mobile', 'Mobile'], ['whatsapp', 'WhatsApp'], ['partner', 'Partenaires']];
export type ChannelState = 'ACTIVE' | 'DEMO' | 'NONE';
export const CHANNEL_STATE_LABEL: Record<ChannelState, string> = { ACTIVE: 'Actif', DEMO: 'Démonstration', NONE: '—' };
export type MatrixRow = { code: string; name: string; legalBase: 'OHADA' | 'NATIONAL'; tier: string; services: Record<Service, ServiceState>; channels: Record<Channel, ChannelState> };
/** Server-checked facts: WhatsApp counts as active only when configured AND a real message was processed. */
export type MatrixContext = { whatsappVerified: boolean; partnersByCountry: Readonly<Record<string, number>> };

export function matrixRow(code: string, ctx: MatrixContext): MatrixRow | null {
  const cap = countryCapability(code);
  if (!cap) return null;
  const tier = serviceLevel(cap.code).tier;
  const pilot = cap.level === 'PILOT';
  const acts = autoActsCountry(cap.code) || globalActsCountry(cap.code);
  return {
    code: cap.code, name: cap.name, legalBase: cap.legalBase, tier,
    services: {
      INFORMATION: cap.authorityConfirmed ? 'VALIDATED' : 'PREPARATORY',
      // Only the pilot's diagnostic rules are reviewed; elsewhere the result is a pre-diagnostic.
      DIAGNOSTIC_VALIDE: pilot ? 'VALIDATED' : 'PREPARATORY',
      DOSSIER_ASSISTE: pilot ? 'VALIDATED' : tier === 'ACCOMPAGNEMENT' ? 'STAFF' : 'UNAVAILABLE',
      GENERATION_VALIDEE: cap.localActs ? 'VALIDATED' : acts ? 'PREPARATORY' : 'UNAVAILABLE',
      // No official connector is authorised: filing is always done by the team, under the client's mandate.
      DEPOT_AUTORISE: tier === 'INFORMATION' ? 'UNAVAILABLE' : 'STAFF',
    },
    channels: {
      web: 'ACTIVE', mobile: 'ACTIVE',
      whatsapp: ctx.whatsappVerified ? 'ACTIVE' : 'DEMO',
      partner: (ctx.partnersByCountry[cap.code] ?? 0) > 0 ? 'ACTIVE' : 'NONE',
    },
  };
}

export const capabilityMatrix = (ctx: MatrixContext): MatrixRow[] => COUNTRIES.map(c => matrixRow(c.code, ctx)).filter((r): r is MatrixRow => Boolean(r));
