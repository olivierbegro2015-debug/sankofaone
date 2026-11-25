import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { OTP_LENGTH, OTP_WINDOW_MS, countryOfPhone, isOtpCode, maskPhone, otpSendAllowed, toE164, waEmail, whatsappAvailability } from './authOtp';

// Sign-up and sign-in with a WhatsApp number only (public functions: the caller has no session yet).
// The code is sent through the approved Meta authentication template; a challenge is bound to the
// browser that asked for it (random nonce, stored hashed) and only a verified challenge yields a
// one-time sign-in token. Responses never reveal whether a number already has an account before the code is verified.

type Fail = { ok: false; message: string };
const fail = (message: string): Fail => ({ ok: false, message });

async function deps() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const srv = await import('./authOtp.server');
  const { sha256Hex } = await import('./whatsapp.server');
  return { db: supabaseAdmin, sha256Hex, ...srv };
}
const nonceHash = (sha: (v: string) => Promise<string>, nonce: string) => sha(`wa-login-nonce:${nonce}`);

function randomNonce(): string {
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** One-time token the browser exchanges for a session (verifyOtp with token_hash). Never sent by e-mail. */
async function signInToken(db: Awaited<ReturnType<typeof deps>>['db'], userId: string): Promise<string | null> {
  const { data: u, error } = await db.auth.admin.getUserById(userId);
  if (error || !u.user?.email) return null;
  const { data, error: linkError } = await db.auth.admin.generateLink({ type: 'magiclink', email: u.user.email });
  if (linkError) { console.error('wa login link', linkError.status ?? ''); return null; }
  return data.properties?.hashed_token ?? null;
}

export const waLoginAvailability = createServerFn({ method: 'POST' }).handler(async (): Promise<{ available: boolean; countries: string[] }> => {
  const { db, whatsappOtpConfigured, loadChannelSettings } = await deps();
  const s = await loadChannelSettings(db);
  const available = whatsappOtpConfigured() && s.enabled;
  return { available, countries: available ? s.countries : [] };
});

const startSchema = z.object({ phone: z.string().min(6).max(30), country: z.string().regex(/^[A-Z]{2}$/), lang: z.string().regex(/^[a-z]{2}$/).optional() });

export const waLoginStart = createServerFn({ method: 'POST' })
  .validator((d: unknown) => startSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; challengeId: string; nonce: string; phone: string; expiresAt: string } | Fail> => {
    const { db, sha256Hex, loadChannelSettings, sentThisMonth, whatsappOtpConfigured, phoneHash, ipHash, otpHash, sendWhatsAppOtp, securityEvent } = await deps();
    const { randomCode } = await import('./sms.server');
    const phone = toE164(data.phone, data.country);
    if (!phone) return fail('Numéro invalide. Vérifie l’indicatif du pays.');
    const pHash = await phoneHash(phone);
    const { data: identity, error: idErr } = await db.from('wa_identities').select('user_id').eq('phone_hash', pHash).maybeSingle();
    if (idErr) return fail('Vérification impossible. Réessaie.');
    const settings = await loadChannelSettings(db);
    // Les refus qui ne dépendent pas du compte (pays, test, canal coupé) restent affichés. Le plafond mensuel, lui, ne
    // s'applique qu'aux numéros inconnus : il ne doit pas révéler quels numéros ont un compte (même réponse, aucun envoi).
    const avail = whatsappAvailability(settings, { configured: whatsappOtpConfigured(), phone, sentThisMonth: 0, essential: true });
    const withheld = !identity && !whatsappAvailability(settings, { configured: whatsappOtpConfigured(), phone, sentThisMonth: await sentThisMonth(db), essential: false }).ok;
    if (!avail.ok) {
      await securityEvent(db, { subject: pHash, event: 'wa_login_start', result: 'refused', error: avail.reason });
      return fail(avail.reason === 'country' ? 'La connexion par WhatsApp n’est pas encore ouverte dans ce pays. Utilise ton e-mail.' : avail.reason === 'test_mode' ? 'La connexion par WhatsApp est en phase de test. Utilise ton e-mail.' : 'La connexion par WhatsApp n’est pas encore disponible. Utilise ton e-mail.');
    }
    const { getRequestHeader } = await import('@tanstack/react-start/server');
    const ip = getRequestHeader('cf-connecting-ip') ?? getRequestHeader('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
    const iHash = ip ? await ipHash(ip) : null;
    const since = new Date(Date.now() - OTP_WINDOW_MS).toISOString();
    const recent = async (col: string, val: string | null) => {
      if (!val) return [] as number[];
      const { data: r, error: rErr } = await db.from('wa_login_challenges').select('created_at').eq(col, val).gte('created_at', since).limit(50);
      if (rErr) return null; // unreadable history: never skip the send limit
      return (r ?? []).map(x => Date.parse(x.created_at as string));
    };
    const phoneTimes = await recent('phone_hash', pHash);
    const ipTimes = await recent('ip_hash', iHash);
    if (!phoneTimes || !ipTimes) return fail('Vérification impossible. Réessaie.');
    const allowed = otpSendAllowed({ user: phoneTimes, phone: phoneTimes, ip: ipTimes }, Date.now());
    if (!allowed.ok) return fail(`Par sécurité, patiente ${allowed.waitSeconds} secondes avant de demander un nouveau code.`);

    // Earlier codes for this number are left untouched: each one only works with the nonce held by the browser that
    // asked for it and expires on its own, so a stranger typing someone's number cannot cancel that person's sign-in.
    const id = crypto.randomUUID();
    const nonce = randomNonce();
    const code = randomCode(OTP_LENGTH);
    const expiresAt = new Date(Date.now() + settings.codeTtlSeconds * 1000).toISOString();
    const country = countryOfPhone(phone);
    const { error } = await db.from('wa_login_challenges').insert({ id, phone_e164: phone, phone_hash: pHash, ip_hash: iHash, country, nonce_hash: await nonceHash(sha256Hex, nonce), code_hash: await otpHash(id, code), max_attempts: settings.maxAttempts, expires_at: expiresAt });
    if (error) { console.error('wa login insert', error.code); return fail('Le code n’a pas pu être préparé. Réessaie.'); }
    if (withheld) {
      await db.from('wa_login_challenges').update({ consumed_at: new Date().toISOString(), delivery_status: 'failed', delivery_error: 'budget_withheld' }).eq('id', id);
      await securityEvent(db, { subject: pHash, event: 'wa_login_start', result: 'refused', error: 'budget' });
      return { ok: true, challengeId: id, nonce, phone: maskPhone(phone), expiresAt };
    }
    const sent = await sendWhatsAppOtp(phone, code, data.lang ?? 'fr');
    if (!sent.ok) {
      await db.from('wa_login_challenges').update({ consumed_at: new Date().toISOString(), delivery_status: 'failed', delivery_error: sent.code }).eq('id', id);
      await securityEvent(db, { subject: pHash, event: 'wa_login_send', result: 'failed', error: sent.code });
      return fail('Le message WhatsApp n’a pas pu être envoyé. Réessaie dans un instant.');
    }
    await db.from('wa_login_challenges').update({ provider_message_id: sent.messageId, delivery_status: 'accepted' }).eq('id', id);
    { const { reconcileOtpStatuses } = await import('./whatsapp.server'); await reconcileOtpStatuses(db, sent.messageId); }
    await db.rpc('bump_message_usage', { p_country: country ?? '??', p_provider: 'whatsapp', p_category: 'authentication', p_field: 'sent' });
    await securityEvent(db, { subject: pHash, event: 'wa_login_send', result: 'ok', flags: { country } });
    return { ok: true, challengeId: id, nonce, phone: maskPhone(phone), expiresAt };
  });

const verifySchema = z.object({ challengeId: z.string().uuid(), nonce: z.string().min(20).max(100), code: z.string().max(10) });

export const waLoginVerify = createServerFn({ method: 'POST' })
  .validator((d: unknown) => verifySchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; status: 'signin'; tokenHash: string } | { ok: true; status: 'new' } | Fail> => {
    const { db, sha256Hex, otpHash, securityEvent } = await deps();
    if (!isOtpCode(data.code.trim())) return fail(`Indique le code à ${OTP_LENGTH} chiffres reçu sur WhatsApp.`);
    const nHash = await nonceHash(sha256Hex, data.nonce);
    const { data: res, error } = await db.rpc('consume_wa_login_challenge', { p_id: data.challengeId, p_nonce_hash: nHash, p_hash: await otpHash(data.challengeId, data.code.trim()) });
    if (error) { console.error('wa login consume', error.code); return fail('Vérification impossible. Réessaie.'); }
    const row = (res as { ok: boolean; exhausted: boolean }[] | null)?.[0];
    if (!row) return fail('Code expiré. Demande un nouveau code.');
    if (!row.ok) return fail(row.exhausted ? 'Trop d’essais. Demande un nouveau code.' : 'Code incorrect.');
    const { data: ch, error: chErr } = await db.from('wa_login_challenges').select('phone_hash').eq('id', data.challengeId).maybeSingle();
    if (chErr || !ch) return fail('Vérification impossible. Réessaie.');
    const { data: identity, error: idErr } = await db.from('wa_identities').select('user_id').eq('phone_hash', ch.phone_hash).maybeSingle();
    // A read failure must never be taken for « new number » (that would offer a second account).
    if (idErr) return fail('Vérification impossible. Réessaie.');
    if (!identity) return { ok: true, status: 'new' };
    const { data: claimed, error: claimErr } = await db.rpc('claim_wa_login_completion', { p_id: data.challengeId, p_nonce_hash: nHash });
    if (claimErr) return fail('Vérification impossible. Réessaie.');
    if (!(claimed as unknown[] | null)?.length) return fail('Code expiré. Demande un nouveau code.');
    const tokenHash = await signInToken(db, identity.user_id);
    if (!tokenHash) return fail('Connexion impossible pour le moment. Réessaie.');
    await db.from('wa_identities').update({ last_login_at: new Date().toISOString() }).eq('user_id', identity.user_id);
    await securityEvent(db, { userId: identity.user_id, event: 'wa_login', result: 'ok' });
    return { ok: true, status: 'signin', tokenHash };
  });

