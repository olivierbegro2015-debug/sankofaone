/** Jeton de suivi signé : identifiant du document + HMAC serveur, impossible à fabriquer sans le secret. */
import { publicBaseUrl } from './publicUrl';
/** Public tracking address, from SANKOFA_PUBLIC_URL (never a preview or another project's host). */
export const trackingBase = () => `${publicBaseUrl()}/suivi/`;
const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function sig(id: string) {
  const secret = process.env['TRACKING_SECRET'];
  if (!secret) throw new Error('Suivi indisponible');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`doc:${id}`))).slice(0, 32);
}
export async function trackingToken(id: string) { return `${id}.${await sig(id)}`; }
export async function verifyTrackingToken(token: string): Promise<string | null> {
  const m = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{32})$/i.exec(token);
  if (!m) return null;
  const expected = await sig(m[1]!);
  let diff = 0; for (let i = 0; i < 32; i++) diff |= expected.charCodeAt(i) ^ m[2]!.charCodeAt(i);
  return diff === 0 ? m[1]! : null;
}
