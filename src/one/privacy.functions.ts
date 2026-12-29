import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { CONSENTS, PRIVACY_VERSION, redactExport, type ConsentPurpose } from './privacy';
import { sessionOf } from './sessionClaims';

// « Mes données »: consents, full personal-data export (JSON) and the data summary. Deletion is
// deleteMyAccount in account.functions.ts. Every call is scoped to the signed-in user.

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string };
const emailOf = (claims: unknown) => { const e = String((claims as { email?: unknown } | undefined)?.email ?? '').toLowerCase(); return e.endsWith('@whatsapp.sankofa-one.invalid') ? '' : e; };

async function admin() { return (await import('@/integrations/supabase/client.server')).supabaseAdmin; }

/** Current choice per purpose; without a saved choice the real state is read (newsletter row). WhatsApp alerts need a clear « oui », so no saved choice = off. */
async function currentConsents(db: Awaited<ReturnType<typeof admin>>, userId: string, email: string) {
  const [{ data: rows }, { data: news }, { data: wa }] = await Promise.all([
    db.from('user_consents').select('purpose,granted,updated_at').eq('user_id', userId),
    email ? db.from('newsletter_subscribers').select('id').eq('email', email).maybeSingle() : Promise.resolve({ data: null }),
    db.from('whatsapp_contacts').select('opted_out_at').eq('user_id', userId).maybeSingle(),
  ]);
  const saved = new Map((rows ?? []).map(r => [r.purpose as string, r]));
  return CONSENTS.map(c => {
    const s = saved.get(c.id);
    const fallback = c.id === 'marketing_email' ? Boolean(news) : false;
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
  .validator((d: unknown) => z.object({ purpose: z.enum(['marketing_email', 'whatsapp_updates', 'product_research', 'personalization']), granted: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<Result> => {
    const db = await admin();
    const uid = context.userId;
    const purpose: ConsentPurpose = data.purpose;
    const email = emailOf(context.claims);
    // One transaction: the effect (newsletter row, WhatsApp STOP), the current choice and its journal entry.
    const { data: out, error } = await db.rpc('apply_user_consent', { _user: uid, _purpose: purpose, _granted: data.granted, _version: PRIVACY_VERSION, _email: email, _source: 'app' });
    if (error) return { ok: false, message: 'Enregistrement impossible. Réessaie.' };
    if (out === 'no_email') return { ok: false, message: 'Aucune adresse e-mail sur ce compte.' };
    if (out === 'no_whatsapp') return { ok: false, message: 'Relie d’abord ton numéro WhatsApp à ton compte.' };
    if (out !== 'ok') return { ok: false, message: 'Enregistrement impossible. Réessaie.' };
    return { ok: true };
  });

/** Everything SANKOFA ONE holds about the user, as JSON. Business data only for companies the user owns. */
export const exportMyData = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Result<{ json: string }>> => {
    const db = await admin();
    const uid = context.userId;
    const { secondStepMissing } = await import('./authOtp.server');
    if (await secondStepMissing(db, uid, sessionOf(context.claims))) return { ok: false, message: 'Confirme d’abord ton code de connexion.' };
    const email = emailOf(context.claims);
    // Every collection is read page by page in a stable order: nothing is silently cut off.
    const PAGE = 1000, MAX_ROWS = 200_000;
    type Q = { range: (a: number, b: number) => PromiseLike<{ data: unknown; error: { code?: string } | null }> };
    const counts: Record<string, number> = {};
    const rows = async (name: string, build: () => Q) => {
      const out: Record<string, unknown>[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await build().range(from, from + PAGE - 1);
        if (error) throw new Error(`export ${name} ${error.code ?? ''}`);
        const page = (data ?? []) as Record<string, unknown>[];
        out.push(...page);
        if (page.length < PAGE) break;
        if (out.length >= MAX_ROWS) throw new Error(`export ${name} too large`);
      }
      counts[name] = out.length;
      return out;
    };
    const t = (table: string) => db.from(table as 'notifications') as unknown as { select: (c: string) => any };
    try {
      const memberships = await rows('memberships', () => t('memberships').select('business_id,role').eq('user_id', uid).order('business_id'));
      // Business content only for companies the user runs (OWNER); other companies appear with the role only.
      const owned = memberships.filter(m => m['role'] === 'OWNER').map(m => String(m['business_id']));
      const ids = owned.length ? owned : ['00000000-0000-0000-0000-000000000000'];
      const [profile, businesses, records, documents, journal, audit, payments, notifications, partner, consents, consentHistory, factors, smsFactor, security, whatsapp, waAlerts, waLogin, signatures, signers, shares, referrals, newsletter, appointments, orders, apiGrants, passports] = await Promise.all([
        rows('profile', () => t('profiles').select('*').eq('id', uid).order('id')),
        rows('businesses', () => t('businesses').select('*').in('id', ids).order('id')),
        rows('records', () => t('records').select('id,business_id,kind,title,status,data,created_at,updated_at').in('business_id', ids).order('id')),
        rows('documents', () => t('documents').select('id,business_id,name,category,mime_type,size,checksum,version,created_at').in('business_id', ids).order('id')),
        rows('journal', () => t('journal').select('id,business_id,label,date,lines,document_id,status,created_at').in('business_id', ids).order('id')),
        rows('audit', () => t('audit').select('business_id,actor,action,target_id,created_at,seq').in('business_id', ids).order('seq', { ascending: true })),
        rows('payments', () => t('payments').select('id,business_id,product,amount,currency,provider,transaction_id,status,discount,created_at').eq('user_id', uid).order('id')),
        rows('notifications', () => t('notifications').select('id,title,body,read_at,created_at').eq('user_id', uid).order('id')),
        rows('partnerApplications', () => t('partner_applications').select('profession,organization,country,registration_number,phone,message,status,created_at').eq('user_id', uid).order('created_at')),
        rows('consents', () => t('user_consents').select('purpose,granted,policy_version,updated_at').eq('user_id', uid).order('purpose')),
        rows('consentHistory', () => t('consent_events').select('id,purpose,granted,policy_version,source,created_at').eq('user_id', uid).order('id')),
        rows('securityFactors', () => t('auth_factors').select('kind,phone_e164,country,status,verified_at,revoked_at').eq('user_id', uid).order('verified_at')),
        rows('passkeys', () => t('passkey_credentials').select('label,device_type,backed_up,status,created_at,last_used_at,revoked_at').eq('user_id', uid).order('created_at')),
        rows('smsSecondFactor', () => t('sms_second_factors').select('phone,enabled,verified_at,updated_at').eq('user_id', uid).order('user_id')),
        rows('securityHistory', () => t('auth_security_events').select('id,event,result,created_at').eq('user_id', uid).order('id')),
        rows('assistantTrace', () => t('ai_interactions').select('created_at,channel,intent,outcome,refusal,model,prompt_version,source_ids,uncertainty,duration_ms').eq('user_id', uid).order('created_at')),
        rows('whatsapp', () => t('whatsapp_contacts').select('wa_id,country,linked_at,opted_out_at').eq('user_id', uid).order('wa_id')),
        rows('whatsappAlerts', () => t('whatsapp_alert_outbox').select('id,business_id,module,alert_type,lang,params,status,delivery_status,created_at,sent_at').eq('user_id', uid).order('id')),
        rows('whatsappLogin', () => t('wa_identities').select('phone_e164,country,created_at,last_login_at').eq('user_id', uid).order('created_at')),
        rows('signatureRequests', () => t('signature_requests').select('id,business_id,title,status,created_at').eq('created_by', uid).order('id')),
        Promise.resolve([] as Record<string, unknown>[]),
        rows('documentShares', () => t('document_shares').select('id,document_id,recipient,expires_at,download_count,revoked_at,created_at').eq('created_by', uid).order('id')),
        rows('referrals', () => t('referrals').select('id,status,created_at,rewarded_at').or(`referrer_id.eq.${uid},referred_id.eq.${uid}`).order('id')),
        email ? rows('newsletter', () => t('newsletter_subscribers').select('email,consent_at,created_at').eq('email', email).order('email')) : Promise.resolve([]),
        rows('appointments', () => t('expert_appointments').select('id,business_id,country,profession,topic,mode,preferred_slots,status,scheduled_at,fee_fcfa,booking_fee_fcfa,booking_paid_at,created_at').in('business_id', ids).order('id')),
        rows('serviceOrders', () => t('service_orders').select('id,business_id,title,price_fcfa,booking_fee_fcfa,note,status,booking_paid_at,created_at').in('business_id', ids).order('id')),
        rows('connectedApps', () => t('api_grants').select('id,client_id,business_id,scopes,created_at,revoked_at').in('business_id', ids).order('id')),
        rows('businessPassports', () => t('business_passports').select('id,business_id,recipient,sections,expires_at,revoked_at,view_count,last_view_at,created_at').eq('created_by', uid).order('id')),
      ]);
      // Management data of the companies the user runs, and the calculations saved on the account.
      const mine = (name: string, table: string, order: string, cols = '*') => rows(name, () => t(table).select(cols).in('business_id', ids).order(order));
      const own = (name: string, table: string, order: string, cols = '*') => rows(name, () => t(table).select(cols).eq('user_id', uid).order(order));
      const [cashBook, cashBookPhotos, activityBook, products, followups, taxProfiles, fneInvoices, financialStatements, companyChanges, travel, savedTools, pnri, selfCensus, youthCard] = await Promise.all([
        mine('cashBook', 'carnet_ops', 'id'),
        mine('cashBookPhotos', 'carnet_photos', 'id', 'id,business_id,op_id,client_ref,doc_type,mime_type,size,checksum,author_name,recorded_at'),
        mine('activityBook', 'activity_book_entries', 'id'),
        mine('products', 'business_products', 'id'),
        mine('customerFollowups', 'client_followups', 'id'),
        mine('taxProfiles', 'tax_profiles', 'business_id', 'business_id,country,taxpayer_id,tax_regime,tax_center,effective_on,status,submitted_at,reviewed_at,updated_at'),
        mine('fneInvoices', 'fne_submissions', 'id', 'id,business_id,record_id,status,fne_reference,verification_url,created_at'),
        mine('financialStatements', 'financial_statement_cases', 'id'),
        mine('companyChanges', 'corporate_change_requests', 'id', 'id,business_id,change_type,status,country,legal_form,answers,sankofa_fee,created_at,updated_at'),
        mine('travelRequests', 'travel_requests', 'id'),
        own('savedCalculations', 'management_saves', 'tool'),
        own('transitionPath', 'pnri_transition_saves', 'country'),
        own('selfCensus', 'informal_self_census', 'id'),
        own('youthCard', 'youth_card_links', 'id', 'id,country,status,card_last4,requested_at,verified_at,valid_until'),
      ]);
      // Signature evidence for requests the user created (signers' names/emails were entered by the user).
      const reqIds = signatures.map(r => String(r['id']));
      const signerRows = reqIds.length ? await rows('signers', () => t('signature_signers').select('request_id,position,name,email,status,signed_at,signed_document_id').in('request_id', reqIds).order('request_id')) : signers;
      const data = redactExport({
        export: { generatedAt: new Date().toISOString(), policyVersion: PRIVACY_VERSION, account: { id: uid, email }, complete: true, counts, note: 'Les fichiers des documents se téléchargent depuis « Mes dossiers ». Les entreprises dont tu n’es pas dirigeant n’apparaissent qu’avec ton rôle.' },
        profile: profile[0] ?? null, memberships, businesses, records, documents, journal, audit, payments, notifications, partnerApplications: partner,
        cashBook, cashBookPhotos, activityBook, products, customerFollowups: followups, taxProfiles, fneInvoices, financialStatements, companyChanges, travelRequests: travel,
        savedCalculations: savedTools, transitionPath: pnri, selfCensus, youthCard,
        consents, consentHistory, securityFactors: factors, smsSecondFactor: smsFactor, whatsappLogin: waLogin, securityHistory: security, whatsapp, whatsappAlerts: waAlerts,
        signatureRequests: signatures, signers: signerRows, documentShares: shares, referrals, newsletter, appointments, serviceOrders: orders, connectedApps: apiGrants, businessPassports: passports,
      });
      await db.from('auth_security_events').insert({ user_id: uid, event: 'data_export', result: 'ok' });
      return { ok: true, json: JSON.stringify(data, null, 2) };
    } catch (e) {
      console.error('data export failed', (e as Error).message);
      return { ok: false, message: 'L’export n’a pas pu être préparé. Réessaie.' };
    }
  });
