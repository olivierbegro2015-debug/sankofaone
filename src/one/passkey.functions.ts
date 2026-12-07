import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import {
  PASSKEY_CHALLENGE_TTL_MS, PASSKEY_GRANT_TTL_MS, PASSKEY_LOGIN_WINDOW_MS, PASSKEY_MAX_PER_USER, PASSKEY_REGISTER_MAX_PER_USER,
  deviceLabel, isB64url, passkeyLoginAllowed, relyingParty,
} from './passkey';
import type { Deps } from './passkey.server';
import { sessionOf } from './sessionClaims';

// Fingerprint / face sign-in (WebAuthn passkeys). The phone checks the fingerprint or face itself and
// signs a single-use challenge; the server only keeps the public key. A passkey sign-in counts as the
// account's second step (possession of the device + fingerprint/face), recorded for the new session
// through a one-time grant claimed right after the session is created.

type Fail = { ok: false; message: string };
const fail = (message: string): Fail => ({ ok: false, message });
const RP_NAME = 'SANKOFA ONE';


function rpOf(d: Deps) { return relyingParty(d.getRequestHeader('origin')); }
function clientIp(d: Deps) { return d.getRequestHeader('cf-connecting-ip') ?? d.getRequestHeader('x-forwarded-for')?.split(',')[0]?.trim() ?? ''; }
function randomToken(): string {
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const credentialJson = z.object({
  id: z.string().max(1400),
  rawId: z.string().max(1400),
  type: z.literal('public-key'),
  response: z.record(z.string(), z.unknown()),
  clientExtensionResults: z.record(z.string(), z.unknown()).optional().default({}),
  authenticatorAttachment: z.string().max(40).optional(),
}).passthrough();
const verifySchema = z.object({ challengeId: z.string().uuid(), credential: credentialJson });
const bounded = (d: unknown) => { if (JSON.stringify(d ?? null).length > 24_000) throw new Error('Réponse trop longue'); return d; };

/** Passkeys of the signed-in account, for « Mon compte ». */
export const passkeyStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const d = await (await import('./passkey.server')).passkeyDeps();
    const rp = rpOf(d);
    const { data, error } = await d.db.from('passkey_credentials').select('id,rp_id,credential_id,label,device_type,backed_up,created_at,last_used_at')
      .eq('user_id', context.userId).eq('status', 'active').order('created_at', { ascending: true });
    // Unreadable list: show an error, never « no passkey ».
    if (error) throw new Error(`passkey status ${error.code}`);
    return {
      passkeys: (data ?? []).map(p => ({ id: p.id, label: p.label, synced: p.backed_up, createdAt: p.created_at, lastUsedAt: p.last_used_at, credentialId: p.credential_id, thisSite: rp ? p.rp_id === rp.rpID : false })),
      siteSupported: Boolean(rp),
      max: PASSKEY_MAX_PER_USER,
    };
  });

/** Step 1 of adding a passkey on this phone/computer. Requires a session that passed its second step. */
export const passkeyRegisterOptions = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const d = await (await import('./passkey.server')).passkeyDeps();
    const rp = rpOf(d);
    if (!rp) return fail('La connexion par empreinte n’est pas disponible sur cette adresse.');
    const userId = context.userId; const session = sessionOf(context.claims);
    if (await d.secondStepMissing(d.db, userId, session)) return fail('Valide d’abord ton code WhatsApp sur cette session.');
    const since = new Date(Date.now() - PASSKEY_LOGIN_WINDOW_MS).toISOString();
    const [{ data: existing }, { count }, { data: user }] = await Promise.all([
      d.db.from('passkey_credentials').select('credential_id,transports').eq('user_id', userId).eq('rp_id', rp.rpID).eq('status', 'active'),
      d.db.from('passkey_challenges').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('purpose', 'register').gte('created_at', since),
      d.db.auth.admin.getUserById(userId),
    ]);
    const { count: active } = await d.db.from('passkey_credentials').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('status', 'active');
    if ((active ?? 0) >= PASSKEY_MAX_PER_USER) return fail(`Tu as déjà ${PASSKEY_MAX_PER_USER} appareils. Retires-en un avant d’en ajouter.`);
    if ((count ?? 0) >= PASSKEY_REGISTER_MAX_PER_USER) return fail('Trop d’essais. Réessaie dans quelques minutes.');
    const meta = (user.user?.user_metadata ?? {}) as { name?: string };
    const email = user.user?.email ?? '';
    const name = (meta.name || email.split('@')[0] || 'SANKOFA ONE').slice(0, 64);
    const options = await d.wa.generateRegistrationOptions({
      rpName: RP_NAME, rpID: rp.rpID, userName: (email || name).slice(0, 64), userDisplayName: name,
      userID: new TextEncoder().encode(userId), attestationType: 'none', timeout: PASSKEY_CHALLENGE_TTL_MS,
      excludeCredentials: (existing ?? []).map(c => ({ id: c.credential_id, transports: c.transports as never })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    });
    const { data: ch, error } = await d.db.from('passkey_challenges').insert({ user_id: userId, purpose: 'register', rp_id: rp.rpID, origin: rp.origin, challenge: options.challenge, session_id: session ?? null, expires_at: new Date(Date.now() + PASSKEY_CHALLENGE_TTL_MS).toISOString() }).select('id').single();
    if (error || !ch) return fail('Réessaie dans un instant.');
    return { ok: true as const, challengeId: ch.id, options };
  });

