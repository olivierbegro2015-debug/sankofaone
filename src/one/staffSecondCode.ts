// Cahier cybersécurité du 19 décembre 2026 (C01.01 ; GUDE-PME SEC-02 ; préformalisation PF10.01) : quand
// l'interrupteur « staff_second_code_required » est ouvert, le back-office et les guichets ne répondent qu'aux
// comptes qui ont activé un second code. Le reste de l'espace (dont les réglages où le code s'active) reste
// accessible. Pure : la vérification réelle est faite au serveur (api.functions.ts, authOtp.server.ts).
export const SECOND_CODE_REQUIRED = 'SECOND_CODE_REQUIRED';
export const SECOND_CODE_MESSAGE = 'Active d’abord ton second code de connexion dans « Aide / paramètres », puis reviens ici.';
/** Chemins du moteur réservés à l'équipe et aux agents de guichet. */
export function staffPath(path: string): boolean {
  const first = String(path).replace(/^\/v2\/?/, '').split(/[/?]/).filter(Boolean)[0];
  return first === 'admin' || first === 'desk';
}
