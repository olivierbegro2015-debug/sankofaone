import { createServerFn } from '@tanstack/react-start';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { CHANGE_NUMBER_WINDOW_MS, OTP_LENGTH, OTP_WINDOW_MS, countryOfPhone, isOtpCode, maskPhone, otpSendAllowed, toE164, whatsappAvailability, type OtpOperation, type Unavailable } from './authOtp';
import { sessionOf } from './sessionClaims';

// WhatsApp security code as second factor. A challenge is bound to the account, the operation and the
// session; a conversation, a link code or a delivery status never counts as authentication.

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string };

const UNAVAILABLE: Record<Unavailable, string> = {
  not_configured: 'Le code WhatsApp n’est pas encore activé sur SANKOFA ONE.',
  disabled: 'Le code WhatsApp est momentanément suspendu.',
  country: 'Le code WhatsApp n’est pas encore disponible pour ce pays.',
  test_mode: 'Le code WhatsApp est en phase de test : ce numéro n’en fait pas partie.',
  budget: 'Le code WhatsApp est momentanément indisponible.',
};

async function deps() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const srv = await import('./authOtp.server');
  return { db: supabaseAdmin, ...srv };
}

async function activeFactor(db: Awaited<ReturnType<typeof deps>>['db'], userId: string) {
  const { data, error } = await db.from('auth_factors').select('id,phone_e164,phone_hash,country,verified_at').eq('user_id', userId).eq('kind', 'whatsapp').eq('status', 'active').maybeSingle();
  if (error) throw new Error('Lecture impossible. Réessaie.');
  return data;
}

export const authSecurityStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db, whatsappOtpConfigured, loadChannelSettings, secondStepMissing } = await deps();
    const [factor, settings, missing, { data: events }] = await Promise.all([
      activeFactor(db, context.userId), loadChannelSettings(db), secondStepMissing(db, context.userId, sessionOf(context.claims)),
      db.from('auth_security_events').select('event,result,created_at').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(10),
    ]);
    return {
      whatsapp: { active: Boolean(factor), phone: factor ? maskPhone(factor.phone_e164!) : '', verifiedAt: factor?.verified_at ?? null, serviceReady: whatsappOtpConfigured() && settings.enabled, countries: settings.enabled ? settings.countries : [] },
      sessionVerified: !missing,
      history: (events ?? []).map(e => ({ event: e.event as string, result: e.result as string, at: e.created_at as string })),
    };
  });

const startSchema = z.object({
  operation: z.enum(['enroll', 'signin', 'change_old', 'change_new', 'revoke']),
  phone: z.string().max(30).optional(),
  country: z.string().regex(/^[A-Z]{2}$/).optional(),
  lang: z.string().regex(/^[a-z]{2}$/).optional(),
});

