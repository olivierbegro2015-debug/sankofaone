import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { EMAIL_CODE_TTL_MS, OTP_LENGTH, OTP_WINDOW_MS, isOtpCode, isWaEmail, otpSendAllowed } from './authOtp';

// Sign-in by e-mail code (public functions: the caller has no session yet). The 6-digit code is
// generated here, stored hashed and bound to the browser that asked for it (random nonce); only a
// correct code yields a one-time sign-in token. The answer is the same whether or not the address
// has an account, so the form never reveals which e-mails are registered.

type Fail = { ok: false; message: string };
const fail = (message: string): Fail => ({ ok: false, message });

async function deps() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { ipHash, otpHash, securityEvent } = await import('./authOtp.server');
  const { sha256Hex } = await import('./whatsapp.server');
  const { randomCode } = await import('./sms.server');
  return { db: supabaseAdmin, ipHash, otpHash, securityEvent, sha256Hex, randomCode };
}

function randomNonce(): string {
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const emailSchema = z.string().trim().toLowerCase().email().max(254);
const startSchema = z.object({ email: emailSchema, hp: z.string().max(200).optional(), elapsedMs: z.number().optional() });
/** Au plus ce nombre de codes envoyés à une même adresse par 24 h, quel que soit le demandeur. */
export const EMAIL_CODES_PER_DAY = 5;

export const emailLoginStart = createServerFn({ method: 'POST' })
  .validator((d: unknown) => startSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; challengeId: string; nonce: string } | Fail> => {
    const { db, ipHash, otpHash, securityEvent, sha256Hex, randomCode } = await deps();
    const email = data.email;
    const eHash = await sha256Hex(`email-login:${email}`);
    const { getRequestHeader } = await import('@tanstack/react-start/server');
    const ip = getRequestHeader('cf-connecting-ip') ?? getRequestHeader('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
    const iHash = ip ? await ipHash(ip) : null;
    const since = new Date(Date.now() - OTP_WINDOW_MS).toISOString();
    const recent = async (col: string, val: string | null) => {
      if (!val) return [] as number[];
      const { data: r, error: rErr } = await db.from('email_login_challenges').select('created_at').eq(col, val).gte('created_at', since).limit(50);
      if (rErr) return null; // unreadable history: never skip the send limit
      return (r ?? []).map(x => Date.parse(x.created_at as string));
    };
    const emailTimes = await recent('email_hash', eHash);
    const ipTimes = await recent('ip_hash', iHash);
    if (!emailTimes || !ipTimes) return fail('Envoi impossible pour le moment. Réessaie.');
    const allowed = otpSendAllowed({ user: emailTimes, phone: emailTimes, ip: ipTimes }, Date.now());
    if (!allowed.ok) return fail(`Par sécurité, patiente ${allowed.waitSeconds} secondes avant de demander un nouveau code.`);

    // Robot (piège ou envoi instantané) ou adresse déjà servie 5 fois en 24 h : même réponse qu'une vraie demande, aucun e-mail.
    const { looksAutomated } = await import('./antiSpam');
    const daySince = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { count: dayCount, error: dayErr } = await db.from('email_login_challenges').select('id', { count: 'exact', head: true }).eq('email_hash', eHash).gte('created_at', daySince);
    if (dayErr) return fail('Envoi impossible pour le moment. Réessaie.');
    const silent = looksAutomated({ honeypot: data.hp, elapsedMs: data.elapsedMs }) || (dayCount ?? 0) >= EMAIL_CODES_PER_DAY;
    const { data: found, error: foundErr } = silent ? { data: null, error: null } : await db.rpc('auth_user_id_by_email', { p_email: email });
    if (foundErr) return fail('Envoi impossible pour le moment. Réessaie.');
    const userId = !isWaEmail(email) && typeof found === 'string' ? found : null;
    // Earlier codes for this address are left untouched: each one only works with the nonce held by the browser that
    // asked for it and expires on its own, so a stranger typing someone's address cannot cancel that person's sign-in.
    const id = crypto.randomUUID();
    const nonce = randomNonce();
    const code = randomCode(OTP_LENGTH);
    const { error } = await db.from('email_login_challenges').insert({
      id, email_hash: eHash, ip_hash: iHash, user_id: userId,
      nonce_hash: await sha256Hex(`email-login-nonce:${nonce}`), code_hash: await otpHash(id, code),
      expires_at: new Date(Date.now() + EMAIL_CODE_TTL_MS).toISOString(),
    });
    if (error) { console.error('email login insert', error.code); return fail('Le code n’a pas pu être préparé. Réessaie.'); }
    // No account: nothing is sent, but the answer stays identical.
    if (userId) {
      try {
        await sendLoginCode(email, code, id);
        await securityEvent(db, { userId, event: 'email_login_send', result: 'ok' });
      } catch (e) {
        console.error('email login send', (e as { code?: string }).code ?? '');
        await db.from('email_login_challenges').update({ consumed_at: new Date().toISOString() }).eq('id', id);
        await securityEvent(db, { userId, event: 'email_login_send', result: 'failed' });
        return fail('L’e-mail n’a pas pu être envoyé. Réessaie dans un instant.');
      }
    }
    return { ok: true, challengeId: id, nonce };
  });

async function sendLoginCode(to: string, code: string, challengeId: string) {
  const React = await import('react');
  const { render } = await import('@react-email/render');
  const { sendLovableEmail } = await import('@lovable.dev/email-js');
  const { CodeEmail } = await import('@/lib/email-templates/code-email');
  const apiKey = process.env['LOVABLE_API_KEY'];
  if (!apiKey) throw Object.assign(new Error('not configured'), { code: 'NOT_CONFIGURED' });
  const element = React.createElement(CodeEmail, { siteName: 'Sankofa One', title: 'Ton code de connexion', intro: 'Saisis ce code dans Sankofa One pour te connecter :', token: code });
  await sendLovableEmail({
    to, from: { name: 'Sankofa One', address: 'noreply@sankofaone.com' }, sender_domain: 'sankofaone.com',
    subject: 'Ton code de connexion Sankofa One',
    html: await render(element), text: await render(element, { plainText: true }),
    purpose: 'transactional', label: 'login-code', idempotency_key: `login-code-${challengeId}`,
  }, { apiKey, sendUrl: process.env['LOVABLE_SEND_URL'] });
}

const verifySchema = z.object({ challengeId: z.string().uuid(), nonce: z.string().min(20).max(100), code: z.string().max(10) });

export const emailLoginVerify = createServerFn({ method: 'POST' })
  .validator((d: unknown) => verifySchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; tokenHash: string } | Fail> => {
    const { db, otpHash, securityEvent, sha256Hex } = await deps();
    const code = data.code.trim();
    if (!isOtpCode(code)) return fail(`Indique le code à ${OTP_LENGTH} chiffres reçu par e-mail.`);
    const { data: res, error } = await db.rpc('consume_email_login_challenge', { p_id: data.challengeId, p_nonce_hash: await sha256Hex(`email-login-nonce:${data.nonce}`), p_hash: await otpHash(data.challengeId, code) });
    if (error) { console.error('email login consume', error.code); return fail('Vérification impossible. Réessaie.'); }
    const row = (res as { ok: boolean; exhausted: boolean; user_id: string | null }[] | null)?.[0];
    if (!row) return fail('Code expiré. Demande un nouveau code.');
    if (!row.ok || !row.user_id) return fail(row.exhausted ? 'Trop d’essais. Demande un nouveau code.' : 'Code incorrect.');
    const { data: u, error: userError } = await db.auth.admin.getUserById(row.user_id);
    if (userError || !u.user?.email) return fail('Connexion impossible pour le moment. Réessaie.');
    const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: 'magiclink', email: u.user.email });
    const tokenHash = link?.properties?.hashed_token;
    if (linkError || !tokenHash) { console.error('email login link', linkError?.status ?? ''); return fail('Connexion impossible pour le moment. Réessaie.'); }
    await securityEvent(db, { userId: row.user_id, event: 'email_login', result: 'ok' });
    return { ok: true, tokenHash };
  });
