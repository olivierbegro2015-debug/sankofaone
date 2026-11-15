// Server-only dependencies of the passkey server functions (loaded inside handlers only).
export async function passkeyDeps() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { ipHash, securityEvent, secondStepMissing } = await import('./authOtp.server');
  const { sha256Hex } = await import('./whatsapp.server');
  const { getRequestHeader } = await import('@tanstack/react-start/server');
  const wa = await import('@simplewebauthn/server');
  const { isoBase64URL } = await import('@simplewebauthn/server/helpers');
  return { db: supabaseAdmin, ipHash, securityEvent, secondStepMissing, sha256Hex, getRequestHeader, wa, isoBase64URL };
}
export type Deps = Awaited<ReturnType<typeof passkeyDeps>>;
