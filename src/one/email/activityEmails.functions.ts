import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { EMAIL_KINDS, emailEnabled, type EmailKind } from './activityEmails';

// Client choices for activity e-mails. Signed-in user only; the second factor is required to change them.
const sessionOf = (claims: unknown) => { const s = (claims as { session_id?: unknown } | undefined)?.session_id; return typeof s === 'string' ? s : undefined; };

export type EmailSettings = {
  address: string | null;
  kinds: { id: EmailKind; enabled: boolean }[];
  recent: { kind: EmailKind; status: string; createdAt: string }[];
};

export const getEmailSettings = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EmailSettings> => {
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const { emailPrefs } = await import('./activityEmails.server');
    const { deliverableEmail } = await import('./activityEmails');
    const { WA_EMAIL_DOMAIN } = await import('../authOtp');
    const [prefs, { data: u }, { data: recent }] = await Promise.all([
      emailPrefs(db, context.userId),
      db.auth.admin.getUserById(context.userId),
      db.from('email_notification_log').select('kind, status, created_at').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(10),
    ]);
    const email = u?.user?.email ?? null;
    return {
      address: deliverableEmail(email, WA_EMAIL_DOMAIN) ? email : null,
      kinds: EMAIL_KINDS.map(id => ({ id, enabled: emailEnabled(prefs, id) })),
      recent: (recent ?? []).map(r => ({ kind: r.kind as EmailKind, status: r.status, createdAt: r.created_at })),
    };
  });

export const setEmailPref = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ kind: z.enum(['dossier_received', 'appointment_reminder']), enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; message: string }> => {
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const { secondStepMissing } = await import('../authOtp.server');
    if (await secondStepMissing(db, context.userId, sessionOf(context.claims))) return { ok: false, message: 'Confirme d’abord ton code de connexion.' };
    const { error } = await db.from('email_notification_prefs').upsert({ user_id: context.userId, kind: data.kind, enabled: data.enabled, updated_at: new Date().toISOString() }, { onConflict: 'user_id,kind' });
    if (error) return { ok: false, message: 'Enregistrement impossible. Réessaie.' };
    return { ok: true };
  });