export const startWhatsAppChallenge = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => startSchema.parse(d))
  .handler(async ({ data, context }): Promise<Result<{ challengeId: string; phone: string; expiresAt: string }>> => {
    const { db, loadChannelSettings, sentThisMonth, whatsappOtpConfigured, phoneHash, ipHash, otpHash, sendWhatsAppOtp, securityEvent, secondStepMissing } = await deps();
    const { randomCode } = await import('./sms.server');
    const userId = context.userId;
    const session = sessionOf(context.claims);
    if (!session) return { ok: false, message: 'Session invalide. Reconnecte-toi.' };
    const op: OtpOperation = data.operation;
    const factor = await activeFactor(db, userId);

    // Which number receives the code, and what must already be proven for this operation.
    let phone: string | null;
    let phoneInUse = false;
    if (op === 'enroll' || op === 'change_new') {
      phone = toE164(data.phone ?? '', data.country ?? 'CI');
      if (!phone) return { ok: false, message: 'Numéro invalide. Vérifie l’indicatif du pays.' };
      if (op === 'enroll' && factor) return { ok: false, message: 'Le code WhatsApp est déjà activé sur ton compte.' };
      if (op === 'enroll' && await secondStepMissing(db, userId, session)) return { ok: false, message: 'Confirme d’abord ton code de connexion actuel.' };
      if (op === 'change_new') {
        if (!factor) return { ok: false, message: 'Aucun numéro WhatsApp n’est encore enregistré.' };
        const since = new Date(Date.now() - CHANGE_NUMBER_WINDOW_MS).toISOString();
        const { data: proof, error: proofErr } = await db.from('auth_security_events').select('id').eq('user_id', userId).eq('event', 'change_old_verified').eq('result', 'ok').contains('flags', { session }).gte('created_at', since).limit(1);
        if (proofErr) return { ok: false, message: 'Vérification impossible pour le moment. Réessaie.' };
        if (!proof?.length) return { ok: false, message: 'Confirme d’abord le code reçu sur ton numéro actuel.' };
        if (phone === factor.phone_e164) return { ok: false, message: 'C’est déjà ton numéro actuel.' };
      }
      const { data: taken, error: takenErr } = await db.from('auth_factors').select('user_id').eq('phone_hash', await phoneHash(phone)).eq('status', 'active').neq('user_id', userId).limit(1);
      // A failed read never skips the one-account-per-number check.
      if (takenErr) return { ok: false, message: 'Vérification impossible pour le moment. Réessaie.' };
      // A number already used elsewhere gets the same answer as a normal send (no enumeration): no code is sent, so it can never be verified.
      if (taken?.length) { phoneInUse = true; await securityEvent(db, { userId, event: `${op}_start`, result: 'refused', error: 'phone_in_use' }); }
    } else {
      if (!factor) return { ok: false, message: 'Le code WhatsApp n’est pas activé sur ton compte.' };
      phone = factor.phone_e164!;
    }

    const settings = await loadChannelSettings(db);
    const sentMonth = await sentThisMonth(db);
    {
      // C06.03 : une alerte d'équipe par mois et par palier (80 %, puis plafond) ; elle ne bloque jamais l'envoi d'un code.
      const { capLevel } = await import('./authOtp');
      const level = capLevel(sentMonth, settings.monthlyMessageCap);
      if (level !== 'OK' && settings.enabled) {
        const { alertStaffNow } = await import('./staffAlerts.server');
        await alertStaffNow(db, { key: `wa-code-cap:${new Date().toISOString().slice(0, 7)}:${level}`, title: level === 'ALERT_80' ? 'Codes WhatsApp : 80 % du plafond du mois atteint' : 'Codes WhatsApp : plafond du mois atteint', body: `${sentMonth} codes envoyés ce mois-ci pour un plafond de ${settings.monthlyMessageCap}. Au plafond, les nouvelles activations attendent ; les codes des comptes déjà protégés partent toujours.`, country: null });
      }
    }
    const avail = whatsappAvailability(settings, { configured: whatsappOtpConfigured(), phone, sentThisMonth: sentMonth, essential: op !== 'enroll' && op !== 'change_new' });
    if (!avail.ok) { await securityEvent(db, { userId, event: `${op}_start`, result: 'refused', error: avail.reason }); return { ok: false, message: UNAVAILABLE[avail.reason] }; }

    const { getRequestHeader } = await import('@tanstack/react-start/server');
    const ip = getRequestHeader('cf-connecting-ip') ?? getRequestHeader('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
    const pHash = await phoneHash(phone); const iHash = ip ? await ipHash(ip) : null;
    const since = new Date(Date.now() - OTP_WINDOW_MS).toISOString();
    const recent = async (col: string, val: string | null) => {
      if (!val) return [] as number[];
      const { data: rows, error: rErr } = await db.from('auth_challenges').select('created_at').eq(col, val).gte('created_at', since).limit(50);
      // A failed read never skips the sending limit.
      if (rErr) throw new Error('Vérification impossible pour le moment. Réessaie.');
      return (rows ?? []).map(r => Date.parse(r.created_at as string));
    };
    const allowed = otpSendAllowed({ user: await recent('user_id', userId), phone: await recent('phone_hash', pHash), ip: await recent('ip_hash', iHash) }, Date.now());
    if (!allowed.ok) { await securityEvent(db, { userId, event: `${op}_start`, result: 'refused', error: 'rate_limited' }); return { ok: false, message: `Par sécurité, patiente ${allowed.waitSeconds} secondes avant de demander un nouveau code.` }; }

    // A new code cancels the previous pending ones for the same operation.
    await db.from('auth_challenges').update({ consumed_at: new Date().toISOString() }).eq('user_id', userId).eq('operation', op).is('consumed_at', null);
    const id = crypto.randomUUID();
    const code = randomCode(OTP_LENGTH);
    const expiresAt = new Date(Date.now() + settings.codeTtlSeconds * 1000).toISOString();
    const country = countryOfPhone(phone);
    const { error } = await db.from('auth_challenges').insert({ id, user_id: userId, operation: op, session_id: session, phone_e164: phone, phone_hash: pHash, ip_hash: iHash, country, code_hash: await otpHash(id, code), max_attempts: settings.maxAttempts, expires_at: expiresAt });
    if (error) { console.error('challenge insert', error.code); return { ok: false, message: 'Le code n’a pas pu être préparé. Réessaie.' }; }
    if (phoneInUse) { await db.from('auth_challenges').update({ delivery_status: 'failed', delivery_error: 'phone_in_use' }).eq('id', id); return { ok: true, challengeId: id, phone: maskPhone(phone), expiresAt }; }
    const sent = await sendWhatsAppOtp(phone, code, data.lang ?? 'fr');
    if (!sent.ok) {
      await db.from('auth_challenges').update({ consumed_at: new Date().toISOString(), delivery_status: 'failed', delivery_error: sent.code }).eq('id', id);
      await securityEvent(db, { userId, event: `${op}_send`, result: 'failed', error: sent.code });
      return { ok: false, message: 'Le message WhatsApp n’a pas pu être envoyé. Réessaie dans un instant.' };
    }
    // « accepted » = Meta took the request; it does not mean the code was received or verified.
    await db.from('auth_challenges').update({ provider_message_id: sent.messageId, delivery_status: 'accepted' }).eq('id', id);
    { const { reconcileOtpStatuses } = await import('./whatsapp.server'); await reconcileOtpStatuses(db, sent.messageId); }
    await db.rpc('bump_message_usage', { p_country: country ?? '??', p_provider: 'whatsapp', p_category: 'authentication', p_field: 'sent' });
    await securityEvent(db, { userId, event: `${op}_send`, result: 'ok', flags: { country } });
    return { ok: true, challengeId: id, phone: maskPhone(phone), expiresAt };
  });

const verifySchema = z.object({ challengeId: z.string().uuid(), code: z.string().max(10) });

export const verifyWhatsAppChallenge = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => verifySchema.parse(d))
  .handler(async ({ data, context }): Promise<Result<{ operation: OtpOperation }>> => {
    const { db, otpHash, securityEvent } = await deps();
    const userId = context.userId;
    const session = sessionOf(context.claims);
    const code = data.code.trim();
    if (!isOtpCode(code)) return { ok: false, message: `Indique le code à ${OTP_LENGTH} chiffres reçu sur WhatsApp.` };
    const { data: ch, error: chErr } = await db.from('auth_challenges').select('id,operation,session_id,phone_e164,phone_hash,country,expires_at,consumed_at').eq('id', data.challengeId).eq('user_id', userId).maybeSingle();
    if (chErr) return { ok: false, message: 'Vérification impossible. Réessaie.' };
    // A challenge only works in the session that requested it.
    if (!ch || !session || ch.session_id !== session) return { ok: false, message: 'Code expiré. Demande un nouveau code.' };
    if (ch.consumed_at || Date.parse(ch.expires_at as string) < Date.now()) return { ok: false, message: 'Code expiré. Demande un nouveau code.' };
    const { data: res, error } = await db.rpc('consume_auth_challenge', { p_id: ch.id, p_user: userId, p_hash: await otpHash(ch.id as string, code) });
    if (error) { console.error('consume challenge', error.code); return { ok: false, message: 'Vérification impossible. Réessaie.' }; }
    const row = (res as { ok: boolean; attempts: number; exhausted: boolean }[] | null)?.[0];
    const op = ch.operation as OtpOperation;
    if (!row) return { ok: false, message: 'Code expiré. Demande un nouveau code.' };
    if (!row.ok) {
      await securityEvent(db, { userId, event: `${op}_verify`, result: 'refused', error: row.exhausted ? 'too_many_attempts' : 'wrong_code' });
      return { ok: false, message: row.exhausted ? 'Trop d’essais. Demande un nouveau code.' : 'Code incorrect.' };
    }
    const now = new Date().toISOString();
    const notify = (title: string, body: string) => db.from('notifications').insert({ user_id: userId, title, body });
    const markSession = async () => (await db.from('sms_verified_sessions').upsert({ session_id: session, user_id: userId, verified_at: now, channel: 'whatsapp' })).error;
    // A step that could not be saved is never reported as done.
    const stepFailed = async (step: string, e: { code?: string } | null) => {
      if (!e) return null;
      await securityEvent(db, { userId, event: `${op}_verify`, result: 'failed', error: `${step}:${e.code ?? 'error'}` });
      return { ok: false as const, message: 'Enregistrement impossible pour le moment. Réessaie dans un instant.' };
    };

    if (op === 'signin') { const f = await stepFailed('session', await markSession()); if (f) return f; }
    else if (op === 'enroll') {
      const { error: e } = await db.from('auth_factors').insert({ user_id: userId, kind: 'whatsapp', phone_e164: ch.phone_e164, phone_hash: ch.phone_hash, country: ch.country, verified_at: now });
      if (e) { await securityEvent(db, { userId, event: 'enroll_verify', result: 'failed', error: e.code }); return { ok: false, message: 'Ce numéro ne peut pas être activé. Contacte l’assistance.' }; }
      { const f = await stepFailed('session', await markSession()); if (f) return f; }
      await notify('Code WhatsApp activé', `Un code WhatsApp sera demandé à chaque nouvelle connexion (${maskPhone(ch.phone_e164 as string)}).`);
    } else if (op === 'change_old') {
      // This row is the proof step 2 requires: never report step 1 as done unless it is saved.
      const { error: pe } = await db.from('auth_security_events').insert({ user_id: userId, event: 'change_old_verified', result: 'ok', flags: { session } });
      if (pe) return { ok: false, message: 'Enregistrement impossible pour le moment. Réessaie dans un instant.' };
      return { ok: true, operation: op };
    } else if (op === 'change_new') {
      const { data: old, error: oldErr } = await db.from('auth_factors').update({ status: 'revoked', revoked_at: now }).eq('user_id', userId).eq('kind', 'whatsapp').eq('status', 'active').select('id');
      { const f = await stepFailed('revoke_old', oldErr); if (f) return f; }
      const { error: e } = await db.from('auth_factors').insert({ user_id: userId, kind: 'whatsapp', phone_e164: ch.phone_e164, phone_hash: ch.phone_hash, country: ch.country, verified_at: now });
      if (e) {
        if (old?.length) {
          const { error: re } = await db.from('auth_factors').update({ status: 'active', revoked_at: null }).in('id', old.map(o => o.id));
          if (re) await securityEvent(db, { userId, event: 'change_new_verify', result: 'failed', error: `restore_old:${re.code}` });
        }
        await securityEvent(db, { userId, event: 'change_new_verify', result: 'failed', error: e.code });
        return { ok: false, message: 'Ce numéro ne peut pas être activé. Contacte l’assistance.' };
      }
      // Other sessions must confirm the new number.
      { const f = await stepFailed('other_sessions', (await db.from('sms_verified_sessions').delete().eq('user_id', userId).neq('session_id', session)).error); if (f) return f; }
      { const f = await stepFailed('session', await markSession()); if (f) return f; }
      await notify('Numéro WhatsApp modifié', `Ton code de connexion est maintenant envoyé au ${maskPhone(ch.phone_e164 as string)}. Si ce n’est pas toi, contacte l’assistance immédiatement.`);
    } else if (op === 'revoke') {
      { const f = await stepFailed('revoke', (await db.from('auth_factors').update({ status: 'revoked', revoked_at: now }).eq('user_id', userId).eq('kind', 'whatsapp').eq('status', 'active')).error); if (f) return f; }
      await notify('Code WhatsApp désactivé', 'Le code WhatsApp n’est plus demandé à la connexion. Si ce n’est pas toi, contacte l’assistance immédiatement.');
    }
    await securityEvent(db, { userId, event: `${op}_verify`, result: 'ok' });
    return { ok: true, operation: op };
  });

