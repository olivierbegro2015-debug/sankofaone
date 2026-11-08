import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { CONSENTS, PRIVACY_VERSION, redactExport, type ConsentPurpose } from './privacy';

// « Mes données »: consents, full personal-data export (JSON) and the data summary. Deletion is
// deleteMyAccount in account.functions.ts. Every call is scoped to the signed-in user.

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string };
const sessionOf = (claims: unknown) => { const s = (claims as { session_id?: unknown } | undefined)?.session_id; return typeof s === 'string' ? s : undefined; };
const emailOf = (claims: unknown) => { const e = String((claims as { email?: unknown } | undefined)?.email ?? '').toLowerCase(); return e.endsWith('@whatsapp.sankofa-one.invalid') ? '' : e; };

async function admin() { return (await import('@/integrations/supabase/client.server')).supabaseAdmin; }

/** Current choice per purpose; without a saved choice the real state is read (newsletter row, WhatsApp opt-out). */
async function currentConsents(db: Awaited<ReturnType<typeof admin>>, userId: string, email: string) {
  const [{ data: rows }, { data: news }, { data: wa }] = await Promise.all([
    db.from('user_consents').select('purpose,granted,updated_at').eq('user_id', userId),
    email ? db.from('newsletter_subscribers').select('id').eq('email', email).maybeSingle() : Promise.resolve({ data: null }),
    db.from('whatsapp_contacts').select('opted_out_at').eq('user_id', userId).maybeSingle(),
  ]);
  const saved = new Map((rows ?? []).map(r => [r.purpose as string, r]));
  return CONSENTS.map(c => {
    const s = saved.get(c.id);
    const fallback = c.id === 'marketing_email' ? Boolean(news) : c.id === 'whatsapp_updates' ? Boolean(wa && !wa.opted_out_at) : false;
    return { id: c.id, granted: s ? Boolean(s.granted) : fallback, updatedAt: (s?.updated_at as string | undefined) ?? null, available: c.id !== 'whatsapp_updates' || Boolean(wa) };
  });
}

export const myDataSummary = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const uid = context.userId;
    const count = async (table: string, col = 'user_id') => (await db.from(table as 'notifications').select('*', { count: 'exact', head: true }).eq(col, uid)).count ?? 0;
    const [consents, businesses, payments, notifications] = await Promise.all([currentConsents(db, uid, emailOf(context.claims)), count('memberships'), count('payments'), count('notifications')]);
    return { consents, counts: { businesses, payments, notifications }, policyVersion: PRIVACY_VERSION };
  });

export const setConsent = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ purpose: z.enum(['marketing_email', 'whatsapp_updates', 'product_research']), granted: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<Result> => {
    const db = await admin();
    const uid = context.userId;
    const purpose: ConsentPurpose = data.purpose;
    const now = new Date().toISOString();
    // Apply the choice where it takes effect, then record it.
    if (purpose === 'marketing_email') {
      const email = emailOf(context.claims);
      if (!email) return { ok: false, message: 'Aucune adresse e-mail sur ce compte.' };
      const { error } = data.granted
        ? await db.from('newsletter_subscribers').upsert({ email, consent_at: now }, { onConflict: 'email' })
        : await db.from('newsletter_subscribers').delete().eq('email', email);
      if (error) return { ok: false, message: 'Enregistrement impossible. Réessaie.' };
    }
    if (purpose === 'whatsapp_updates') {
      const { data: rows, error } = await db.from('whatsapp_contacts').update({ opted_out_at: data.granted ? null : now, updated_at: now }).eq('user_id', uid).select('wa_id');
      if (error) return { ok: false, message: 'Enregistrement impossible. Réessaie.' };
      if (!rows?.length) return { ok: false, message: 'Relie d’abord ton numéro WhatsApp à ton compte.' };
    }
    const { error } = await db.from('user_consents').upsert({ user_id: uid, purpose, granted: data.granted, policy_version: PRIVACY_VERSION, updated_at: now });
    if (error) return { ok: false, message: 'Enregistrement impossible. Réessaie.' };
    await db.from('consent_events').insert({ user_id: uid, purpose, granted: data.granted, policy_version: PRIVACY_VERSION, source: 'app' });
    return { ok: true };
  });

