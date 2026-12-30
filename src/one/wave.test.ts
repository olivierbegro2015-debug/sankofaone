import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { parseWaveSignature, waveStatus } from './wave';
import { verifyWaveSignature } from './wave.server';
import { pickProvider } from './cinetpay';

const base = { cinetpayReady: false, cinetpaySwitch: false, isAdmin: false, joonapayReady: true };
describe('Wave Business', () => {
  it('reste éteint tant que l’interrupteur est fermé (sauf essai admin)', () => {
    expect(pickProvider({ ...base, waveReady: true, waveSwitch: false })).toBe('joonapay');
    expect(pickProvider({ ...base, waveReady: true, waveSwitch: false, isAdmin: true })).toBe('wave');
    expect(pickProvider({ ...base, waveReady: true, waveSwitch: true, amount: 20000 })).toBe('wave');
    expect(pickProvider({ ...base, waveReady: false, waveSwitch: true })).toBe('joonapay');
  });
  it('payé seulement si succeeded, XOF et montant exact', () => {
    expect(waveStatus({ payment_status: 'succeeded', checkout_status: 'complete', currency: 'XOF', amount: '20000' }, 20000)).toBe('PAID');
    expect(waveStatus({ payment_status: 'succeeded', currency: 'XOF', amount: '20000' }, 20000)).toBe('PENDING');
    expect(waveStatus({ payment_status: 'succeeded', checkout_status: 'open', currency: 'XOF', amount: '20000' }, 20000)).toBe('PENDING');
    expect(waveStatus({ payment_status: 'succeeded', currency: 'XOF', amount: '100' }, 20000)).toBe('PENDING');
    expect(waveStatus({ payment_status: 'succeeded', currency: 'EUR', amount: '20000' }, 20000)).toBe('PENDING');
    expect(waveStatus({ payment_status: 'cancelled' }, 20000)).toBe('FAILED');
  });
  it('vérifie la signature Wave et refuse les vieilles ou fausses', async () => {
    const now = 1_765_000_000_000, t = String(now / 1000), raw = '{"type":"checkout.session.completed"}';
    const v1 = createHmac('sha256', 'sec').update(t + raw).digest('hex');
    expect(await verifyWaveSignature(raw, `t=${t},v1=${v1}`, 'sec', now)).toBe(true);
    expect(await verifyWaveSignature(raw + ' ', `t=${t},v1=${v1}`, 'sec', now)).toBe(false);
    expect(await verifyWaveSignature(raw, `t=${t},v1=${v1}`, 'sec', now + 600_000)).toBe(false);
    expect(parseWaveSignature('nope')).toBeNull();
  });
});

describe('Wave : confirmation et rapprochement', () => {
  it('accepte le secret partagé en en-tête Authorization, refuse un faux', async () => {
    const { verifyWaveWebhook } = await import('./wave.server');
    const h = (o: Record<string, string>) => ({ get: (n: string) => o[n.toLowerCase()] ?? null });
    expect(await verifyWaveWebhook('{}', h({ authorization: 'Bearer wave_sn_WHS_secret123' }), 'wave_sn_WHS_secret123')).toBe(true);
    expect(await verifyWaveWebhook('{}', h({ authorization: 'Bearer wave_sn_WHS_other123' }), 'wave_sn_WHS_secret123')).toBe(false);
    expect(await verifyWaveWebhook('{}', h({}), 'wave_sn_WHS_secret123')).toBe(false);
  });
  it('un paiement Wave en attente est revérifié et payé seulement si Wave confirme le montant réservé', async () => {
    const { reconcileWavePending } = await import('./wave.server');
    process.env['WAVE_API_KEY'] = 'wave_ci_prod_x'; process.env['WAVE_WEBHOOK_SECRET'] = 'wave_sn_WHS_x';
    const rpc: unknown[] = [];
    const rows = [{ transaction_id: 'SNK' + 'A'.repeat(28), provider_payload: { wave_session_id: 'cos-1' } }, { transaction_id: 'SNK1', provider_payload: null }];
    const chain = (result: unknown) => { const c: any = new Proxy({}, { get: (_t, k) => k === 'then' ? (r: (v: unknown) => void) => r(result) : k === 'maybeSingle' ? async () => ({ data: { amount: 5000 }, error: null }) : () => c }); return c; };
    const db = { from: () => chain({ data: rows, error: null }), rpc: async (_f: string, a: unknown) => { rpc.push(a); return { error: null }; } };
    const fetcher = (async () => new Response(JSON.stringify({ id: 'cos-1', amount: '5000', currency: 'XOF', client_reference: rows[0]!.transaction_id, payment_status: 'succeeded', checkout_status: 'complete' }))) as unknown as typeof fetch;
    const out = await reconcileWavePending(db as never, fetcher);
    expect(out).toMatchObject({ checked: 1, paid: 1, withoutReference: 1 });
    expect(rpc[0]).toMatchObject({ p_status: 'PAID', p_amount: 5000, p_currency: 'XOF' });
  });
});

