// Sign-in alerts (browser-safe rules): a readable device label from the browser identity, and whether a sign-in
// deserves an alert. The first device of an account is only remembered (that is the sign-up itself).
export function deviceLabel(ua: string): string {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navigateur';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'appareil inconnu';
  return `${browser} · ${os}`;
}
/** Browser family + OS only (not the version): an update does not look like a new device. */
export const deviceFingerprint = (ua: string) => deviceLabel(ua);

export type KnownDevice = { device_hash: string; country: string | null };
export function loginAlertNeeded(known: KnownDevice[], hash: string, country: string | null): 'NONE' | 'NEW_DEVICE' | 'NEW_COUNTRY' {
  if (!known.length) return 'NONE';
  if (!known.some(k => k.device_hash === hash)) return 'NEW_DEVICE';
  if (country && !known.some(k => k.country === country)) return 'NEW_COUNTRY';
  return 'NONE';
}