/** Step 2: the phone answered; keep its public key. */
export const passkeyRegisterVerify = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => verifySchema.parse(bounded(v)))
  .handler(async ({ data, context }) => {
    const d = await (await import('./passkey.server')).passkeyDeps();
    const userId = context.userId;
    const session = sessionOf(context.claims) ?? null;
    let lookup = d.db.from('passkey_challenges').select('id,challenge,user_id,rp_id,origin,session_id')
      .eq('id', data.challengeId).eq('purpose', 'register').eq('user_id', userId)
      .is('consumed_at', null).gt('expires_at', new Date().toISOString());
    lookup = session === null ? lookup.is('session_id', null) : lookup.eq('session_id', session);
    const { data: ch, error: chErr } = await lookup.maybeSingle();
    if (chErr) return fail('Enregistrement impossible pour le moment. Réessaie.');
    if (!ch || ch.user_id !== userId || ch.session_id !== session) return fail('Demande expirée. Recommence.');
    const rp = rpOf(d);
    if (!rp || rp.rpID !== ch.rp_id || rp.origin !== ch.origin) return fail('Demande expirée. Recommence.');
    let result;
    try {
      result = await d.wa.verifyRegistrationResponse({ response: data.credential as never, expectedChallenge: ch.challenge, expectedOrigin: ch.origin, expectedRPID: ch.rp_id, requireUserVerification: true });
    } catch { result = null; }
    if (!result?.verified || !result.registrationInfo) {
      await d.securityEvent(d.db, { userId, event: 'passkey_register', result: 'refused', error: 'verification' });
      return fail('Ton appareil n’a pas confirmé. Réessaie.');
    }
    const { credential, credentialDeviceType, credentialBackedUp } = result.registrationInfo;
    if (!isB64url(credential.id)) return fail('Ton appareil n’a pas confirmé. Réessaie.');
    // Mutate only after owner/session/origin and cryptographic proof are verified.
    // Atomic compare-and-set: concurrent valid responses can win at most once.
    let consume = d.db.from('passkey_challenges').update({ consumed_at: new Date().toISOString() })
      .eq('id', ch.id).eq('purpose', 'register').eq('user_id', userId).eq('challenge', ch.challenge)
      .is('consumed_at', null).gt('expires_at', new Date().toISOString());
    consume = session === null ? consume.is('session_id', null) : consume.eq('session_id', session);
    const { data: consumed, error: consumeErr } = await consume.select('id');
    if (consumeErr) return fail('Enregistrement impossible pour le moment. Réessaie.');
    if (!consumed?.length) return fail('Demande expirée. Recommence.');
    const { error } = await d.db.from('passkey_credentials').insert({
      user_id: userId, rp_id: ch.rp_id, credential_id: credential.id, public_key: d.isoBase64URL.fromBuffer(credential.publicKey),
      counter: credential.counter, transports: (credential.transports ?? []).slice(0, 8), device_type: credentialDeviceType, backed_up: credentialBackedUp,
      label: deviceLabel(d.getRequestHeader('user-agent')),
    });
    if (error) { console.error('passkey insert failed', error.code, error.message); return fail(/duplicate|unique/i.test(error.message) ? 'Cet appareil est déjà enregistré.' : 'Enregistrement impossible. Réessaie.'); }
    await d.securityEvent(d.db, { userId, event: 'passkey_register', result: 'ok', flags: { synced: credentialBackedUp } });
    return { ok: true as const };
  });

