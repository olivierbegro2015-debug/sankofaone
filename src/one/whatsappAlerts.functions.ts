import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { ALERT_MODULES, ALERT_TYPES, WA_ALERTS, type AlertModule } from './whatsappAlerts';
import { sessionOf } from './sessionClaims';

// Client choices for WhatsApp alerts per module. Signed-in user only; the second factor is required to change them.
const uuid = z.string().regex(/^[0-9a-f-]{36}$/i);

export type WaAlertSettings = {
  linked: boolean; optedOut: boolean; consent: boolean | null; channel: boolean;
  modules: { id: AlertModule; inUse: boolean; enabled: boolean; types: string[] }[];
  recent: { type: string; status: string; delivery: string | null; createdAt: string }[];
};

export const getWaAlertSettings = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ businessId: uuid }).parse(d))
  .handler(async ({ data, context }): Promise<WaAlertSettings> => {
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const { data: member, error: memberErr } = await db.from('memberships').select('role').eq('user_id', context.userId).eq('business_id', data.businessId).neq('role', 'CASHIER').maybeSingle();
    if (memberErr) throw new Error('Tes réglages WhatsApp n’ont pas pu être lus. Réessaie dans un instant.');
    if (!member) throw new Error('Cette entreprise ne fait pas partie de tes accès actifs.');
    const { alertContext } = await import('./notify.server');
    const { moduleInUse } = await import('./whatsappAlerts');
    const { activePlan, companyFormed } = await import('./payments');
    const ctx = await alertContext(db, context.userId, data.businessId);
    const reads = await Promise.all([
      db.from('whatsapp_contacts').select('wa_id, opted_out_at').eq('user_id', context.userId).maybeSingle(),
      db.from('user_consents').select('granted').eq('user_id', context.userId).eq('purpose', 'whatsapp_updates').maybeSingle(),
      db.from('records').select('kind, status').eq('business_id', data.businessId).eq('kind', 'formalizations').eq('status', 'OFFICIAL_PROOF_RECORDED').limit(1),
      db.from('payments').select('product, status, created_at, paid_at').eq('business_id', data.businessId).in('product', ['TPE', 'PME', 'TPE_AN', 'PME_AN', 'UPGRADE']).eq('status', 'PAID'),
      db.from('whatsapp_alert_outbox').select('alert_type, status, delivery_status, created_at').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(10),
    ]);
    // Lecture impossible : on affiche une erreur de chargement, jamais un faux « non relié » ou « pas encore utilisé ».
    if (reads.some(r => r.error)) throw new Error('Tes réglages WhatsApp n’ont pas pu être lus. Réessaie dans un instant.');
    const [{ data: contact }, { data: consent }, { data: recs }, { data: pays }, { data: recent }] = reads;
    const formed = companyFormed((recs ?? []) as { kind: string; status: string }[]);
    const plan = activePlan((pays ?? []) as { product: string; status: string; created_at: string }[]);
    const { whatsappConfigured } = await import('./whatsapp.server');
    return {
      linked: Boolean(contact?.wa_id), optedOut: Boolean(contact?.opted_out_at), consent: consent ? Boolean(consent.granted) : null,
      channel: whatsappConfigured() && process.env['WHATSAPP_ALERT_TEMPLATES_APPROVED'] === 'true',
      modules: ALERT_MODULES.map(m => ({ id: m, inUse: moduleInUse(m, formed, plan), enabled: ctx.enabled(m), types: ALERT_TYPES.filter(t => WA_ALERTS[t].module === m).map(t => WA_ALERTS[t].label) })),
      recent: (recent ?? []).map(r => ({ type: WA_ALERTS[r.alert_type as keyof typeof WA_ALERTS]?.label ?? r.alert_type, status: r.status, delivery: r.delivery_status, createdAt: r.created_at })),
    };
  });

export const setWaAlertPref = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ module: z.enum(['CREATE', 'MANAGE', 'SECURE', 'GROW']), enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; message: string }> => {
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const { secondStepMissing } = await import('./authOtp.server');
    if (await secondStepMissing(db, context.userId, sessionOf(context.claims))) return { ok: false, message: 'Confirme d’abord ton code de connexion.' };
    const { error } = await db.from('whatsapp_alert_prefs').upsert({ user_id: context.userId, module: data.module, enabled: data.enabled, updated_at: new Date().toISOString() }, { onConflict: 'user_id,module' });
    if (error) return { ok: false, message: 'Enregistrement impossible. Réessaie.' };
    // Turning a module off also drops its alerts still waiting to be sent.
    if (!data.enabled) await db.from('whatsapp_alert_outbox').update({ status: 'SKIPPED', last_error: 'MODULE_DISABLED' }).eq('user_id', context.userId).eq('module', data.module).eq('status', 'PENDING');
    return { ok: true };
  });
