import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { SMS_CODE_LENGTH, SMS_CODE_TTL_MS, SMS_MAX_ATTEMPTS, SMS_SEND_WINDOW_MS, maskPhone, normalizePhone, sendAllowed, isSmsCode, type SmsPurpose } from './smsFactor';

// SMS second factor: the user enrolls a phone, then every new session must confirm a code sent by SMS
// before the business API accepts requests (checked in api.functions.ts).

type Result<T = Record<string, never>> = ({ ok: true } & T) | { ok: false; message: string };
const sessionOf = (claims: unknown) => { const s = (claims as { session_id?: unknown } | undefined)?.session_id; return typeof s === 'string' ? s : undefined; };

export const smsStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ enabled: boolean; phone: string; sessionVerified: boolean; serviceReady: boolean }> => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { smsServiceReady, smsStepMissing } = await import('./sms.server');
    const { data } = await supabaseAdmin.from('sms_second_factors').select('phone,enabled').eq('user_id', context.userId).maybeSingle();
    const missing = await smsStepMissing(supabaseAdmin, context.userId, sessionOf(context.claims));
    return { enabled: Boolean(data?.enabled), phone: data?.phone ? maskPhone(data.phone) : '', sessionVerified: !missing, serviceReady: smsServiceReady() };
  });

const sendSchema = z.object({ purpose: z.enum(['enroll', 'signin', 'disable']), phone: z.string().max(30).optional() });

export const smsSendCode = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => sendSchema.parse(d))
  .handler(async ({ data, context }): Promise<Result<{ phone: string }>> => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { sendSms, smsServiceReady, hashCode, randomCode } = await import('./sms.server');
    if (!smsServiceReady()) return { ok: false, message: 'L’envoi de SMS n’est pas encore activé sur Sankofa One.' };
    const { data: factor } = await supabaseAdmin.from('sms_second_factors').select('phone,enabled').eq('user_id', context.userId).maybeSingle();
    let phone: string | null;
    if (data.purpose === 'enroll') {
      if (factor?.enabled) return { ok: false, message: 'Le code SMS est déjà activé. Désactive-le d’abord pour changer de numéro.' };
      phone = normalizePhone(data.phone ?? '');
      if (!phone) return { ok: false, message: 'Indique ton numéro au format international, par exemple +225 07 00 00 00 00.' };
    } else {
      if (!factor?.enabled) return { ok: false, message: 'Le code SMS n’est pas activé sur ton compte.' };
      phone = factor.phone;
    }
    const since = new Date(Date.now() - SMS_SEND_WINDOW_MS).toISOString();
    const { data: recent } = await supabaseAdmin.from('sms_codes').select('created_at').eq('user_id', context.userId).gte('created_at', since);
    const allowed = sendAllowed((recent ?? []).map(r => Date.parse(r.created_at)), Date.now());
    if (!allowed.ok) return { ok: false, message: `Par sécurité, patiente ${allowed.waitSeconds} secondes avant de demander un nouveau code.` };
    const id = crypto.randomUUID();
    const code = randomCode(SMS_CODE_LENGTH);
    // Older pending codes for this purpose stop working as soon as a new one is issued.
    await supabaseAdmin.from('sms_codes').update({ consumed_at: new Date().toISOString() }).eq('user_id', context.userId).eq('purpose', data.purpose).is('consumed_at', null);
    const { error } = await supabaseAdmin.from('sms_codes').insert({ id, user_id: context.userId, purpose: data.purpose, phone, code_hash: await hashCode(id, code), expires_at: new Date(Date.now() + SMS_CODE_TTL_MS).toISOString() });
    if (error) { console.error('sms code insert', error); return { ok: false, message: 'Le code n’a pas pu être préparé. Réessaie.' }; }
    try {
      await sendSms(phone, `Sankofa One : ton code de sécurité est ${code}. Il expire dans 10 minutes. Ne le partage avec personne.`);
    } catch (e) {
      await supabaseAdmin.from('sms_codes').update({ consumed_at: new Date().toISOString() }).eq('id', id);
      console.error('sms send', e);
      return { ok: false, message: 'Le SMS n’a pas pu être envoyé. Vérifie le numéro ou réessaie dans un instant.' };
    }
    return { ok: true, phone: maskPhone(phone) };
  });

const verifySchema = z.object({ purpose: z.enum(['enroll', 'signin', 'disable']), code: z.string().max(10) });

export const smsVerifyCode = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => verifySchema.parse(d))
  .handler(async ({ data, context }): Promise<Result> => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { hashCode } = await import('./sms.server');
    const purpose: SmsPurpose = data.purpose;
    const code = data.code.trim();
    if (!isSmsCode(code)) return { ok: false, message: `Indique le code à ${SMS_CODE_LENGTH} chiffres reçu par SMS.` };
    const { data: row } = await supabaseAdmin.from('sms_codes').select('id,phone,attempts,expires_at,code_hash').eq('user_id', context.userId).eq('purpose', purpose).is('consumed_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!row || Date.parse(row.expires_at) < Date.now()) return { ok: false, message: 'Code expiré. Demande un nouveau code.' };
    if (row.attempts >= SMS_MAX_ATTEMPTS) return { ok: false, message: 'Trop d’essais. Demande un nouveau code.' };
    if (await hashCode(row.id, code) !== row.code_hash) {
      const attempts = row.attempts + 1;
      await supabaseAdmin.from('sms_codes').update({ attempts, ...(attempts >= SMS_MAX_ATTEMPTS ? { consumed_at: new Date().toISOString() } : {}) }).eq('id', row.id);
      return { ok: false, message: attempts >= SMS_MAX_ATTEMPTS ? 'Trop d’essais. Demande un nouveau code.' : 'Code incorrect.' };
    }
    const now = new Date().toISOString();
    const { data: consumed } = await supabaseAdmin.from('sms_codes').update({ consumed_at: now }).eq('id', row.id).is('consumed_at', null).select('id');
    if (!consumed?.length) return { ok: false, message: 'Code déjà utilisé. Demande un nouveau code.' };
    const session = sessionOf(context.claims);
    if (purpose === 'disable') {
      await supabaseAdmin.from('sms_second_factors').delete().eq('user_id', context.userId);
      await supabaseAdmin.from('sms_verified_sessions').delete().eq('user_id', context.userId);
      return { ok: true };
    }
    if (purpose === 'enroll') {
      const { error } = await supabaseAdmin.from('sms_second_factors').upsert({ user_id: context.userId, phone: row.phone, enabled: true, verified_at: now, updated_at: now });
      if (error) { console.error('sms enroll', error); return { ok: false, message: 'Activation impossible. Réessaie.' }; }
    }
    if (session) await supabaseAdmin.from('sms_verified_sessions').upsert({ session_id: session, user_id: context.userId, verified_at: now });
    return { ok: true };
  });
