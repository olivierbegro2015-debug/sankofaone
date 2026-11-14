// Aperçu des voix natives dans Djeli : seulement les administrateurs CI ou globaux ayant passé le second facteur.
import { describe, expect, it, vi } from 'vitest';

let missing = false;
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {} }));
vi.mock('@/one/authOtp.server', () => ({ secondStepMissing: async () => missing }));
const { voicePreviewStaff } = await import('@/one/nativeVoiceAccess.server');

function ctx(isAdmin: boolean, scopes: string[]) {
  const supabase = {
    rpc: async () => ({ data: isAdmin, error: null }),
    from: (t: string) => ({ select: () => ({ eq: () => (t === 'profiles' ? { maybeSingle: async () => ({ data: { name: 'Olivier' }, error: null }) } : Promise.resolve({ data: scopes.map(scope => ({ scope })), error: null })) }) }),
  };
  return { supabase, userId: 'u1', claims: { session_id: 's1' } } as never;
}

describe('voix en aperçu équipe', () => {
  it('refuses a client account', async () => expect(await voicePreviewStaff(ctx(false, ['ALL']))).toBeNull());
  it('refuses an admin of another country', async () => expect(await voicePreviewStaff(ctx(true, ['GN']))).toBeNull());
  it('accepts a Côte d’Ivoire admin and a global admin', async () => {
    missing = false;
    expect(await voicePreviewStaff(ctx(true, ['CI']))).toEqual({ id: 'u1', name: 'Olivier' });
    expect(await voicePreviewStaff(ctx(true, ['ALL']))).toEqual({ id: 'u1', name: 'Olivier' });
  });
  it('refuses a session that has not passed the second factor', async () => {
    missing = true;
    expect(await voicePreviewStaff(ctx(true, ['CI']))).toBeNull();
    missing = false;
  });
});
