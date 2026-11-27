// Browser-safe, fail-closed configuration for the isolated v1 sandbox adapter.
export const CINETPAY_V1_SANDBOX = 'https://api.cinetpay.net';
export const CINETPAY_V1_CHECKOUT = 'https://secure.cinetpay.net';

export async function sandboxTestReference(userId: string, batchId: string, index: number) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${userId}:${batchId}:${index}`));
  return `SNK${Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('').slice(0, 26).toUpperCase()}`;
}

export function cinetpayV1Config(env: Record<string, string | undefined>) {
  const key = env['CINETPAY_API_KEY']?.trim();
  const password = env['CINETPAY_API_PASSWORD'];
  const relay = env['CINETPAY_RELAY_URL']?.trim();
  const token = env['CINETPAY_RELAY_TOKEN'];
  if (env['CINETPAY_ENVIRONMENT'] !== 'sandbox' || !key?.startsWith('sk_test_') || !password || !relay || !token || token.length < 32) return null;
  try {
    const url = new URL(relay);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') return null;
    return { key, password, relay: url.origin, token, environment: 'sandbox' as const };
  } catch { return null; }
}