/** Remove a passkey (lost or sold phone). */
export const passkeyRevoke = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ id: z.string().uuid() }).parse(v))
  .handler(async ({ data, context }) => {
    const d = await (await import('./passkey.server')).passkeyDeps();
    if (await d.secondStepMissing(d.db, context.userId, sessionOf(context.claims))) return fail('Valide d’abord ton code WhatsApp sur cette session.');
    const { data: rows, error } = await d.db.from('passkey_credentials').update({ status: 'revoked', revoked_at: new Date().toISOString() })
      .eq('id', data.id).eq('user_id', context.userId).eq('status', 'active').select('id');
    if (error || !rows?.length) return fail('Appareil introuvable.');
    await d.securityEvent(d.db, { userId: context.userId, event: 'passkey_revoke', result: 'ok' });
    return { ok: true as const };
  });

/** Public: start a fingerprint/face sign-in (the phone proposes the accounts it knows). */
export const passkeyLoginOptions = createServerFn({ method: 'POST' })
  .handler(async () => {
    const d = await (await import('./passkey.server')).passkeyDeps();
    const rp = rpOf(d);
    if (!rp) return fail('La connexion par empreinte n’est pas disponible sur cette adresse.');
    const ip = clientIp(d); const iHash = ip ? await d.ipHash(ip) : null;
    if (iHash) {
      const { count } = await d.db.from('passkey_challenges').select('id', { count: 'exact', head: true }).eq('ip_hash', iHash).eq('purpose', 'login').gte('created_at', new Date(Date.now() - PASSKEY_LOGIN_WINDOW_MS).toISOString());
      if (!passkeyLoginAllowed(count ?? 0)) return fail('Trop d’essais. Réessaie dans quelques minutes.');
    }
    const options = await d.wa.generateAuthenticationOptions({ rpID: rp.rpID, userVerification: 'required', timeout: PASSKEY_CHALLENGE_TTL_MS });
    const { data: ch, error } = await d.db.from('passkey_challenges').insert({ purpose: 'login', rp_id: rp.rpID, origin: rp.origin, challenge: options.challenge, ip_hash: iHash, expires_at: new Date(Date.now() + PASSKEY_CHALLENGE_TTL_MS).toISOString() }).select('id').single();
    if (error || !ch) return fail('Réessaie dans un instant.');
    return { ok: true as const, challengeId: ch.id, options };
  });

const LOGIN_FAILED = 'Empreinte non reconnue sur SANKOFA ONE. Ajoute-la d’abord dans « Mon compte », ou connecte-toi autrement.';

