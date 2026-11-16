// Message d'erreur montré à la personne : jamais un message technique brut.
// Les erreurs du serveur Sankofa (avec un statut) et nos propres messages passent ; les erreurs du navigateur sont remplacées.
const TECHNICAL = /fetch|network|undefined|null|JSON|token|Server function|status \d|\b[A-Z][a-zA-Z]+Error\b|^[A-Z_]{4,}$/;
export function userErrorText(e: unknown, fallback: string): string {
  if (!(e instanceof Error) || !e.message.trim()) return fallback;
  const fromServer = typeof (e as { status?: unknown }).status === 'number';
  if (!fromServer && (e instanceof TypeError || e instanceof SyntaxError || e instanceof RangeError || e instanceof ReferenceError)) return fallback;
  return TECHNICAL.test(e.message) ? fallback : e.message;
}

/** True when the request never reached the server (network cut, offline): not a sign-in problem. */
export function isConnectionCut(e: unknown, online: boolean = typeof navigator === 'undefined' ? true : navigator.onLine): boolean {
  if (!online) return true;
  if (!(e instanceof Error)) return false;
  if (typeof (e as { status?: unknown }).status === 'number') return false;
  return e instanceof TypeError || /failed to fetch|networkerror|network request failed|load failed|err_internet|err_network/i.test(e.message);
}