// Back office: channel settings and monthly volumes. Super admin (global scope) only.
async function requireGlobalAdmin(context: { supabase: SupabaseClient<Database>; userId: string; claims?: unknown }) {
  const { data: isAdmin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (error || isAdmin !== true) throw new Error('Accès réservé à l’administration.');
  const { data: scopes, error: scopeErr } = await context.supabase.from('admin_scopes').select('scope').eq('user_id', context.userId);
  if (scopeErr) throw new Error('Vérification impossible pour le moment. Réessaie.');
  const { adminScope } = await import('./adminScope');
  if (!adminScope((scopes ?? []).map((s) => s.scope)).global) throw new Error('Réservé à l’administration globale.');
  // Same rule as the business API: no security setting can change before the second step of this session.
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { secondStepMissing } = await import('./authOtp.server');
  const sid = (context as { claims?: { session_id?: unknown } }).claims?.session_id;
  if (await secondStepMissing(supabaseAdmin, context.userId, typeof sid === 'string' ? sid : undefined)) throw new Error('Confirme d’abord ton code de connexion.');
}

export const authChannelAdmin = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireGlobalAdmin(context);
    const { db, loadChannelSettings, whatsappOtpConfigured } = await deps();
    const { data: usage, error: usageErr } = await db.from('message_usage').select('period,country,sent,delivered,failed').eq('provider', 'whatsapp').eq('category', 'authentication').order('period', { ascending: false }).limit(60);
    if (usageErr) throw new Error('Lecture du compteur impossible. Réessaie.');
    return { settings: await loadChannelSettings(db), configured: whatsappOtpConfigured(), usage: usage ?? [] };
  });