/** Public: check the phone's signature and hand back a one-time sign-in token + second-step grant. */
export const passkeyLoginVerify = createServerFn({ method: 'POST' })
  .validator((v: unknown) => verifySchema.parse(bounded(v)))
  .handler(async ({ data }): Promise<{ ok: true; tokenHash: string; grantId: string; grant: string } | Fail> => {
    const d = await (await import('./passkey.server')).passkeyDeps();
    const { data: ch, error: chErr } = await d.db.from('passkey_challenges')
      .select('id,challenge,user_id,rp_id,origin,session_id').eq('id', data.challengeId).eq('purpose', 'login')
      .is('consumed_at', null).gt('expires_at', new Date().toISOString()).maybeSingle();
    if (chErr) return fail('Connexion impossible pour le moment. Réessaie.');
    const rp = rpOf(d);
    if (!ch || !rp || rp.rpID !== ch.rp_id || rp.origin !== ch.origin) return fail('Demande expirée. Recommence.');
    if (!isB64url(data.credential.id)) return fail(LOGIN_FAILED);
    const { data: cred, error: credErr } = await d.db.from('passkey_credentials').select('id,user_id,public_key,counter,transports')
      .eq('rp_id', ch.rp_id).eq('credential_id', data.credential.id).eq('status', 'active').maybeSingle();
    // A read failure is not an unknown key: no refusal logged, the person retries.
    if (credErr) return fail('Connexion impossible pour le moment. Réessaie.');
    if (!cred) { await d.securityEvent(d.db, { event: 'passkey_login', result: 'refused', error: 'unknown_credential' }); return fail(LOGIN_FAILED); }
    const handle = (data.credential.response as { userHandle?: unknown }).userHandle;
    if (typeof handle === 'string' && handle) {
      let owner = '';
      try { owner = new TextDecoder().decode(d.isoBase64URL.toBuffer(handle)); } catch { owner = ''; }
      if (owner !== cred.user_id) return fail(LOGIN_FAILED);
    }
    let result;
    try {
      result = await d.wa.verifyAuthenticationResponse({
        response: data.credential as never, expectedChallenge: ch.challenge, expectedOrigin: ch.origin, expectedRPID: ch.rp_id, requireUserVerification: true,
        credential: { id: data.credential.id, publicKey: d.isoBase64URL.toBuffer(cred.public_key), counter: Number(cred.counter), transports: cred.transports as never },
      });
    } catch { result = null; }
    if (!result?.verified) { await d.securityEvent(d.db, { userId: cred.user_id, event: 'passkey_login', result: 'refused', error: 'signature' }); return fail(LOGIN_FAILED); }
    // A forged response must not burn someone else's login attempt.
    const { data: consumed, error: consumeErr } = await d.db.from('passkey_challenges')
      .update({ consumed_at: new Date().toISOString() }).eq('id', ch.id).eq('purpose', 'login')
      .eq('challenge', ch.challenge).is('consumed_at', null).gt('expires_at', new Date().toISOString()).select('id');
    if (consumeErr) return fail('Connexion impossible pour le moment. Réessaie.');
    if (!consumed?.length) return fail('Demande expirée. Recommence.');
    await d.db.from('passkey_credentials').update({ counter: result.authenticationInfo.newCounter, last_used_at: new Date().toISOString() }).eq('id', cred.id);
    const { data: u, error: uErr } = await d.db.auth.admin.getUserById(cred.user_id);
    if (uErr) return fail('Connexion impossible pour le moment. Réessaie.');
    const email = u.user?.email;
    if (!email) return fail(LOGIN_FAILED);
    const { data: link, error: linkError } = await d.db.auth.admin.generateLink({ type: 'magiclink', email });
    const tokenHash = link?.properties?.hashed_token;
    if (linkError || !tokenHash) return fail('Connexion impossible pour le moment. Réessaie.');
    const grant = randomToken();
    const { error: grantErr } = await d.db.from('passkey_challenges').update({ user_id: cred.user_id, grant_hash: await d.sha256Hex(`passkey-grant:${grant}`) }).eq('id', data.challengeId);
    if (grantErr) return fail('Connexion impossible pour le moment. Réessaie.');
    await d.securityEvent(d.db, { userId: cred.user_id, event: 'passkey_login', result: 'ok' });
    return { ok: true, tokenHash, grantId: data.challengeId, grant };
  });

/** The new session claims its passkey grant once: the session counts as having passed its second step. */
export const passkeyClaimSession = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ grantId: z.string().uuid(), grant: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).parse(v))
  .handler(async ({ data, context }) => {
    const d = await (await import('./passkey.server')).passkeyDeps();
    const session = sessionOf(context.claims);
    if (!session) return fail('Session inconnue.');
    const since = new Date(Date.now() - PASSKEY_GRANT_TTL_MS).toISOString();
    const { data: rows, error: claimErr } = await d.db.from('passkey_challenges').update({ grant_used_at: new Date().toISOString() })
      .eq('id', data.grantId).eq('purpose', 'login').eq('user_id', context.userId).eq('grant_hash', await d.sha256Hex(`passkey-grant:${data.grant}`))
      .is('grant_used_at', null).gte('consumed_at', since).select('id');
    if (claimErr) return fail('Réessaie dans un instant.');
    if (!rows?.length) return fail('Autorisation expirée.');
    const { error } = await d.db.from('sms_verified_sessions').upsert({ session_id: session, user_id: context.userId, verified_at: new Date().toISOString(), channel: 'passkey' });
    if (error) return fail('Réessaie dans un instant.');
    return { ok: true as const };
  });
