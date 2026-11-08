import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { LINK_CODE_ALPHABET, LINK_CODE_LENGTH, LINK_CODE_TTL_MS, maskWa } from './whatsappBot';

// Account ↔ WhatsApp number link: the signed-in user gets a one-time code and sends it from the phone,
// which proves control of both the account and the number. Only hashes of codes are stored.

const sessionOf = (claims: unknown) => { const s = (claims as { session_id?: unknown } | undefined)?.session_id; return typeof s === 'string' ? s : undefined; };

export const whatsappChannelStatus = createServerFn({ method: 'POST' }).handler(async (): Promise<{ operational: boolean; number: string }> => {
  const { whatsappConfigured } = await import('./whatsapp.server');
  const number = (process.env['WHATSAPP_PUBLIC_NUMBER'] ?? '').replace(/[^0-9+]/g, '').slice(0, 20);
  return { operational: whatsappConfigured(), number: whatsappConfigured() ? number : '' };
});

export const whatsappLinkStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ linked: boolean; number: string; linkedAt: string | null; operational: boolean }> => {
    const { whatsappConfigured } = await import('./whatsapp.server');
    const { data } = await context.supabase.from('whatsapp_contacts').select('wa_id,linked_at').eq('user_id', context.userId).maybeSingle();
    return { linked: Boolean(data), number: data ? maskWa(data.wa_id) : '', linkedAt: data?.linked_at ?? null, operational: whatsappConfigured() };
  });

export const whatsappCreateLinkCode = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: true; code: string; expiresAt: string } | { ok: false; message: string }> => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { secondStepMissing } = await import('./authOtp.server');
    if (await secondStepMissing(supabaseAdmin, context.userId, sessionOf(context.claims))) return { ok: false, message: 'Confirme d’abord ton code de connexion.' };
    const { sha256Hex } = await import('./whatsapp.server');
    const bytes = crypto.getRandomValues(new Uint8Array(LINK_CODE_LENGTH));
    const code = Array.from(bytes, b => LINK_CODE_ALPHABET[b % LINK_CODE_ALPHABET.length]).join('');
    const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS).toISOString();
    const { error: purge } = await supabaseAdmin.from('whatsapp_link_codes').delete().eq('user_id', context.userId).is('consumed_at', null);
    if (purge) return { ok: false, message: 'Code indisponible pour le moment.' };
    const { error } = await supabaseAdmin.from('whatsapp_link_codes').insert({ user_id: context.userId, code_hash: await sha256Hex(`wa-link:${code}`), expires_at: expiresAt });
    if (error) return { ok: false, message: 'Code indisponible pour le moment.' };
    return { ok: true, code, expiresAt };
  });

export const whatsappUnlink = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean }> => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('whatsapp_contacts').update({ user_id: null, linked_at: null }).eq('user_id', context.userId);
    return { ok: !error };
  });
