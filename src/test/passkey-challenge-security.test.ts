import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Deps } from '@/one/passkey.server';

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({ userId: '11111111-1111-4111-8111-111111111111', session: 'session-owner', origin: 'http://localhost:8080' }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  let validate: (data: unknown) => unknown = data => data;
  const chain = {
    middleware: () => chain,
    validator: (validator: (data: unknown) => unknown) => { validate = validator; return chain; },
    handler: (handler: (args: { data: unknown; context: unknown }) => unknown) =>
      async (options: { data?: unknown } = {}) => handler({ data: validate(options.data), context: { userId: state.userId, claims: { session_id: state.session } } }),
  };
  return chain;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
const functions = await import('@/one/passkey.functions');
const server = await import('@/one/passkey.server');
const call = (fn: unknown, data?: unknown) => (fn as (options: { data?: unknown }) => Promise<Row>)({ data });
const ID = '22222222-2222-4222-8222-222222222222';
const CREDENTIAL = 'abcdefghijklmnop1234567890';
let tables: Record<string, Row[]>;
let verified: boolean;
let generatedLinks: number;
let verifyCalls: number;
let readError: boolean;
let expireDuringVerification: boolean;

function from(table: string) {
  const rows = tables[table] ?? (tables[table] = []);
  const filters: ((row: Row) => boolean)[] = [];
  let change: Row | null = null;
  let insertion: Row | null = null;
  const execute = () => {
    if (readError && !change && !insertion) return { data: null, error: { code: 'unavailable' }, count: 0 };
    if (insertion) rows.push({ id: ID, status: 'active', consumed_at: null, ...insertion });
    const selected = rows.filter(row => filters.every(filter => filter(row)));
    if (change) for (const row of selected) Object.assign(row, change);
    return { data: selected.map(row => ({ ...row })), error: null, count: selected.length };
  };
  const builder = {
    select: () => builder,
    eq: (key: string, value: unknown) => { filters.push(row => row[key] === value); return builder; },
    is: (key: string, value: unknown) => { filters.push(row => (row[key] ?? null) === value); return builder; },
    gt: (key: string, value: string) => { filters.push(row => String(row[key]) > value); return builder; },
    gte: (key: string, value: string) => { filters.push(row => String(row[key]) >= value); return builder; },
    order: () => builder,
    update: (payload: Row) => { change = payload; return builder; },
    insert: (payload: Row) => { insertion = payload; return builder; },
    upsert: (payload: Row) => { insertion = payload; return builder; },
    maybeSingle: async () => { const result = execute(); return { ...result, data: result.data?.[0] ?? null }; },
    single: async () => { const result = execute(); return { ...result, data: result.data?.[0] ?? null }; },
    then: (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) => Promise.resolve(execute()).then(resolve, reject),
  };
  return builder;
}
function challenge(purpose: 'register' | 'login', overrides: Row = {}) {
  const row = { id: ID, challenge: 'challenge1234567890', purpose, user_id: purpose === 'register' ? state.userId : null,
    session_id: purpose === 'register' ? state.session : null, rp_id: 'localhost', origin: state.origin,
    consumed_at: null, expires_at: '2050-01-01T00:00:00.000Z', ...overrides };
  tables['passkey_challenges'] = [row];
  return row;
}
function seedCredential() {
  tables['passkey_credentials'] = [{ id: 'cred-row', user_id: state.userId, rp_id: 'localhost', credential_id: CREDENTIAL,
    public_key: 'abcdefghijklmnop', counter: 0, transports: [], status: 'active' }];
}
const response = { challengeId: ID, credential: { id: CREDENTIAL, rawId: CREDENTIAL, type: 'public-key', response: {} } };

beforeEach(() => {
  state.userId = '11111111-1111-4111-8111-111111111111'; state.session = 'session-owner'; state.origin = 'http://localhost:8080';
  tables = {}; verified = true; generatedLinks = 0; verifyCalls = 0; readError = false; expireDuringVerification = false;
  const check = () => {
    verifyCalls++;
    if (expireDuringVerification) {
      const row = tables['passkey_challenges']?.[0];
      if (row) row['expires_at'] = '2000-01-01T00:00:00.000Z';
    }
  };
  const deps = {
    db: { from, rpc: () => { throw new Error('Unverified challenge consumption is forbidden'); }, auth: { admin: {
      getUserById: async () => ({ data: { user: { email: 'local-test@example.invalid', user_metadata: {} } }, error: null }),
      generateLink: async () => { generatedLinks++; return { data: { properties: { hashed_token: 'local-test-token' } }, error: null }; },
    } } },
    getRequestHeader: (name: string) => name === 'origin' ? state.origin : '',
    secondStepMissing: async () => false, ipHash: async () => 'local-ip', sha256Hex: async (value: string) => `hash:${value}`,
    securityEvent: async () => {}, isoBase64URL: { fromBuffer: () => 'abcdefghijklmnop', toBuffer: () => new Uint8Array(32) },
    wa: {
      generateRegistrationOptions: async () => ({ challenge: 'challenge1234567890' }),
      generateAuthenticationOptions: async () => ({ challenge: 'challenge1234567890' }),
      verifyRegistrationResponse: async () => { check(); return { verified, registrationInfo: { credential: { id: CREDENTIAL, publicKey: new Uint8Array(32), counter: 0 }, credentialDeviceType: 'singleDevice', credentialBackedUp: false } }; },
      verifyAuthenticationResponse: async () => { check(); return { verified, authenticationInfo: { newCounter: 1 } }; },
    },
  } as unknown as Deps;
  vi.spyOn(server, 'passkeyDeps').mockResolvedValue(deps);
});

describe('activation : défis non invalidables par un tiers', () => {
  it('ne consomme pas le défi d’un autre compte', async () => {
    const row = challenge('register', { user_id: '33333333-3333-4333-8333-333333333333' });
    expect((await call(functions.passkeyRegisterVerify, response))['ok']).toBe(false);
    expect(row['consumed_at']).toBeNull(); expect(verifyCalls).toBe(0);
  });
  it('ne consomme pas le défi d’une autre session', async () => {
    const row = challenge('register', { session_id: 'another-session' });
    expect((await call(functions.passkeyRegisterVerify, response))['ok']).toBe(false);
    expect(row['consumed_at']).toBeNull();
  });
  it('ne consomme pas une réponse cryptographique invalide', async () => {
    const row = challenge('register'); verified = false;
    expect((await call(functions.passkeyRegisterVerify, response))['ok']).toBe(false);
    expect(row['consumed_at']).toBeNull(); expect(tables['passkey_credentials'] ?? []).toHaveLength(0);
  });
  it('préserve options → activation → liste des appareils', async () => {
    expect((await call(functions.passkeyRegisterOptions))['ok']).toBe(true);
    expect((await call(functions.passkeyRegisterVerify, response))['ok']).toBe(true);
    expect((await call(functions.passkeyStatus))['passkeys']).toHaveLength(1);
    expect((await call(functions.passkeyRegisterVerify, response))['ok']).toBe(false);
  });
  it('n’enregistre qu’un appareil lors de réponses concurrentes', async () => {
    challenge('register');
    const results = await Promise.all([call(functions.passkeyRegisterVerify, response), call(functions.passkeyRegisterVerify, response)]);
    expect(results.filter(result => result['ok'])).toHaveLength(1);
    expect(tables['passkey_credentials']).toHaveLength(1);
  });
});

describe('connexion : signature avant consommation atomique', () => {
  it('ne consomme pas un défi sur une signature forgée et permet ensuite la vraie réponse', async () => {
    const row = challenge('login'); seedCredential(); verified = false;
    expect((await call(functions.passkeyLoginVerify, response))['ok']).toBe(false);
    expect(row['consumed_at']).toBeNull(); expect(generatedLinks).toBe(0);
    verified = true;
    expect((await call(functions.passkeyLoginVerify, response))['ok']).toBe(true);
    expect(generatedLinks).toBe(1);
  });
  it('préserve options → connexion → autorisation de la nouvelle session', async () => {
    seedCredential();
    expect((await call(functions.passkeyLoginOptions))['ok']).toBe(true);
    const login = await call(functions.passkeyLoginVerify, response);
    expect(login['ok']).toBe(true);
    const grant = { grantId: login['grantId'], grant: login['grant'] };
    expect((await call(functions.passkeyClaimSession, grant))['ok']).toBe(true);
    expect((await call(functions.passkeyClaimSession, grant))['ok']).toBe(false);
    expect(tables['sms_verified_sessions']).toHaveLength(1);
  });
  it('ne délivre qu’une connexion sur deux réponses concurrentes et refuse le rejeu', async () => {
    challenge('login'); seedCredential();
    const results = await Promise.all([call(functions.passkeyLoginVerify, response), call(functions.passkeyLoginVerify, response)]);
    expect(results.filter(result => result['ok'])).toHaveLength(1); expect(generatedLinks).toBe(1);
    expect((await call(functions.passkeyLoginVerify, response))['ok']).toBe(false); expect(generatedLinks).toBe(1);
  });
  it.each(['register', 'login'] as const)('refuse un défi %s expiré pendant la vérification', async purpose => {
    challenge(purpose); seedCredential(); expireDuringVerification = true;
    const fn = purpose === 'register' ? functions.passkeyRegisterVerify : functions.passkeyLoginVerify;
    expect((await call(fn, response))['ok']).toBe(false); expect(generatedLinks).toBe(0);
    expect(tables['passkey_challenges']?.[0]?.['consumed_at']).toBeNull();
  });
  it.each(['register', 'login'] as const)('ne consomme pas le défi %s sur un autre site', async purpose => {
    const row = challenge(purpose); seedCredential(); state.origin = 'https://sankofaone.com';
    const fn = purpose === 'register' ? functions.passkeyRegisterVerify : functions.passkeyLoginVerify;
    expect((await call(fn, response))['ok']).toBe(false); expect(row['consumed_at']).toBeNull();
  });
  it('échoue sans mutation si la lecture est indisponible', async () => {
    const row = challenge('login'); seedCredential(); readError = true;
    expect((await call(functions.passkeyLoginVerify, response))['ok']).toBe(false);
    expect(row['consumed_at']).toBeNull(); expect(generatedLinks).toBe(0);
  });
});