describe('Wave : connexion Wave Business', () => {
  it('passe par la connexion quand elle est reliée, sinon par la clé du projet, jamais sans secret de confirmation', async () => {
    const { waveConfig, WAVE_GATEWAY } = await import('./wave.server');
    const linked = waveConfig({ LOVABLE_API_KEY: 'lov', UDC_WAVE_BUSINESS_PAYMENTS_API_KEY: 'conn', WAVE_API_KEY: 'old', WAVE_WEBHOOK_SECRET: 'w' })!;
    expect(linked.via).toBe('connection');
    expect(linked.base).toBe(WAVE_GATEWAY);
    expect(linked.headers).toMatchObject({ Authorization: 'Bearer lov', 'X-Connection-Api-Key': 'conn' });
    expect(JSON.stringify(linked)).not.toContain('old');
    expect(waveConfig({ WAVE_API_KEY: 'old', WAVE_WEBHOOK_SECRET: 'w' })!.via).toBe('key');
    expect(waveConfig({ LOVABLE_API_KEY: 'lov', UDC_WAVE_BUSINESS_PAYMENTS_API_KEY: 'conn' })).toBeNull();
  });
  it('ouvre la session de paiement à l’adresse de la connexion', async () => {
    const { waveConfig, waveInit, WAVE_GATEWAY } = await import('./wave.server');
    const cfg = waveConfig({ LOVABLE_API_KEY: 'lov', UDC_WAVE_BUSINESS_PAYMENTS_API_KEY: 'conn', WAVE_WEBHOOK_SECRET: 'w' })!;
    let called = '';
    const fetcher = (async (u: string) => { called = u; return new Response(JSON.stringify({ id: 'cos-1', wave_launch_url: 'https://pay.wave.com/c/cos-1' })); }) as unknown as typeof fetch;
    expect(await waveInit(cfg, { transactionId: 'T', amount: 100, base: 'https://x', hash: '' }, fetcher)).toEqual({ id: 'cos-1', url: 'https://pay.wave.com/c/cos-1' });
    expect(called).toBe(`${WAVE_GATEWAY}/checkout/sessions`);
  });
});

describe('une seule session Wave ouverte par dette (cahier Performance et cybersécurité, FIN-01)', () => {
  const run = async (session: { payment_status: string; checkout_status: string }, rows: unknown[] = [{ provider_payload: { wave_session_id: 'cos-old' } }]) => {
    const { closeOpenWaveSessions, waveConfig } = await import('./wave.server');
    const cfg = waveConfig({ WAVE_API_KEY: 'k', WAVE_WEBHOOK_SECRET: 'w' })!;
    const calls: string[] = [], finalized: string[] = [];
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order', 'limit']) chain[m] = () => chain;
    chain['then'] = (ok: (v: unknown) => unknown) => ok({ data: rows, error: null });
    chain['maybeSingle'] = async () => ({ data: { amount: 5000 }, error: null });
    const db = { from: () => chain, rpc: async (_f: string, a: Record<string, unknown>) => { finalized.push(String(a['p_status'])); return { error: null }; } };
    const fetcher = (async (u: string, o?: { method?: string }) => {
      calls.push(`${o?.method ?? 'GET'} ${u.split('/sessions/')[1]}`);
      return new Response(JSON.stringify({ client_reference: 'SNK123456', amount: '5000', currency: 'XOF', ...session }));
    }) as unknown as typeof fetch;
    return { result: await closeOpenWaveSessions(db, cfg, 'b1', ['TPE'], fetcher), calls, finalized };
  };
  it('ferme la session précédente avant d’en ouvrir une autre', async () => {
    const r = await run({ payment_status: 'processing', checkout_status: 'expired' });
    expect(r).toEqual({ result: 'CLEAR', calls: ['POST cos-old/expire', 'GET cos-old'], finalized: ['FAILED'] });
  });
  it('n’ouvre rien si la session précédente a été payée', async () => {
    const r = await run({ payment_status: 'succeeded', checkout_status: 'complete' });
    expect(r.result).toBe('PAID');
    expect(r.finalized).toEqual(['PAID']);
  });
  it('n’ouvre rien tant que Wave la dit encore ouverte', async () => {
    const r = await run({ payment_status: 'processing', checkout_status: 'open' });
    expect(r.result).toBe('UNKNOWN');
    expect(r.finalized).toEqual([]);
  });
  it('relit aussi un ancien paiement, dont la confirmation a pu se perdre', async () => {
    const old = [{ created_at: new Date(Date.now() - 3 * 3600_000).toISOString(), provider_payload: { wave_session_id: 'cos-old' } }];
    const r = await run({ payment_status: 'succeeded', checkout_status: 'complete' }, old);
    expect(r.result).toBe('PAID');
    expect(r.calls).toEqual(['GET cos-old']);
  });
  it('deux tentatives au même moment : aucune n’ouvre si l’autre est déjà réservée', async () => {
    const { soleOpening } = await import('./paymentStart.server');
    const db = (rows: unknown[], error: unknown = null) => {
      const chain: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'in', 'neq', 'gte']) chain[m] = () => chain;
      chain['limit'] = async () => ({ data: rows, error });
      return { from: () => chain };
    };
    expect(await soleOpening(db([]), 'b1', ['TPE'], 'SNK1')).toBe(true);
    expect(await soleOpening(db([{ transaction_id: 'SNK2' }]), 'b1', ['TPE'], 'SNK1')).toBe(false);
    expect(await soleOpening(db([], { message: 'down' }), 'b1', ['TPE'], 'SNK1')).toBe(false);
  });
  it('n’appelle pas Wave s’il n’y a rien en attente', async () => {
    const r = await run({ payment_status: 'processing', checkout_status: 'open' }, []);
    expect(r).toEqual({ result: 'CLEAR', calls: [], finalized: [] });
  });
});
