import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const send = vi.hoisted(() => vi.fn());
vi.mock('@/one/whatsappTransport.server', () => ({ waPostMessage: send, waErrorCode: (s: number) => `HTTP_${s}`, waEndpoint: () => ({ url: 'https://meta.invalid/message_templates', headers: {} }) }));

import { sendPaymentWaAlerts } from '@/one/staffAlerts.server';
import { PAYMENT_WA_ALERT } from '@/one/staffAlerts';

const NOW = Date.parse('2026-12-30T10:00:00Z');
const payment = { id: 'p1', product: 'TPE_AN', amount: 50000, currency: 'XOF', provider: 'wave', businesses: { name: 'Boutique Awa', is_test: false } };

/** Minimal stand-in: one start mark, one paid payment, and a send log with a unique key. */
function fakeDb(log = new Map<string, { status: string }>(), rows: unknown[] = [payment]) {
  return { log, from(table: string) {
    let op = 'select', value: any, key = '', status = '';
    const q: any = {
      select: () => q, gte: () => q, order: () => q, limit: () => q, like: () => q,
      eq: (col: string, v: string) => { if (col === 'dedupe_key') key = v; if (col === 'status') status = v; return q; },
      upsert: (v: any) => { op = 'insert'; value = v; return q; },
      update: (v: any) => { op = 'update'; value = v; return q; },
      maybeSingle: async () => ({ data: { last_seq: 0, last_at: '2026-12-29T00:00:00Z' }, error: null }),
      then: (resolve: (r: unknown) => void) => {
        if (table === 'payments') return resolve({ data: rows, error: null });
        if (op === 'select') return resolve({ data: [...log].filter(([, r]) => r.status === status).map(([dedupe_key]) => ({ dedupe_key })), error: null });
        if (op === 'insert') { if (log.has(value.dedupe_key)) return resolve({ data: [], error: null }); log.set(value.dedupe_key, { status: 'PENDING' }); return resolve({ data: [{ id: 1 }], error: null }); }
        const row = log.get(key);
        if (!row || (status && row.status !== status)) return resolve({ data: [], error: null });
        Object.assign(row, value); return resolve({ data: [{ id: 1 }], error: null });
      },
    };
    return q;
  } };
}
const staff = [{ userId: 'olivier', scopes: ['ALL'] }];
const reply = (status: number) => ({ ok: status < 300, status, text: async () => '{}' });
/** Meta's review answer for the payment message. No real call leaves the test. */
const review = (status: string) => vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: [{ name: PAYMENT_WA_ALERT.template, language: 'fr', status }] })));
beforeEach(() => review('APPROVED'));
afterEach(() => { send.mockReset(); vi.unstubAllGlobals(); });

describe('alerte WhatsApp de chaque paiement au numéro Wave du propriétaire', () => {
  it('envoie une seule fois, au +225 07 77 34 61 36, avec l’offre et le montant', async () => {
    send.mockResolvedValue(reply(200));
    const db = fakeDb();
    expect(await sendPaymentWaAlerts(db as never, staff, NOW)).toEqual({ waSent: 1, waFailed: 0 });
    expect(await sendPaymentWaAlerts(db as never, staff, NOW)).toEqual({ waSent: 0, waFailed: 0 });
    expect(send).toHaveBeenCalledTimes(1);
    const body = send.mock.calls[0]![0];
    expect(body.to).toBe('2250777346136');
    expect(body.template.name).toBe(PAYMENT_WA_ALERT.template);
    expect(body.template.components[0].parameters.map((p: { text: string }) => p.text.replace(/\s/g, ' '))).toEqual(['Boutique Awa', 'Abonnement TPE (1 an)', '50 000 FCFA, payé par Wave']);
  });

  it('réessaie tant que Meta refuse, par exemple avant l’approbation du message', async () => {
    send.mockResolvedValueOnce(reply(400)).mockResolvedValueOnce(reply(200));
    const db = fakeDb();
    expect(await sendPaymentWaAlerts(db as never, staff, NOW)).toEqual({ waSent: 0, waFailed: 1 });
    expect(await sendPaymentWaAlerts(db as never, staff, NOW)).toEqual({ waSent: 1, waFailed: 0 });
  });

  it('n’envoie rien tant que Meta examine le message, puis envoie le paiement même 3 jours après', async () => {
    send.mockResolvedValue(reply(200));
    const db = fakeDb();
    review('PENDING');
    expect(await sendPaymentWaAlerts(db as never, staff, NOW)).toEqual({ waSent: 0, waFailed: 0, waWaiting: 1 });
    expect(send).not.toHaveBeenCalled();
    expect(db.log.size).toBe(0);
    review('APPROVED');
    expect(await sendPaymentWaAlerts(db as never, staff, NOW + 3 * 864e5)).toEqual({ waSent: 1, waFailed: 0 });
  });

  it('les alertes déjà parties ne bloquent jamais les suivantes', async () => {
    send.mockResolvedValue(reply(200));
    const db = fakeDb(new Map(), Array.from({ length: 12 }, (_, i) => ({ ...payment, id: `p${i}` })));
    expect((await sendPaymentWaAlerts(db as never, staff, NOW)).waSent).toBe(10);
    expect((await sendPaymentWaAlerts(db as never, staff, NOW)).waSent).toBe(2);
    expect((await sendPaymentWaAlerts(db as never, staff, NOW)).waSent).toBe(0);
  });

  it('ignore les entreprises d’essai', async () => {
    const db = fakeDb(new Map(), [{ ...payment, businesses: { name: 'Essai', is_test: true } }]);
    expect(await sendPaymentWaAlerts(db as never, staff, NOW)).toEqual({ waSent: 0, waFailed: 0 });
    expect(send).not.toHaveBeenCalled();
  });
});
