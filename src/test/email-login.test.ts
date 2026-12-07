// E-mail sign-in code: always 6 digits, usable once, never sent to an address without an account.
import { beforeEach, describe, expect, it, vi } from 'vitest';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = { [k: string]: any; id?: any; nonce_hash?: any; consumed_at?: any; attempts?: any; max_attempts?: any; code_hash?: any; user_id?: any; p_email?: any; p_id?: any; p_nonce_hash?: any; p_hash?: any };
let challenges: Row[] = [];
const sent: { to: string; text: string }[] = [];
const USER_ID = '11111111-1111-4111-8111-111111111111';

function query(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let op: 'select' | 'insert' | 'update' = 'select';
  let payload: Row = {};
  const rows = () => (table === 'email_login_challenges' ? challenges : []);
  const run = () => {
    if (op === 'insert') { if (table === 'email_login_challenges') challenges.push({ attempts: 0, max_attempts: 5, consumed_at: null, created_at: new Date().toISOString(), ...payload }); return { data: [payload], error: null }; }
    const matched = rows().filter(r => filters.every(f => f(r)));
    if (op === 'update') matched.forEach(r => Object.assign(r, payload));
    return { data: matched, error: null, count: matched.length };
  };
  const b: Record<string, unknown> = {
    select: () => b, limit: () => b,
    insert: (p: Row) => { op = 'insert'; payload = p; return b; },
    update: (p: Row) => { op = 'update'; payload = p; return b; },
    eq: (c: string, v: unknown) => { filters.push(r => r[c] === v); return b; },
    is: (c: string, v: unknown) => { filters.push(r => (r[c] ?? null) === v); return b; },
    gte: (c: string, v: string) => { filters.push(r => (r[c] ?? new Date().toISOString()) >= v); return b; },
    then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve(run()).then(res, rej),
  };
  return b;
}

const db = {
  from: query,
  rpc: async (name: string, args: Row) => {
    if (name === 'auth_user_id_by_email') return { data: args.p_email === 'awa@exemple.ci' ? USER_ID : null, error: null };
    if (name === 'consume_email_login_challenge') {
      const c = challenges.find(x => x.id === args.p_id && x.nonce_hash === args.p_nonce_hash && !x.consumed_at && x.attempts < x.max_attempts);
      if (!c) return { data: [], error: null };
      c.attempts += 1;
      const ok = c.code_hash === args.p_hash;
      if (ok || c.attempts >= c.max_attempts) c.consumed_at = new Date().toISOString();
      return { data: [{ ok, exhausted: !ok && c.attempts >= c.max_attempts, user_id: c.user_id }], error: null };
    }
    return { data: null, error: null };
  },
  auth: { admin: {
    getUserById: async () => ({ data: { user: { email: 'awa@exemple.ci' } }, error: null }),
    generateLink: async () => ({ data: { properties: { hashed_token: 'one-time-hash' } }, error: null }),
  } },
};

vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    let validate: (d: unknown) => unknown = d => d;
    const chain = {
      validator: (v: (d: unknown) => unknown) => { validate = v; return chain; },
      handler: (h: (ctx: { data: unknown }) => unknown) => (opts: { data: unknown }) => h({ data: validate(opts.data) }),
    };
    return chain;
  },
}));
vi.mock('@tanstack/react-start/server', () => ({ getRequestHeader: () => '203.0.113.5' }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: db }));
vi.mock('@lovable.dev/email-js', () => ({ sendLovableEmail: async (m: { to: string; text: string }) => { sent.push({ to: m.to, text: m.text }); } }));

const { emailLoginStart, emailLoginVerify } = await import('@/one/emailLogin.functions');
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = (fn: unknown, data: Row) => (fn as any)({ data });

beforeEach(() => { challenges = []; sent.length = 0; process.env['LOVABLE_API_KEY'] = 'test'; });