const completeSchema = z.object({
  challengeId: z.string().uuid(), nonce: z.string().min(20).max(100),
  firstName: z.string().trim().min(1).max(60), lastName: z.string().trim().min(1).max(60),
  acceptTerms: z.literal(true),
});

/** New number: creates the account after the code was verified (within 10 minutes), then signs in. */
export const waLoginComplete = createServerFn({ method: 'POST' })
  .validator((d: unknown) => completeSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; tokenHash: string } | Fail> => {
    const { db, sha256Hex, securityEvent } = await deps();
    const { PRIVACY_VERSION } = await import('./privacy');
    const { data: claimed, error } = await db.rpc('claim_wa_login_completion', { p_id: data.challengeId, p_nonce_hash: await nonceHash(sha256Hex, data.nonce) });
    const ch = (claimed as { phone_e164: string; phone_hash: string; country: string | null }[] | null)?.[0];
    if (error || !ch) return fail('Code expiré. Recommence avec un nouveau code.');
    const { data: existing, error: exErr } = await db.from('wa_identities').select('user_id').eq('phone_hash', ch.phone_hash).maybeSingle();
    if (exErr) return fail('Vérification impossible. Recommence avec un nouveau code.');
    if (existing) return fail('Ce numéro a déjà un compte. Reconnecte-toi avec un nouveau code.');
    const name = `${data.firstName} ${data.lastName}`;
    const { data: created, error: createError } = await db.auth.admin.createUser({
      email: waEmail(ch.phone_e164), email_confirm: true,
      user_metadata: { name, first_name: data.firstName, last_name: data.lastName, contact_phone: ch.phone_e164, signup_channel: 'whatsapp' },
    });
    if (createError || !created.user) { console.error('wa signup create', createError?.status ?? ''); return fail('Le compte n’a pas pu être créé. Réessaie ou utilise ton e-mail.'); }
    const userId = created.user.id;
    const { error: idError } = await db.from('wa_identities').insert({ user_id: userId, phone_e164: ch.phone_e164, phone_hash: ch.phone_hash, country: ch.country, last_login_at: new Date().toISOString() });
    if (idError) { await db.auth.admin.deleteUser(userId); return fail('Ce numéro a déjà un compte. Reconnecte-toi avec un nouveau code.'); }
    // The number was proven by the code; the placeholder address is never shown.
    const { error: pErr } = await db.from('profiles').update({ email: '', phone: ch.phone_e164, phone_verified: true }).eq('id', userId);
    // No account without the recorded acceptance of the terms: undo everything and let the person retry.
    const { error: cErr } = pErr ? { error: pErr } : await db.from('consent_events').insert({ user_id: userId, purpose: 'terms', granted: true, policy_version: PRIVACY_VERSION, source: 'signup' });
    if (pErr || cErr) {
      console.error('wa signup finish', (pErr ?? cErr)?.code ?? '');
      await db.from('wa_identities').delete().eq('user_id', userId);
      await db.auth.admin.deleteUser(userId);
      return fail('Le compte n’a pas pu être créé. Réessaie dans un instant.');
    }
    await securityEvent(db, { userId, event: 'wa_signup', result: 'ok', flags: { country: ch.country } });
    const tokenHash = await signInToken(db, userId);
    if (!tokenHash) return fail('Compte créé. Reconnecte-toi avec un nouveau code.');
    return { ok: true, tokenHash };
  });
