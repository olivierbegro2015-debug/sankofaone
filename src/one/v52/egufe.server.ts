// V5.2 § 8.4 — e-GUFE port. The interface follows the proposed (non-official) contract; no method calls the CEPICI:
// without an official interface contract, a signed agreement and credentials, every call is refused (AT-14).
import { EGUFE_VERSION, egufeCanSubmit, parseEgufeMode, type EgufeMode } from './egufe';

export const egufeMode = (): EgufeMode => parseEgufeMode(process.env['EGUFE_MODE']);
export const egufeCredentials = () => Boolean(process.env['EGUFE_API_URL'] && process.env['EGUFE_API_KEY']);

export class EgufeUnavailable extends Error { constructor(public code: string, message: string) { super(message); } }

export function healthCheck() {
  const mode = egufeMode();
  return { version: EGUFE_VERSION, mode, credentials: egufeCredentials(), canSubmit: egufeCanSubmit(mode, egufeCredentials()), contractReceived: false };
}

/** Refused until LIVE_AUTHORIZED and an official interface contract is implemented; never simulated. */
export async function submitDossier(_dossier: { reference: string; idempotencyKey: string }): Promise<never> {
  const mode = egufeMode();
  if (!egufeCanSubmit(mode, egufeCredentials())) throw new EgufeUnavailable('EGUFE_OFF', 'Connexion e-GUFE désactivée : aucune convention ni habilitation. Exporte le dossier ou utilise le guichet officiel.');
  throw new EgufeUnavailable('EGUFE_CONTRACT_MISSING', 'Contrat d’interface e-GUFE officiel non reçu : aucune transmission n’est simulée.');
}
