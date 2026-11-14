// Meta WhatsApp Cloud API webhook: subscription challenge, HMAC-SHA256 signature, idempotent processing, delivery receipts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = { [k: string]: any; kind?: any; external_id?: any; outcome?: any; wa_id?: any; type?: any; status?: any; message_id?: any; text?: any; body?: any; processed_at?: any };
const tables = new Map<string, Row[]>();
const rowsOf = (t: string) => { if (!tables.has(t)) tables.set(t, []); return tables.get(t)!; };

// Minimal in-memory stand-in for the admin database client (only what the webhook path uses).
function query(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let op: 'select' | 'insert' | 'update' | 'upsert' = 'select';
  let payload: Row | Row[] = {};
  let wantSingle: 'one' | 'maybe' | null = null;
  const run = () => {
    const rows = rowsOf(table);
    if (op === 'insert') {
      const list = Array.isArray(payload) ? payload : [payload];
      for (const r of list) {
        if (table === 'whatsapp_events' && rows.some(x => x.kind === r.kind && x.external_id === r.external_id)) return { data: null, error: { code: '23505' } };
        rows.push({ processed_at: null, ...r });
      }
      return { data: list, error: null };
    }
    if (op === 'upsert') {
      const r = payload as Row;
      let found = rows.find(x => x.wa_id === r.wa_id);
      if (!found) { found = { step: 'menu', country: null, answers: {}, handoff_at: null, opted_out_at: null, link_attempts: 0, link_locked_until: null, user_id: null, ...r }; rows.push(found); }
      return { data: wantSingle ? found : [found], error: null };
    }
    const matched = rows.filter(r => filters.every(f => f(r)));
    if (op === 'update') { for (const r of matched) Object.assign(r, payload); return { data: matched, error: null }; }
    if (wantSingle) return { data: matched[0] ?? null, error: null };
    return { data: matched, error: null };
  };
  const b: Record<string, unknown> = {
    select: () => b, order: () => b, limit: () => b,
    insert: (p: Row | Row[]) => { op = 'insert'; payload = p; return b; },
    update: (p: Row) => { op = 'update'; payload = p; return b; },
    upsert: (p: Row) => { op = 'upsert'; payload = p; return b; },
    eq: (k: string, v: unknown) => { filters.push(r => r[k] === v); return b; },
    neq: (k: string, v: unknown) => { filters.push(r => r[k] !== v); return b; },
    is: (k: string, v: unknown) => { filters.push(r => (r[k] ?? null) === v); return b; },
    in: (k: string, v: unknown[]) => { filters.push(r => v.includes(r[k])); return b; },
    maybeSingle: () => { wantSingle = 'maybe'; return Promise.resolve(run()); },
    single: () => { wantSingle = 'one'; return Promise.resolve(run()); },
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(run()).then(res, rej),
  };
  return b;
}
const fakeDb = { from: (t: string) => query(t), rpc: async () => ({ data: null, error: null }) };

vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: fakeDb }));
vi.mock('@/one/notify.server', () => ({ applyAlertStatus: vi.fn(async () => false) }));

const SECRET = 'test-app-secret';
const PHONE_ID = '1234567890';
const env = { WHATSAPP_APP_SECRET: SECRET, WHATSAPP_VERIFY_TOKEN: 'verify-me', WHATSAPP_ACCESS_TOKEN: 'tok', WHATSAPP_PHONE_NUMBER_ID: PHONE_ID };
const sign = (body: string, secret = SECRET) => `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;

const inbound = (id: string, text: string, phoneId = PHONE_ID) => JSON.stringify({
  object: 'whatsapp_business_account',
  entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: phoneId }, messages: [{ id, from: '2250700000000', type: 'text', text: { body: text } }] } }] }],
});

async function handlers() {
  const { Route } = await import('@/routes/api/public/whatsapp/webhook');
  return (Route.options as unknown as { server: { handlers: Record<'GET' | 'POST', (a: { request: Request }) => Promise<Response>> } }).server.handlers;
}
const post = async (body: string, signature: string | null) => (await handlers()).POST({ request: new Request('https://www.sankofaone.com/api/public/whatsapp/webhook', { method: 'POST', body, headers: signature ? { 'x-hub-signature-256': signature, 'content-type': 'application/json' } : { 'content-type': 'application/json' } }) });

let graphCalls: { url: string; body: Row }[] = [];
beforeEach(() => {
  tables.clear();
  graphCalls = [];
  for (const [k, v] of Object.entries(env)) process.env[k] = v;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    graphCalls.push({ url: String(url), body: JSON.parse(String(init?.body ?? '{}')) });
    return new Response(JSON.stringify({ messages: [{ id: 'wamid.reply' }], success: true }), { status: 200 });
  }));
});
afterEach(() => { vi.unstubAllGlobals(); for (const k of Object.keys(env)) delete process.env[k]; });

describe('GET subscription check', () => {
  const get = async (q: string) => (await handlers()).GET({ request: new Request(`https://www.sankofaone.com/api/public/whatsapp/webhook?${q}`) });
  it('returns hub.challenge when the verify token matches', async () => {
    const res = await get('hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=1158201444');
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('1158201444');
  });
  it('refuses a wrong verify token', async () => {
    expect((await get('hub.mode=subscribe&hub.verify_token=nope&hub.challenge=1')).status).toBe(403);
  });
  it('answers 503 while the verify token is not configured', async () => {
    delete process.env['WHATSAPP_VERIFY_TOKEN'];
    expect((await get('hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=1')).status).toBe(503);
  });
});

