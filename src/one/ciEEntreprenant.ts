// Adapter « ci_eentreprenant » (CDC e-Entreprenant § 8). INTERNAL contract only: it does not reproduce any
// e-Entreprenant API and must never be used to claim that an external service exists.
import { FEATURES } from './featureFlags';
import { NATIONAL_CONFIGS, entreprenantEnabled } from './entrepreneurStatus';

export type IntegrationMode = 'NONE' | 'REDIRECT' | 'API_AUTHORIZED' | 'INSTITUTIONAL_PARTNER';
export type ApiAuthorization = { credentials: boolean; conventionReference: string | null };

/** Mode A (REDIRECT) by default. API_AUTHORIZED needs the server flag, server credentials AND a written convention. */
export function integrationMode(country: string, auth: ApiAuthorization = { credentials: false, conventionReference: null }): IntegrationMode {
  if (!entreprenantEnabled(country)) return 'NONE';
  if (country === 'CI' && FEATURES.eentreprenant_api_ci && auth.credentials && auth.conventionReference) return 'API_AUTHORIZED';
  return 'REDIRECT';
}

/** No API connector exists in this version: an authorized mode still falls back to controlled redirection. */
export function effectiveMode(country: string, auth?: ApiAuthorization): IntegrationMode {
  const mode = integrationMode(country, auth);
  return mode === 'API_AUTHORIZED' ? 'REDIRECT' : mode;
}

export function integrationCapabilities(country: string) {
  const config = NATIONAL_CONFIGS[country];
  const mode = effectiveMode(country);
  return { mode, officialUrl: mode === 'REDIRECT' ? config?.officialUrl ?? null : null, officialLabel: config?.officialLabel ?? null, authority: config?.authority ?? null, apiAvailable: false as const };
}