const settingsSchema = z.object({
  enabled: z.boolean(),
  countries: z.array(z.string().regex(/^[A-Z]{2}$/)).max(54),
  codeTtlSeconds: z.number().int().min(60).max(900),
  maxAttempts: z.number().int().min(1).max(10),
  monthlyMessageCap: z.number().int().min(0).max(1_000_000),
  testMode: z.boolean(),
  testNumbers: z.array(z.string().regex(/^\+[1-9]\d{7,14}$/)).max(50),
});

export const saveAuthChannelSettings = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => settingsSchema.parse(d))
  .handler(async ({ data, context }): Promise<Result> => {
    await requireGlobalAdmin(context);
    const { db, securityEvent } = await deps();
    const { error } = await db.from('auth_channel_settings').upsert({ channel: 'whatsapp', enabled: data.enabled, countries: data.countries, code_ttl_seconds: data.codeTtlSeconds, max_attempts: data.maxAttempts, monthly_message_cap: data.monthlyMessageCap, test_mode: data.testMode, test_numbers: data.testNumbers, updated_by: context.userId, updated_at: new Date().toISOString() });
    if (error) return { ok: false, message: 'Enregistrement impossible.' };
    await securityEvent(db, { userId: context.userId, event: 'channel_settings', result: 'ok', flags: { enabled: data.enabled, countries: data.countries.length, testMode: data.testMode } });
    return { ok: true };
  });