describe('POST notifications', () => {
  it('rejects a missing or wrong HMAC-SHA256 signature without touching data', async () => {
    const body = inbound('wamid.A', 'bonjour');
    expect((await post(body, null)).status).toBe(401);
    expect((await post(body, sign(body, 'other-secret'))).status).toBe(401);
    expect((await post(body + ' ', sign(body))).status).toBe(401);
    expect(rowsOf('whatsapp_events')).toHaveLength(0);
    expect(graphCalls).toHaveLength(0);
  });

  it('answers an inbound message once, with a read receipt, even if Meta delivers it twice', async () => {
    const body = inbound('wamid.B', 'bonjour');
    expect((await post(body, sign(body))).status).toBe(200);
    expect((await post(body, sign(body))).status).toBe(200);
    const replies = graphCalls.filter(c => c.body.type === 'text');
    expect(replies).toHaveLength(1);
    expect(String((replies[0]!.body.text as Row).body)).toContain('1 · Formaliser mon activité');
    expect(graphCalls.filter(c => c.body.status === 'read' && c.body.message_id === 'wamid.B')).toHaveLength(1);
    expect(rowsOf('whatsapp_events').filter(e => e.kind === 'message')).toHaveLength(1);
    expect(rowsOf('whatsapp_events')[0]!.outcome).toBe('replied');
  });

  it('ignores deliveries addressed to another WhatsApp number', async () => {
    const body = inbound('wamid.C', 'bonjour', '999999999');
    expect((await post(body, sign(body))).status).toBe(200);
    expect(graphCalls).toHaveLength(0);
    expect(rowsOf('whatsapp_events')).toHaveLength(0);
  });

  it('stops replying after STOP', async () => {
    const stop = inbound('wamid.D1', 'STOP');
    await post(stop, sign(stop));
    const hello = inbound('wamid.D2', 'bonjour');
    await post(hello, sign(hello));
    expect(graphCalls.filter(c => c.body.type === 'text')).toHaveLength(1);
    expect(rowsOf('whatsapp_events').find(e => e.external_id === 'wamid.D2')!.outcome).toBe('ignored_opted_out');
  });

  it('logs each delivery receipt (sent, delivered, read) once', async () => {
    const receipt = (status: string) => JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: PHONE_ID }, statuses: [{ id: 'wamid.OUT', status, recipient_id: '2250700000000' }] } }] }] });
    for (const s of ['sent', 'delivered', 'delivered', 'read']) { const b = receipt(s); expect((await post(b, sign(b))).status).toBe(200); }
    const logged = rowsOf('whatsapp_events').filter(e => e.kind === 'status').map(e => e.external_id);
    expect(logged).toEqual(['wamid.OUT:sent', 'wamid.OUT:delivered', 'wamid.OUT:read']);
    expect(graphCalls).toHaveLength(0);
  });
});

describe('messages vocaux WhatsApp', () => {
  it('keeps the Meta reference of a voice note, answers once in writing and never downloads the audio', async () => {
    const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: PHONE_ID }, messages: [{ id: 'wamid.V', from: '2250700000000', type: 'audio', audio: { id: 'media.1', mime_type: 'audio/ogg; codecs=opus', voice: true } }] } }] }] });
    expect((await post(body, sign(body))).status).toBe(200);
    expect((await post(body, sign(body))).status).toBe(200);
    const notes = rowsOf('whatsapp_voice_messages');
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ message_id: 'wamid.V', media_id: 'media.1', is_voice: true, status: 'UNSUPPORTED' });
    expect(notes[0]!['wa_hash']).not.toContain('2250700000000');
    const replies = graphCalls.filter(c => c.body.type === 'text');
    expect(replies).toHaveLength(1);
    expect(String((replies[0]!.body.text as Row).body)).toContain('message vocal');
    expect(graphCalls.some(c => c.url.includes('media.1'))).toBe(false);
  });
});