describe('e-mail sign-in code', () => {
  it('sends a 6-digit code (not 8) and exchanges it once for a sign-in token', async () => {
    const start = await call(emailLoginStart, { email: ' Awa@Exemple.ci ', elapsedMs: 5000 });
    expect(start.ok).toBe(true);
    expect(sent).toHaveLength(1);
    const codes = sent[0]!.text.match(/\b\d{6,8}\b/g) ?? [];
    expect(codes).toHaveLength(1);
    expect(codes[0]).toMatch(/^\d{6}$/);
    const ok = await call(emailLoginVerify, { challengeId: start.challengeId, nonce: start.nonce, code: codes[0] });
    expect(ok).toEqual({ ok: true, tokenHash: 'one-time-hash' });
    const again = await call(emailLoginVerify, { challengeId: start.challengeId, nonce: start.nonce, code: codes[0] });
    expect(again.ok).toBe(false);
  });

  it('refuses an 8-digit code', async () => {
    const start = await call(emailLoginStart, { email: 'awa@exemple.ci', elapsedMs: 5000 });
    const res = await call(emailLoginVerify, { challengeId: start.challengeId, nonce: start.nonce, code: '12345678' });
    expect(res).toEqual({ ok: false, message: 'Indique le code à 6 chiffres reçu par e-mail.' });
  });

  it('answers the same for an unknown address but sends nothing', async () => {
    const start = await call(emailLoginStart, { email: 'inconnu@exemple.ci', elapsedMs: 5000 });
    expect(start.ok).toBe(true);
    expect(sent).toHaveLength(0);
  });

  it('a robot (trap filled or instant send) gets the same answer and no e-mail', async () => {
    expect((await call(emailLoginStart, { email: 'awa@exemple.ci', hp: 'x', elapsedMs: 5000 })).ok).toBe(true);
    challenges = [];
    expect((await call(emailLoginStart, { email: 'awa@exemple.ci', elapsedMs: 100 })).ok).toBe(true);
    expect(sent).toHaveLength(0);
  });

  it('sends at most 5 codes a day to the same address, answering the same afterwards', async () => {
    const old = new Date(Date.now() - 2 * 3600_000).toISOString();
    for (let i = 0; i < 5; i++) challenges.push({ id: `old${i}`, email_hash: undefined, created_at: old, consumed_at: old, attempts: 0, max_attempts: 5 });
    const first = await call(emailLoginStart, { email: 'awa@exemple.ci', elapsedMs: 5000 });
    const hash = challenges.at(-1)!['email_hash']; challenges.slice(0, 5).forEach(c => { c['email_hash'] = hash; });
    sent.length = 0; challenges.pop();
    void first;
    const res = await call(emailLoginStart, { email: 'awa@exemple.ci', elapsedMs: 5000 });
    expect(res.ok).toBe(true);
    expect(sent).toHaveLength(0);
  });

  it('makes the visitor wait 30 seconds before a new code', async () => {
    await call(emailLoginStart, { email: 'awa@exemple.ci', elapsedMs: 5000 });
    const second = await call(emailLoginStart, { email: 'awa@exemple.ci', elapsedMs: 5000 });
    expect(second.ok).toBe(false);
  });

  it('a new request for the same address does not cancel the code already received', async () => {
    const first = await call(emailLoginStart, { email: 'awa@exemple.ci', elapsedMs: 5000 });
    const firstCode = sent[0]!.text.match(/\b\d{6}\b/)![0];
    challenges[0]!['created_at'] = new Date(Date.now() - 60_000).toISOString();
    const stranger = await call(emailLoginStart, { email: 'awa@exemple.ci', elapsedMs: 5000 });
    expect(stranger.ok).toBe(true);
    const res = await call(emailLoginVerify, { challengeId: first.challengeId, nonce: first.nonce, code: firstCode });
    expect(res).toEqual({ ok: true, tokenHash: 'one-time-hash' });
  });
});
