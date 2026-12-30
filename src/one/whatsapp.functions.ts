import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { LINK_CODE_ALPHABET, LINK_CODE_LENGTH, LINK_CODE_TTL_MS, maskWa } from './whatsappBot';
import { sessionOf } from './sessionClaims';

// Account ↔ WhatsApp number link: the signed-in user gets a one-time code and sends it from the phone,
// which proves control of both the account and the number. Only hashes of codes are stored.


export const whatsappChannelStatus = createServerFn({ method: 'POST' }).handler(async (): Promise<{ operational: boolean; number: string }> => {
  // "Operational" only when Meta itself answers that the number is live on the Cloud API.
  const { liveWhatsappStatus } = await import('./whatsapp.server');
  const { waMeDigits } = await import('./whatsappReadiness');
  const live = await liveWhatsappStatus();
  if (!live.connected) return { operational: false, number: '' };
  const number = waMeDigits(process.env['WHATSAPP_PUBLIC_NUMBER'] ?? '') || waMeDigits(live.display);
  return { operational: Boolean(number), number };
});

async function requireAdmin(context: { supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: unknown; error: unknown }> }; userId: string; claims: unknown }) {
  // Role read as the caller (RLS), before any privileged access.
  const { data: isAdmin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (error || isAdmin !== true) throw new Error('Accès réservé à l’administration.');
  // The WhatsApp number and its templates are shared by every country: global admins only.
  const { assertGlobalAdmin } = await import('./adminScope');
  await assertGlobalAdmin(context.supabase as never, context.userId);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { secondStepMissing } = await import('./authOtp.server');
  if (await secondStepMissing(supabaseAdmin, context.userId, sessionOf(context.claims))) throw new Error('Confirme d’abord ton code de connexion.');
  return supabaseAdmin;
}

/** Admin checklist: real Meta answers + our own webhook challenge. Never returns a secret value. */
export const whatsappAdminDiagnostics = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireAdmin(context as never);
    const { collectWhatsappFacts } = await import('./whatsapp.server');
    const { waChecklist, waConnected } = await import('./whatsappReadiness');
    const { publicBaseUrl } = await import('./publicUrl');
    const { processPendingDeliveries } = await import('./whatsappInbox.server');
    const recovered = await processPendingDeliveries(db, { limit: 20, budgetMs: 4000 }); // admin visit also drains unfinished deliveries
    const [facts, pending] = await Promise.all([collectWhatsappFacts(db), db.from('whatsapp_webhook_events').select('delivery_id', { count: 'exact', head: true }).is('processed_at', null)]);
    const { data: own, error: ownErr } = await db.from('whatsapp_contacts').select('wa_id,last_inbound_at,opted_out_at').eq('user_id', context.userId).maybeSingle();
    if (pending.error || ownErr) throw new Error('Lecture impossible. Réessaie.');
    return {
      checkedAt: new Date().toISOString(),
      connected: waConnected(facts),
      mode: facts.mode,
      inbox: { pending: pending.count ?? 0, recovered: recovered.processed },
      webhookUrl: `${publicBaseUrl()}/api/public/whatsapp/webhook`,
      checks: waChecklist(facts),
      secrets: facts.secrets,
      templates: facts.templates?.ok ? facts.templates.list.slice(0, 60) : [],
      ownNumber: own ? { masked: maskWa(own.wa_id), lastInboundAt: own.last_inbound_at as string | null, optedOut: Boolean(own.opted_out_at) } : null,
    };
  });

/** Free-form test message, only to the admin's own linked number, only inside the 24-hour window, never after STOP. */
export const whatsappAdminTestSend = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean; message: string }> => {
    const db = await requireAdmin(context as never);
    const { insideServiceWindow } = await import('./whatsappReadiness');
    const { data: own, error } = await db.from('whatsapp_contacts').select('wa_id,last_inbound_at,opted_out_at').eq('user_id', context.userId).maybeSingle();
    if (error) return { ok: false, message: 'Lecture impossible pour le moment.' };
    if (!own) return { ok: false, message: 'Relie d’abord ton propre numéro (Paramètres → WhatsApp).' };
    if (own.opted_out_at) return { ok: false, message: 'Ton numéro a écrit STOP : aucun envoi.' };
    if (!insideServiceWindow(own.last_inbound_at as string | null)) return { ok: false, message: 'Écris d’abord « bonjour » au numéro SANKOFA ONE depuis ton téléphone (fenêtre de 24 h).' };
    const { sendWhatsAppText } = await import('./whatsapp.server');
    const sent = await sendWhatsAppText(own.wa_id, 'Test SANKOFA ONE : l’envoi depuis l’application fonctionne. Écris MENU pour utiliser l’assistant.');
    return sent.sent ? { ok: true, message: `Message envoyé au ${maskWa(own.wa_id)}.` } : { ok: false, message: `Meta a refusé l’envoi (${sent.code}).` };
  });

export const whatsappLinkStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ linked: boolean; number: string; linkedAt: string | null; operational: boolean }> => {
    const { whatsappConfigured } = await import('./whatsapp.server');
    const { data, error } = await context.supabase.from('whatsapp_contacts').select('wa_id,linked_at').eq('user_id', context.userId).maybeSingle();
    if (error) throw new Error('Lecture impossible. Réessaie.');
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
    const { data: unlinked, error } = await supabaseAdmin.from('whatsapp_contacts').update({ user_id: null, linked_at: null }).eq('user_id', context.userId).select('wa_id');
    if (!error) {
      const { cancelRepliesFor } = await import('./whatsappReplies.server');
      await cancelRepliesFor(supabaseAdmin as never, (unlinked ?? []).map(r => String(r.wa_id)));
    }
    return { ok: !error };
  });