/** Everything Sankofa One holds about the user, as JSON. Business data only for companies the user owns. */
export const exportMyData = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Result<{ json: string }>> => {
    const db = await admin();
    const uid = context.userId;
    const { secondStepMissing } = await import('./authOtp.server');
    if (await secondStepMissing(db, uid, sessionOf(context.claims))) return { ok: false, message: 'Confirme d’abord ton code de connexion.' };
    const email = emailOf(context.claims);
    const rows = async (p: PromiseLike<{ data: unknown; error: { code?: string } | null }>) => { const { data, error } = await p; if (error) throw new Error(`export ${error.code ?? ''}`); return (data ?? []) as Record<string, unknown>[]; };
    try {
      const memberships = await rows(db.from('memberships').select('business_id,role').eq('user_id', uid));
      const owned = memberships.filter(m => m['role'] === 'OWNER').map(m => String(m['business_id']));
      const ids = owned.length ? owned : ['00000000-0000-0000-0000-000000000000'];
      const allIds = memberships.length ? memberships.map(m => String(m['business_id'])) : ids;
      const [profile, businesses, records, documents, audit, payments, notifications, partner, consents, consentHistory, factors, security, whatsapp, waLogin, signatures, shares, referrals, newsletter] = await Promise.all([
        rows(db.from('profiles').select('*').eq('id', uid)),
        rows(db.from('businesses').select('*').in('id', allIds)),
        rows(db.from('records').select('id,business_id,kind,title,status,data,created_at,updated_at').in('business_id', ids)),
        rows(db.from('documents').select('id,business_id,name,category,mime_type,size,checksum,version,created_at').in('business_id', ids)),
        rows(db.from('audit').select('business_id,actor,action,target_id,created_at').in('business_id', ids).order('created_at', { ascending: true }).limit(5000)),
        rows(db.from('payments').select('id,business_id,product,amount,currency,provider,transaction_id,status,discount,created_at').eq('user_id', uid)),
        rows(db.from('notifications').select('title,body,read_at,created_at').eq('user_id', uid)),
        rows(db.from('partner_applications').select('profession,organization,country,registration_number,phone,message,status,created_at').eq('user_id', uid)),
        rows(db.from('user_consents').select('purpose,granted,policy_version,updated_at').eq('user_id', uid)),
        rows(db.from('consent_events').select('purpose,granted,policy_version,source,created_at').eq('user_id', uid)),
        rows(db.from('auth_factors').select('kind,phone_e164,country,status,verified_at,revoked_at').eq('user_id', uid)),
        rows(db.from('auth_security_events').select('event,result,created_at').eq('user_id', uid).limit(1000)),
        rows(db.from('whatsapp_contacts').select('wa_id,country,linked_at,opted_out_at').eq('user_id', uid)),
        rows(db.from('wa_identities').select('phone_e164,country,created_at,last_login_at').eq('user_id', uid)),
        rows(db.from('signature_requests').select('id,business_id,title,status,created_at').eq('created_by', uid)),
        rows(db.from('document_shares').select('document_id,recipient,expires_at,download_count,revoked_at,created_at').eq('created_by', uid)),
        rows(db.from('referrals').select('status,created_at,rewarded_at').or(`referrer_id.eq.${uid},referred_id.eq.${uid}`)),
        email ? rows(db.from('newsletter_subscribers').select('email,consent_at,created_at').eq('email', email)) : Promise.resolve([]),
      ]);
      const data = redactExport({
        export: { generatedAt: new Date().toISOString(), policyVersion: PRIVACY_VERSION, account: { id: uid, email }, note: 'Les fichiers des documents se téléchargent depuis « Mes dossiers ». Les entreprises dont tu n’es pas dirigeant n’apparaissent qu’avec ton rôle.' },
        profile: profile[0] ?? null, memberships, businesses, records, documents, audit, payments, notifications, partnerApplications: partner,
        consents, consentHistory, securityFactors: factors, whatsappLogin: waLogin, securityHistory: security, whatsapp, signatureRequests: signatures, documentShares: shares, referrals, newsletter,
      });
      await db.from('auth_security_events').insert({ user_id: uid, event: 'data_export', result: 'ok' });
      return { ok: true, json: JSON.stringify(data, null, 2) };
    } catch (e) {
      console.error('data export failed', (e as Error).message);
      return { ok: false, message: 'L’export n’a pas pu être préparé. Réessaie.' };
    }
  });
