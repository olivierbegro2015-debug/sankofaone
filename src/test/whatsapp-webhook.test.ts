// Meta WhatsApp Cloud API webhook: subscription challenge, HMAC-SHA256 signature, idempotent processing, delivery receipts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = { [k: string]: any; kind?: any; external_id?: any; outcome?: any; wa_id?: any; type?: any; status?: any; message_id?: any; text?: any; body?: any; processed_at?: any };
const tables = new Map<string, Row[]>();
const failures = new Map<string, string>();
const rowsOf = (t: string) => { if (!tables.has(t)) tables.set(t, []); return tables.get(t)!; };

// Minimal in-memory stand-in for the admin database client (only what the webhook path uses).
function query(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  let payload: Row | Row[] = {};
  let ignoreDuplicates = false;
  let wantSingle: 'one' | 'maybe' | null = null;
  const run = () => {
    const failure = failures.get(table);
    if (failure) return { data: null, error: { code: failure } };
    const rows = rowsOf(table);
    if (op === 'insert') {
      const list = Array.isArray(payload) ? payload : [payload];
      for (const r of list) {
        if (table === 'whatsapp_events' && rows.some(x => x.kind === r.kind && x.external_id === r.external_id)) return { data: null, error: { code: '23505' } };
        rows.push(table === 'carnet_ops' ? { processed_at: null, id: `op-${rows.length + 1}`, recorded_at: new Date().toISOString(), ...r } : table === 'records' ? { revision: 0, ...r } : { processed_at: null, ...r });
      }
      return { data: (table === 'carnet_ops' || table === 'records') && wantSingle ? rows[rows.length - 1] : list, error: null };
    }
    if (op === 'upsert' && table === 'whatsapp_webhook_events') {
      const r = payload as Row;
      if (!rows.some(x => x['delivery_id'] === r['delivery_id'])) rows.push({ processed_at: null, attempts: 0, next_attempt_at: new Date(0).toISOString(), ...r });
      return { data: null, error: null };
    }
    if (op === 'upsert' && table === 'whatsapp_reply_outbox') {
      const r = payload as Row;
      if (!rows.some(x => x.message_id === r.message_id)) rows.push({ status: 'PENDING', attempts: 0, next_attempt_at: new Date(0).toISOString(), created_at: new Date().toISOString(), ...r });
      return { data: null, error: null };
    }
    if (op === 'upsert' && table === 'whatsapp_messages') {
      const r = payload as Row;
      if (!rows.some(x => x['meta_message_id'] === r['meta_message_id'])) rows.push({ ...r });
      return { data: null, error: null };
    }
    if (op === 'upsert' && table === 'translation_cache') {
      const r = payload as Row;
      const at = rows.findIndex(x => x['cache_key'] === r['cache_key']);
      if (at < 0) rows.push({ ...r }); else if (!ignoreDuplicates) rows[at] = { ...r };
      return { data: null, error: null };
    }
    if (op === 'upsert') {
      const r = payload as Row;
      let found = rows.find(x => x.wa_id === r.wa_id);
      if (!found) { found = { step: 'menu', country: null, answers: {}, handoff_at: null, opted_out_at: null, link_attempts: 0, link_locked_until: null, user_id: null, ...r }; rows.push(found); }
      return { data: wantSingle ? found : [found], error: null };
    }
    const matched = rows.filter(r => filters.every(f => f(r)));
    if (op === 'delete') { for (const r of matched) rows.splice(rows.indexOf(r), 1); return { data: matched, error: null }; }
    if (op === 'update') { for (const r of matched) Object.assign(r, payload); return { data: wantSingle ? matched[0] ?? null : matched, error: null }; }
    if (wantSingle) return { data: matched[0] ?? null, error: null };
    return { data: matched, error: null };
  };
  const b: Record<string, unknown> = {
    select: () => b, order: () => b, limit: () => b, range: () => b, gte: () => b,
    insert: (p: Row | Row[]) => { op = 'insert'; payload = p; return b; },
    update: (p: Row) => { op = 'update'; payload = p; return b; },
    upsert: (p: Row, o?: { ignoreDuplicates?: boolean }) => { op = 'upsert'; payload = p; ignoreDuplicates = Boolean(o?.ignoreDuplicates); return b; },
    delete: () => { op = 'delete'; return b; },
    like: (k: string, v: string) => { filters.push(r => String(r[k] ?? '').startsWith(v.replace(/%$/, ''))); return b; },
    eq: (k: string, v: unknown) => { filters.push(r => r[k] === v); return b; },
    neq: (k: string, v: unknown) => { filters.push(r => r[k] !== v); return b; },
    lte: (k: string, v: string) => { filters.push(r => String(r[k] ?? '') <= v); return b; },
    is: (k: string, v: unknown) => { filters.push(r => (r[k] ?? null) === v); return b; },
    in: (k: string, v: unknown[]) => { filters.push(r => v.includes(r[k])); return b; },
    // Only the lease form used by claimEvent: « col.is.null,col.lt.<iso> ».
    or: (expr: string) => { const [, col, iso] = /^(\w+)\.is\.null,\w+\.lt\.(.+)$/.exec(expr) ?? []; filters.push(r => !col || r[col] == null || String(r[col]) < String(iso)); return b; },
    maybeSingle: () => { wantSingle = 'maybe'; return Promise.resolve(run()); },
    single: () => { wantSingle = 'one'; return Promise.resolve(run()); },
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(run()).then(res, rej),
  };
  return b;
}
const staff = { value: null as boolean | null };
const fakeDb = { from: (t: string) => query(t), rpc: async (name?: string) => ({ data: name === 'next_invoice_number' ? rowsOf('records').length + 1 : staff.value, error: null }), auth: { admin: { getUserById: async () => ({ data: { user: { email: 'awa@example.test', user_metadata: { first_name: 'Awa' } } }, error: null }) } } };

vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: fakeDb }));
vi.mock('@/one/notify.server', () => ({ applyAlertStatus: vi.fn(async () => false), notifyUsers: vi.fn(async () => {}) }));
const djeliAnswer = vi.hoisted(() => vi.fn(async () => 'Réponse Djeli contrôlée.'));
vi.mock('@/one/whatsappDjeli.server', () => ({ answerWhatsAppDjeli: djeliAnswer }));
const transcribe = vi.hoisted(() => vi.fn(async (_db: unknown, userId: string | null) => userId ? { text: 'Comment créer une SARL ?' } : { reply: 'Pour que Djeli écoute tes messages vocaux, lie ce numéro à ton compte.' }));
vi.mock('@/one/whatsappVoice.server', () => ({ transcribeWhatsAppVoice: transcribe }));

const SECRET = 'test-app-secret';
const PHONE_ID = '1234567890';
const aiAnswers = () => ({ _tx: JSON.stringify({ version: 1, workflowId: 'test', lang: 'fr', mode: 'djeli', expiresAt: Date.now() + 3600_000, section: null, resume: null }) });
const env = { WHATSAPP_APP_SECRET: SECRET, WHATSAPP_VERIFY_TOKEN: 'verify-me', WHATSAPP_ACCESS_TOKEN: 'tok', WHATSAPP_PHONE_NUMBER_ID: PHONE_ID };
const sign = (body: string, secret = SECRET) => `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;

const inbound = (id: string, text: string, phoneId = PHONE_ID) => JSON.stringify({
  object: 'whatsapp_business_account',
  entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: phoneId }, messages: [{ id, from: '2250700000000', timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: text } }] } }] }],
});

async function handlers() {
  const { Route } = await import('@/routes/api/public/whatsapp/webhook');
  return (Route.options as unknown as { server: { handlers: Record<'GET' | 'POST', (a: { request: Request }) => Promise<Response>> } }).server.handlers;
}
const post = async (body: string, signature: string | null) => (await handlers()).POST({ request: new Request('https://www.sankofaone.com/api/public/whatsapp/webhook', { method: 'POST', body, headers: signature ? { 'x-hub-signature-256': signature, 'content-type': 'application/json' } : { 'content-type': 'application/json' } }) });

const replyBody = (body: Row): string => String(body['text']?.body ?? body['interactive']?.body?.text ?? '');
let graphCalls: { url: string; body: Row }[] = [];
beforeEach(() => {
  tables.clear();
  failures.clear();
  djeliAnswer.mockClear();
  transcribe.mockClear();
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
  it('collecte une facture par webhook signé sans IA ni écriture métier, puis efface la saisie lors d’une reliaison', async () => {
    const businessId = '22222222-2222-4222-8222-222222222222';
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'SN', answers: {}, link_attempts: 0 });
    rowsOf('memberships').push({ user_id: 'user-1', business_id: businessId, role: 'OWNER', businesses: { id: businessId, name: 'Entreprise fictive', country: 'SN', legal_form: 'SARL', activity: 'Commerce', city: 'Dakar' } });
    rowsOf('businesses').push({ id: businessId, name: 'Entreprise fictive', country: 'SN', legal_form: 'SARL', activity: 'Commerce', city: 'Dakar' });
    staff.value = true; // module access is checked elsewhere; here we follow the conversation.
    try {
      for (const [i, command] of ['FACTURE', '2', 'Client fictif', 'Articles', '3', '1500', 'COMPTE'].entries()) {
        const body = inbound(`wamid.native.${i}`, command);
        expect((await post(body, sign(body))).status).toBe(200);
      }
    } finally { staff.value = null; }
    const contact = rowsOf('whatsapp_contacts')[0]; if (!contact) throw new Error('Missing contact fixture');
    const draft = JSON.parse(contact['answers']['_waDraft']);
    expect(draft).toMatchObject({ feature: 'invoices', userId: 'user-1', businessId, phase: 'ready', values: { title: 'Articles', client: 'Client fictif', quantity: 3, unitPrice: 1500 } });
    expect(rowsOf('records')).toHaveLength(0);
    expect(djeliAnswer).not.toHaveBeenCalled(); expect(transcribe).not.toHaveBeenCalled();
    const { sha256Hex } = await import('@/one/whatsapp.server');
    rowsOf('whatsapp_link_codes').push({ id: 'fixture-code', user_id: 'user-2', code_hash: await sha256Hex('wa-link:ABCDEFGH'), expires_at: new Date(Date.now() + 60000).toISOString(), consumed_at: null });
    const relink = inbound('wamid.native.relink', 'LIER ABCDEFGH');
    expect((await post(relink, sign(relink))).status).toBe(200);
    expect(contact['user_id']).toBe('user-2'); expect(contact['answers']['_waDraft']).toBeUndefined();
  });
  it('T08.02 : après un changement de numéro, aucune réponse en attente ne part vers l’ancien numéro', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250100000000', user_id: 'user-2', step: 'menu', country: 'CI', answers: {} });
    rowsOf('whatsapp_reply_outbox').push(
      { message_id: 'old-private', wa_id: '2250100000000', body: 'Caisse : 48 000 FCFA', status: 'FAILED', attempts: 1, next_attempt_at: new Date(0).toISOString(), created_at: new Date().toISOString() },
      { message_id: 'other-client', wa_id: '2250500000000', body: 'Bonjour', status: 'PENDING', attempts: 0, next_attempt_at: new Date(0).toISOString(), created_at: new Date().toISOString() });
    const { sha256Hex } = await import('@/one/whatsapp.server');
    rowsOf('whatsapp_link_codes').push({ id: 'new-phone', user_id: 'user-2', code_hash: await sha256Hex('wa-link:ABCDEFGH'), expires_at: new Date(Date.now() + 60000).toISOString(), consumed_at: null });
    const link = inbound('wamid.newphone', 'LIER ABCDEFGH');
    expect((await post(link, sign(link))).status).toBe(200);
    const queued = (id: string) => rowsOf('whatsapp_reply_outbox').find(r => r['message_id'] === id)!;
    expect(queued('old-private')).toMatchObject({ status: 'EXPIRED', body: '', last_error: 'NUMBER_UNLINKED' });
    expect(queued('other-client')['last_error'] ?? null).toBeNull(); // another client's reply is not cancelled
    const { processDueReplies } = await import('@/one/whatsappReplies.server');
    const sent: string[] = [];
    await processDueReplies(fakeDb as never, async to => { sent.push(to); return { sent: true }; });
    expect(sent).not.toContain('2250100000000');
  });
  it('handles all ten modules with AI and transcription disabled, preserving country and language', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'SN', answers: {} });
    for (const [index, command] of ['LANGUE EN', 'MENU', '1', 'MENU', '2', 'MENU', '3', 'MENU', '4', 'MENU', '5', 'MENU', '6', 'MENU', '7', 'MENU', '8', 'MENU', '9', 'MENU', '10', 'DOSSIERS', 'FACTURE', 'PAIEMENT', 'Comment créer ?'].entries()) {
      const body = inbound(`wamid.tx.${index}`, command);
      expect((await post(body, sign(body))).status).toBe(200);
    }
    const contact = rowsOf('whatsapp_contacts')[0];
    expect(contact?.['country']).toBe('SN');
    expect(JSON.parse(contact?.['answers']?.['_tx'] ?? 'null')).toMatchObject({ mode: 'transaction', lang: 'en' });
    expect(djeliAnswer).not.toHaveBeenCalled();
    expect(transcribe).not.toHaveBeenCalled();
    expect(rowsOf('whatsapp_reply_outbox')).toHaveLength(25);
  });
  it('cahier WhatsApp : un ancien bouton ne change rien, un bouton courant agit, les offres répondent dans la conversation', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: null, step: 'menu', country: 'CI', answers: {} });
    const tap = (id: string, button: string) => JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: PHONE_ID }, messages: [{ id, from: '2250700000000', timestamp: String(Math.floor(Date.now() / 1000)), type: 'interactive', interactive: { list_reply: { id: button, title: 'x' } } }] } }] }] });
    const send = async (body: string) => { expect((await post(body, sign(body))).status).toBe(200); };
    await send(inbound('wamid.p.1', 'MENU'));
    const menu = graphCalls.filter(c => c.body['type'] === 'interactive').at(-1)!;
    const rows = (menu.body['interactive'] as { action: { sections: { rows: { id: string }[] }[] } }).action.sections[0]!.rows;
    await send(tap('wamid.p.2', 'k00000000:4'));
    const contact = rowsOf('whatsapp_contacts')[0]!;
    expect(JSON.parse(contact['answers']['_tx']).section).toBeNull();
    expect(replyBody(graphCalls.filter(c => ['text', 'interactive'].includes(c.body['type'] as string)).at(-1)!.body)).toContain('ancien message');
    await send(tap('wamid.p.3', rows[3]!.id));
    expect(JSON.parse(contact['answers']['_tx']).section).toBe('business');
    await send(inbound('wamid.p.4', 'OFFRES'));
    await send(inbound('wamid.p.5', '2'));
    expect(replyBody(graphCalls.filter(c => ['text', 'interactive'].includes(c.body['type'] as string)).at(-1)!.body)).toContain('360 jours');
    expect(djeliAnswer).not.toHaveBeenCalled();
  });
  it('uses an interactive technical ID and never guesses from a translated title', async () => {
    const { messageText } = await import('@/one/whatsapp.server');
    expect(messageText({ type: 'interactive', interactive: { list_reply: { id: 'wa:module:tax', title: 'Anything' } } })).toBe('wa:module:tax');
    expect(messageText({ type: 'interactive', interactive: { list_reply: { title: 'PAIEMENT' } } })).toBeNull();
  });
  it('never reads private dossiers from a linked number when DOSSIERS is requested', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'SN', answers: {} });
    rowsOf('memberships').push({ user_id: 'user-1', business_id: '22222222-2222-4222-8222-222222222222' });
    rowsOf('businesses').push({ id: '22222222-2222-4222-8222-222222222222', name: 'Entreprise fictive', country: 'SN', legal_form: 'SARL', activity: 'Commerce', city: 'Dakar' });
    failures.set('records', 'MUST_NOT_READ');
    failures.set('documents', 'MUST_NOT_READ');
    const body = inbound('wamid.tx.private', 'DOSSIERS');
    expect((await post(body, sign(body))).status).toBe(200);
    expect(djeliAnswer).not.toHaveBeenCalled();
    expect(rowsOf('whatsapp_reply_outbox')).toHaveLength(1);
    const draft = JSON.parse(rowsOf('whatsapp_contacts')[0]?.['answers']?.['_waDraft'] ?? 'null');
    expect(draft).toMatchObject({ feature: 'dossiers', userId: 'user-1', phase: 'business' });
  });
  it('turns off AI with STOP IA without opting out, then processes PAIEMENT without AI', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'SN', answers: aiAnswers() });
    for (const [i, command] of ['STOP IA', 'PAIEMENT'].entries()) {
      const body = inbound(`wamid.tx.off.${i}`, command);
      expect((await post(body, sign(body))).status).toBe(200);
    }
    expect(rowsOf('whatsapp_contacts')[0]?.['opted_out_at']).toBeUndefined();
    expect(djeliAnswer).not.toHaveBeenCalled();
    expect(rowsOf('whatsapp_reply_outbox')).toHaveLength(2);
  });
  it('routes a linked user’s written question to Djeli once across duplicate deliveries', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'CI', answers: aiAnswers() });
    const body = inbound('wamid.ai', 'Bonjour, comment créer mon entreprise ?');
    expect((await post(body, sign(body))).status).toBe(200);
    expect((await post(body, sign(body))).status).toBe(200);
    expect(djeliAnswer).toHaveBeenCalledTimes(1);
    expect(djeliAnswer).toHaveBeenCalledWith(fakeDb, 'user-1', 'CI', 'Bonjour, comment créer mon entreprise ?', 'wamid.ai', [], 'fr', null);
    expect(graphCalls.filter(c => ['text','interactive'].includes(c.body.type))).toHaveLength(1);
  });

  it('does not call Djeli or send a response for a message from 24 hours ago', async () => {
    const p = JSON.parse(inbound('wamid.old.ai', 'Comment créer mon entreprise ?'));
    p.entry[0].changes[0].value.messages[0].timestamp = String(Math.floor(Date.now() / 1000) - 24 * 3600);
    const body = JSON.stringify(p);
    expect((await post(body, sign(body))).status).toBe(200);
    expect(djeliAnswer).not.toHaveBeenCalled();
    expect(graphCalls).toHaveLength(0);
  });

  it('rechecks the original service window immediately before sending a queued AI answer', async () => {
    const { sendQueuedReply } = await import('@/one/whatsappReplies.server');
    rowsOf('whatsapp_reply_outbox').push({ message_id: 'wamid.expired.ai', wa_id: '2250700000000', body: 'Réponse tardive', status: 'PENDING', attempts: 0, next_attempt_at: new Date(0).toISOString(), created_at: new Date(Date.now() - 24 * 3600_000).toISOString() });
    const send = vi.fn(async () => ({ sent: true as const, id: 'never' }));
    expect(await sendQueuedReply(fakeDb as never, 'wamid.expired.ai', send)).toBe('EXPIRED');
    expect(send).not.toHaveBeenCalled();
  });

  it('does not call Djeli after STOP or during a human handoff', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'CI', answers: {}, opted_out_at: new Date().toISOString() });
    const body = inbound('wamid.stopped.ai', 'Comment créer mon entreprise ?');
    expect((await post(body, sign(body))).status).toBe(200);
    expect(djeliAnswer).not.toHaveBeenCalled();
    expect(graphCalls).toHaveLength(0);
    Object.assign(rowsOf('whatsapp_contacts')[0] ?? {}, { opted_out_at: null, handoff_at: new Date().toISOString() });
    const handoff = inbound('wamid.handoff.ai', 'Comment créer mon entreprise ?');
    expect((await post(handoff, sign(handoff))).status).toBe(200);
    expect(djeliAnswer).not.toHaveBeenCalled();
    expect(graphCalls).toHaveLength(0);
    // An advisor who took over from the back-office keeps the conversation even when the client writes MENU.
    Object.assign(rowsOf('whatsapp_contacts')[0] ?? {}, { handoff_by: 'advisor-1' });
    const menu = inbound('wamid.handoff.menu', 'MENU');
    expect((await post(menu, sign(menu))).status).toBe(200);
    expect(djeliAnswer).not.toHaveBeenCalled();
    expect(graphCalls).toHaveLength(0);
  });

  it('does not repeat an ambiguous generation after its processing lease expires', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'CI', answers: aiAnswers() });
    rowsOf('whatsapp_events').push({ kind: 'message', external_id: 'wamid.ambiguous.ai', outcome: 'djeli_started', processed_at: null, claimed_until: new Date(0).toISOString() });
    const body = inbound('wamid.ambiguous.ai', 'Comment créer mon entreprise ?');
    expect((await post(body, sign(body))).status).toBe(200);
    expect(djeliAnswer).not.toHaveBeenCalled();
    expect(graphCalls.filter(c => ['text','interactive'].includes(c.body.type))).toHaveLength(1);
  });

  it('reuses the persisted answer after a completion failure without calling Djeli again', async () => {
    rowsOf('whatsapp_events').push({ kind: 'message', external_id: 'wamid.saved.ai', outcome: 'djeli_started', processed_at: null, claimed_until: new Date(0).toISOString() });
    rowsOf('whatsapp_reply_outbox').push({ message_id: 'wamid.saved.ai', wa_id: '2250700000000', body: 'Réponse conservée', status: 'PENDING', attempts: 0, next_attempt_at: new Date(0).toISOString(), created_at: new Date().toISOString() });
    const body = inbound('wamid.saved.ai', 'Comment créer mon entreprise ?');
    expect((await post(body, sign(body))).status).toBe(200);
    expect(djeliAnswer).not.toHaveBeenCalled();
    expect(graphCalls.filter(c => ['text','interactive'].includes(c.body.type))).toHaveLength(1);
  });

  it('durably acknowledges before a deferred Djeli reply finishes', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'CI', answers: aiAnswers() });
    let release: (text: string) => void = () => {};
    const pending = new Promise<string>(resolve => { release = resolve; });
    djeliAnswer.mockImplementationOnce(() => pending);
    const body = inbound('wamid.background', 'Comment créer mon entreprise ?');
    const work: Promise<unknown>[] = [];
    const request = new Request('https://www.sankofaone.com/api/public/whatsapp/webhook', { method: 'POST', body, headers: { 'x-hub-signature-256': sign(body) } });
    Object.defineProperty(request, 'waitUntil', { value: (p: Promise<unknown>) => work.push(p) });
    expect((await (await handlers()).POST({ request })).status).toBe(200);
    expect(rowsOf('whatsapp_webhook_events')).toHaveLength(1);
    expect(work).toHaveLength(1);
    expect(graphCalls).toHaveLength(0);
    release('Réponse Djeli après réception.');
    await Promise.all(work);
    expect(rowsOf('whatsapp_webhook_events')[0]?.processed_at).not.toBeNull();
  });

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
    const replies = graphCalls.filter(c => ['text','interactive'].includes(c.body.type));
    expect(replies).toHaveLength(1);
    expect(JSON.parse(rowsOf('whatsapp_contacts')[0]?.['answers']?.['_tx'] ?? 'null')).toMatchObject({ mode: 'transaction' });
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
    expect(graphCalls.filter(c => ['text','interactive'].includes(c.body.type))).toHaveLength(1);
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
  it('keeps the delivery unfinished when storing a voice note fails', async () => {
    failures.set('whatsapp_voice_messages', 'DB_FAILURE');
    const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: PHONE_ID }, messages: [{ id: 'wamid.voice.failure', from: '2250700000000', timestamp: String(Math.floor(Date.now() / 1000)), type: 'audio', audio: { id: 'media.failure', voice: true } }] } }] }] });
    expect((await post(body, sign(body))).status).toBe(500);
    expect(rowsOf('whatsapp_webhook_events')[0]).toMatchObject({ processed_at: null });
    expect(graphCalls).toHaveLength(0);
  });
  it('keeps the Meta reference of a voice note, answers once in writing and never downloads the audio', async () => {
    const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: PHONE_ID }, messages: [{ id: 'wamid.V', from: '2250700000000', timestamp: String(Math.floor(Date.now() / 1000)), type: 'audio', audio: { id: 'media.1', mime_type: 'audio/ogg; codecs=opus', voice: true } }] } }] }] });
    expect((await post(body, sign(body))).status).toBe(200);
    expect((await post(body, sign(body))).status).toBe(200);
    const notes = rowsOf('whatsapp_voice_messages');
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ message_id: 'wamid.V', media_id: 'media.1', is_voice: true, status: 'RECEIVED' });
    expect(notes[0]!['wa_hash']).not.toContain('2250700000000');
    const replies = graphCalls.filter(c => ['text','interactive'].includes(c.body.type));
    expect(replies).toHaveLength(1);
    expect(transcribe).not.toHaveBeenCalled();
    expect(djeliAnswer).not.toHaveBeenCalled();
    expect(graphCalls.some(c => c.url.includes('media.1'))).toBe(false);
  });
});

describe('vocaux transcrits vers Djeli', () => {
  const voice = (id: string) => JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: PHONE_ID }, messages: [{ id, from: '2250700000000', timestamp: String(Math.floor(Date.now() / 1000)), type: 'audio', audio: { id: 'media.2', mime_type: 'audio/ogg', voice: true } }] } }] }] });
  it('sends a linked user’s transcribed voice note to Djeli once and shows what was understood', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'CI', answers: aiAnswers() });
    const body = voice('wamid.VD');
    expect((await post(body, sign(body))).status).toBe(200);
    expect((await post(body, sign(body))).status).toBe(200);
    expect(transcribe).toHaveBeenCalledTimes(1);
    expect((transcribe.mock.calls[0] as unknown[])[3]).toBe('media.2');
    expect((transcribe.mock.calls[0] as unknown[])[4]).toBe('fr');
    expect(djeliAnswer).toHaveBeenCalledTimes(1);
    expect((djeliAnswer.mock.calls[0] as unknown[])[3]).toBe('Comment créer une SARL ?');
    const replies = graphCalls.filter(c => ['text','interactive'].includes(c.body.type));
    expect(replies).toHaveLength(1);
    expect(replyBody(replies[0]!.body)).toContain('« Comment créer une SARL ? »');
  });
  it('never transcribes a voice note from an opted-out number', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'CI', answers: {}, opted_out_at: new Date().toISOString() });
    const body = voice('wamid.VO');
    expect((await post(body, sign(body))).status).toBe(200);
    expect(transcribe).not.toHaveBeenCalled();
    expect(graphCalls).toHaveLength(0);
  });
});

describe('Lovable WhatsApp Business connection (no Meta keys)', () => {
  const KEY = 'conn-key';
  const gwSign = (ts: string, body: string, key = KEY) => `sha256=${createHmac('sha256', key).update(`${ts}.${body}`).digest('hex')}`;
  const gwPost = async (body: string, opts: { delivery?: string; event?: string; key?: string; ts?: string } = {}) => {
    const ts = opts.ts ?? String(Math.floor(Date.now() / 1000));
    return (await handlers()).POST({ request: new Request('https://www.sankofaone.com/api/public/whatsapp/webhook', { method: 'POST', body, headers: { 'content-type': 'application/json', 'x-lovable-delivery': opts.delivery ?? 'dlv-1', 'x-lovable-event': opts.event ?? 'whatsapp.message', 'x-lovable-timestamp': ts, 'x-lovable-signature': gwSign(ts, body, opts.key) } }) });
  };
  beforeEach(() => {
    for (const k of Object.keys(env)) delete process.env[k];
    process.env['LOVABLE_API_KEY'] = 'lovable-key';
    process.env['WHATSAPP_API_KEY'] = KEY;
  });
  afterEach(() => { delete process.env['LOVABLE_API_KEY']; delete process.env['WHATSAPP_API_KEY']; });

  it('rejects a delivery not signed with the connection key', async () => {
    expect((await gwPost(inbound('wamid.G0', 'bonjour'), { key: 'wrong' })).status).toBe(401);
    expect(rowsOf('whatsapp_webhook_events')).toHaveLength(0);
  });
  it('rejects a delivery without a delivery id', async () => {
    expect((await gwPost(inbound('wamid.G0', 'bonjour'), { delivery: '' })).status).toBe(400);
  });
  it('reçoit la recherche signée puis ouvre le stock sans IA, écritures métier ni rejeu de réponse', async () => {
    rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-search', step: 'menu', country: 'CI', answers: {} });
    const commands = ['FONCTIONS', 'RECHERCHE stock', 'OUVRIR stock'];
    for (const [index, command] of commands.entries()) {
      const body = inbound(`wamid.search.${index}`, command);
      const delivery = `dlv-search-${index}`;
      expect((await gwPost(body, { delivery })).status).toBe(200);
      expect((await gwPost(body, { delivery })).status).toBe(200);
    }
    const replies = graphCalls.filter(c => ['text','interactive'].includes(c.body.type));
    expect(replies).toHaveLength(3);
    const last = replies[2];
    if (!last) throw new Error('Réponse stock absente');
    expect(replyBody(last.body)).toContain('/outils-gestion?country=CI&wa_lang=fr#stock');
    expect(last.url).toBe('https://connector-gateway.lovable.dev/whatsapp/messages');
    expect(rowsOf('whatsapp_webhook_events')).toHaveLength(3);
    expect(rowsOf('whatsapp_webhook_events').every(row => row['processed_at'] !== null)).toBe(true);
    expect(rowsOf('records')).toHaveLength(0);
    expect(rowsOf('payments')).toHaveLength(0);
    expect(djeliAnswer).not.toHaveBeenCalled();
  });
  it('stores the delivery, replies once through the gateway, and a retried delivery is not re-processed', async () => {
    const body = inbound('wamid.G1', 'bonjour');
    expect((await gwPost(body, { delivery: 'dlv-G1' })).status).toBe(200);
    expect((await gwPost(body, { delivery: 'dlv-G1' })).status).toBe(200);
    const inbox = rowsOf('whatsapp_webhook_events');
    expect(inbox).toHaveLength(1);
    expect(inbox[0]).toMatchObject({ delivery_id: 'dlv-G1', event: 'whatsapp.message', source: 'gateway' });
    expect(inbox[0]!.processed_at).not.toBeNull();
    const replies = graphCalls.filter(c => ['text','interactive'].includes(c.body.type));
    expect(replies).toHaveLength(1);
    expect(replies[0]!.url).toBe('https://connector-gateway.lovable.dev/whatsapp/messages');
    expect(graphCalls.some(c => c.url.includes('graph.facebook.com'))).toBe(false);
  });
  it('acknowledges and keeps unknown event types', async () => {
    const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'account_update', value: { event: 'VERIFIED_ACCOUNT' } }] }] });
    expect((await gwPost(body, { delivery: 'dlv-U', event: 'whatsapp.account_update' })).status).toBe(200);
    expect(rowsOf('whatsapp_webhook_events')[0]).toMatchObject({ event: 'whatsapp.account_update' });
  });
});


describe('V6.2 : un seul traitement et file des réponses', () => {
  it('une réponse dont l’envoi échoue est gardée puis renvoyée, sans rejouer le message', async () => {
    let fail = true;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      graphCalls.push({ url: String(url), body });
      if (['text','interactive'].includes(body.type) && fail) return new Response('{"error":{"code":131000}}', { status: 503 });
      return new Response(JSON.stringify({ messages: [{ id: 'wamid.reply' }], success: true }), { status: 200 });
    }));
    const body = inbound('wamid.R', 'bonjour');
    expect((await post(body, sign(body))).status).toBe(200);
    const [row] = rowsOf('whatsapp_reply_outbox');
    expect(row!.status).toBe('FAILED');
    expect(row!.body).not.toBe('');
    fail = false; row!['next_attempt_at'] = new Date(0).toISOString();
    const { processPendingDeliveries } = await import('@/one/whatsappInbox.server');
    await processPendingDeliveries(fakeDb as never);
    expect(row!.status).toBe('SENT');
    expect(row!.body).toBe('');
    expect(row!['provider_message_id']).toBe('wamid.reply');
    expect(graphCalls.filter(c => ['text','interactive'].includes(c.body.type))).toHaveLength(2);
    expect(rowsOf('whatsapp_reply_outbox')).toHaveLength(1);
  });

  it('un message déjà en cours de traitement ailleurs n’est pas traité une deuxième fois', async () => {
    rowsOf('whatsapp_events').push({ kind: 'message', external_id: 'wamid.L', processed_at: null, claimed_until: new Date(Date.now() + 60_000).toISOString() });
    const body = inbound('wamid.L', 'bonjour');
    expect((await post(body, sign(body))).status).toBe(500);
    expect(graphCalls.filter(c => ['text','interactive'].includes(c.body.type))).toHaveLength(0);
    expect(rowsOf('whatsapp_reply_outbox')).toHaveLength(0);
  });

  it('une coupure réseau pendant l’envoi n’entraîne jamais de renvoi automatique', async () => {
    const { replyOutcome } = await import('@/one/whatsappReplies');
    expect(replyOutcome({ sent: false, code: 'NETWORK' }, 1)).toBe('UNKNOWN');
    expect(replyOutcome({ sent: false, code: 'RATE_LIMIT' }, 1)).toBe('FAILED');
    expect(replyOutcome({ sent: false, code: 'RATE_LIMIT' }, 5)).toBe('EXPIRED');
  });

  it('devis puis facture dans la conversation : code exigé, une seule création, une seule transformation, liste privée au journal', async () => {
    staff.value = true;
    try {
      const businessId = '44444444-4444-4444-8444-444444444444';
      rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'CI', answers: {}, link_attempts: 0 });
      rowsOf('memberships').push({ user_id: 'user-1', business_id: businessId, role: 'OWNER', businesses: { id: businessId, name: 'Awa Couture', country: 'CI', legal_form: 'EI', activity: 'Couture', city: 'Abidjan', status: 'ACTIVE' } });
      rowsOf('businesses').push({ id: businessId, name: 'Awa Couture', country: 'CI' });
      const { setWaPin } = await import('@/one/whatsappPin.server');
      expect(await setWaPin(fakeDb as never, 'user-1', '482913')).toBeNull();
      let n = 0;
      const say = async (text: string) => { const body = inbound(`wamid.sales.${n++}`, text); expect((await post(body, sign(body))).status).toBe(200); return replyBody(graphCalls.filter(c => ['text','interactive'].includes(c.body.type)).at(-1)?.body ?? {}); };
      expect(await say('DEVIS')).toContain('Awa Couture');
      await say('1'); await say('Client fictif'); await say('Robes'); await say('3'); await say('15000');
      expect(await say('3')).toContain('45 000 FCFA');
      expect(await say('111222')).toContain('Code incorrect');
      expect(rowsOf('records')).toHaveLength(0);
      expect(await say('482913')).toContain('DEV-');
      await say('482913');
      expect(rowsOf('records')).toHaveLength(1);
      expect(rowsOf('records')[0]).toMatchObject({ kind: 'invoices', status: 'DRAFT', data: { docType: 'QUOTE', amount: 45000, client: 'Client fictif' } });
      // The list shows nothing before the code.
      expect(await say('3')).not.toContain('Client fictif');
      expect(await say('482913')).toContain('Client fictif');
      expect(await say('1')).toContain('en faire une facture');
      expect(await say('1')).toContain('code secret');
      expect(rowsOf('records')).toHaveLength(1);
      expect(await say('482913')).toContain('FAC-');
      expect(rowsOf('records')).toHaveLength(2);
      await say('482913');
      expect(rowsOf('records')).toHaveLength(2);
      // Then the invoice is validated, again only with the code.
      await say('4'); await say('482913'); await say('1'); await say('1');
      expect(await say('482913')).toContain('contrôle automatique');
      expect(rowsOf('records').find(r => !r['data']['docType'])).toMatchObject({ status: 'APPROVED' });
      const stored = JSON.stringify([rowsOf('whatsapp_webhook_events'), rowsOf('whatsapp_contacts'), rowsOf('whatsapp_messages'), rowsOf('whatsapp_reply_outbox')]);
      expect(stored).not.toContain('482913');
      expect(rowsOf('whatsapp_messages').some(m => m['direction'] === 'out' && String(m['body']).includes('chiffres privés'))).toBe(true);
      // Neither what the person typed (name, goods, price) nor the summaries and lists reach the back-office history.
      expect(JSON.stringify(rowsOf('whatsapp_messages').map(m => m['body']))).not.toMatch(/Client fictif|Robes|15000|45 000/);
    } finally { staff.value = null; }
  });

  it('langue traditionnelle : le français reste, la traduction préparée par la tâche programmée s’ajoute dessous', async () => {
    staff.value = true;
    try {
      rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: null, step: 'menu', country: null, answers: {}, link_attempts: 0 });
      let n = 0;
      const say = async (text: string) => { const body = inbound(`wamid.trad.${n++}`, text); expect((await post(body, sign(body))).status).toBe(200); return replyBody(graphCalls.filter(c => ['text','interactive'].includes(c.body.type)).at(-1)?.body ?? {}); };
      // No country chosen: the phone number (+225) gives Côte d’Ivoire and its languages.
      expect(await say('LANGUE')).toContain('langue 4 · Baoulé');
      const waiting = await say('LANGUE BAOULE');
      expect(waiting).toContain('se préparent');
      expect(waiting).not.toContain('↳');
      expect(rowsOf('translation_cache').map(r => r['cache_key'])).toEqual(['wareq:bci:fr']);
      const { produceWaTranslations } = await import('@/one/whatsappTrad.server');
      // Spread over several runs: nothing partial is shown before the end.
      const make = async (source: string[]) => Object.fromEntries(source.map((s, i) => [s, `bci ${i}`]));
      expect(await produceWaTranslations(fakeDb as never, make)).toEqual({ waTranslated: null });
      expect(await say('MENU')).not.toContain('↳');
      let done = await produceWaTranslations(fakeDb as never, make);
      for (let pass = 0; pass < 4 && !done.waTranslated; pass++) done = await produceWaTranslations(fakeDb as never, make);
      expect(done).toEqual({ waTranslated: 'bci' });
      expect(rowsOf('translation_cache').map(r => String(r['cache_key']).slice(0, 10))).toEqual(['wa:bci:fr:']);
      const menu = await say('MENU');
      expect(menu).toContain('Que veux-tu faire');
      expect(menu).toMatch(/↳ bci \d+/);
      expect(menu).toContain('le texte en français fait foi');
      expect(await say('LANGUE FR')).not.toContain('↳');
      expect(djeliAnswer).not.toHaveBeenCalled();
    } finally { staff.value = null; }
  });

  it('tient le carnet dans la conversation : rien n’est écrit sans le bon code, puis une seule opération, code non conservé', async () => {
    staff.value = true; // accès module vérifié ailleurs (assertCarnetAccess) ; ici on suit la conversation.
    try {
      const businessId = '33333333-3333-4333-8333-333333333333';
      rowsOf('whatsapp_contacts').push({ wa_id: '2250700000000', user_id: 'user-1', step: 'menu', country: 'CI', answers: {}, link_attempts: 0 });
      rowsOf('memberships').push({ user_id: 'user-1', business_id: businessId, role: 'OWNER', businesses: { id: businessId, name: 'Awa Couture', country: 'CI', legal_form: 'EI', activity: 'Couture', city: 'Abidjan', status: 'ACTIVE' } });
      rowsOf('businesses').push({ id: businessId, name: 'Awa Couture', country: 'CI' });
      const { setWaPin } = await import('@/one/whatsappPin.server');
      expect(await setWaPin(fakeDb as never, 'user-1', '482913')).toBeNull();
      let n = 0;
      const say = async (text: string) => { const body = inbound(`wamid.carnet.${n++}`, text); expect((await post(body, sign(body))).status).toBe(200); return replyBody(graphCalls.filter(c => ['text','interactive'].includes(c.body.type)).at(-1)?.body ?? {}); };
      expect(await say('CARNET')).toContain('Awa Couture');
      await say('1'); await say('5000');
      expect(await say('1')).toContain('code secret');
      expect(JSON.stringify(rowsOf('whatsapp_messages').map(m => m['body']))).not.toMatch(/5000|5 000/);
      expect(await say('111222')).toContain('Code incorrect');
      expect(rowsOf('carnet_ops')).toHaveLength(0);
      expect(await say('482913')).toContain('Enregistré');
      expect(rowsOf('carnet_ops')).toHaveLength(1);
      expect(rowsOf('carnet_ops')[0]).toMatchObject({ kind: 'SALE', amount: 5000, author_id: 'user-1', received: { CASH: 5000 } });
      await say('482913');
      expect(rowsOf('carnet_ops')).toHaveLength(1);
      const stored = JSON.stringify([rowsOf('whatsapp_webhook_events'), rowsOf('whatsapp_contacts'), rowsOf('whatsapp_messages'), rowsOf('whatsapp_reply_outbox')]);
      expect(stored).not.toContain('482913');
      expect(rowsOf('whatsapp_messages').some(m => m['direction'] === 'out' && String(m['body']).includes('chiffres privés'))).toBe(true);
    } finally { staff.value = null; }
  });
});


describe('WhatsApp : choix cliquable reçu', () => {
  it('le bouton envoie la même réponse numérique sans écrire une vente ni sauter le code', async () => {
    const body = JSON.parse(inbound('wamid.choice', ''));
    body.entry[0].changes[0].value.messages[0] = { id:'wamid.choice',from:'2250700000000',timestamp:String(Math.floor(Date.now()/1000)),type:'interactive',interactive:{button_reply:{id:'1',title:'Choisir'}} };
    const raw=JSON.stringify(body); expect((await post(raw,sign(raw))).status).toBe(200);
    expect(rowsOf('carnet_ops')).toHaveLength(0);
    expect(rowsOf('whatsapp_messages').find(r=>r['direction']==='in')?.['body']).toBe('1');
    const reply=graphCalls.find(c=>['text','interactive'].includes(c.body.type));expect(reply).toBeDefined();
  });
});
