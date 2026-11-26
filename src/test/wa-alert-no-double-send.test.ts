import { describe, expect, it, vi, beforeEach } from 'vitest';

// WhatsApp provider is simulated: each call is counted, nothing leaves the test.
const sendSpy = vi.fn(async () => ({ sent: true as const, id: `wamid.${sendSpy.mock.calls.length}` }));
vi.mock('@/one/whatsapp.server', () => ({ whatsappConfigured: () => true, sendWhatsAppTemplate: (...a: unknown[]) => (sendSpy as (...x: unknown[]) => unknown)(...a) }));

type Row = Record<string, unknown>;
/** Minimal in-memory table store; `failUpdate(table, pred)` makes one update fail like a database outage. */
function fakeDb(tables: Record<string, Row[]>) {
  let failNext: ((table: string, patch: Row) => boolean) | null = null;
  const db = {
    failUpdateOnce(f: (table: string, patch: Row) => boolean) { failNext = f; },
    from(table: string) {
      const rows = (tables[table] ??= []);
      const filters: Array<(r: Row) => boolean> = [];
      let op: 'select' | 'update' = 'select', patch: Row = {}, lim = Infinity, head = false, single = false;
      const q: Record<string, unknown> = {
        select(_c?: string, o?: { head?: boolean }) { if (o?.head) head = true; return q; },
        update(p: Row) { op = 'update'; patch = p; return q; },
        eq(k: string, v: unknown) { filters.push(r => r[k] === v); return q; },
        lte(k: string, v: string) { filters.push(r => String(r[k]) <= v); return q; },
        lt(k: string, v: string) { filters.push(r => String(r[k]) < v); return q; },
        in(k: string, v: unknown[]) { filters.push(r => v.includes(r[k])); return q; },
        like() { filters.push(() => false); return q; },
        order() { return q; },
        limit(n: number) { lim = n; return q; },
        maybeSingle() { single = true; return q; },
        then(res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) {
          try {
            const hit = rows.filter(r => filters.every(f => f(r)));
            if (op === 'update') {
              if (failNext && failNext(table, patch)) { failNext = null; return Promise.resolve({ data: null, error: { code: 'XX000' } }).then(res, rej); }
              hit.forEach(r => Object.assign(r, patch));
              return Promise.resolve({ data: hit.map(r => ({ id: r['id'] })), error: null }).then(res, rej);
            }
            if (head) return Promise.resolve({ count: hit.length, error: null }).then(res, rej);
            const out = hit.slice(0, lim);
            return Promise.resolve({ data: single ? (out[0] ?? null) : out, error: null }).then(res, rej);
          } catch (e) { return Promise.reject(e).then(res, rej); }
        },
      };
      return q;
    },
  };
  return db;
}

const past = new Date(Date.now() - 60_000).toISOString();
const future = new Date(Date.now() + 86_400_000).toISOString();

describe('WhatsApp alert dispatch after a database failure', () => {
  beforeEach(() => { sendSpy.mockClear(); process.env['WHATSAPP_ALERT_TEMPLATES_APPROVED'] = 'true'; });

  async function setup() {
    const { dispatchAlerts } = await import('@/one/notify.server');
    const { WA_ALERTS } = await import('@/one/whatsappAlerts');
    const type = Object.keys(WA_ALERTS)[0]!;
    const outbox: Row[] = [{ id: 'a1', user_id: 'u1', business_id: null, alert_type: type, module: (WA_ALERTS as Record<string, { module: string }>)[type]!.module, lang: 'fr', params: [], status: 'PENDING', attempts: 0, next_attempt_at: past, expires_at: future }];
    const db = fakeDb({
      whatsapp_alert_outbox: outbox,
      whatsapp_contacts: [{ user_id: 'u1', wa_id: '2250700000000', opted_out_at: null }],
      user_consents: [{ user_id: 'u1', purpose: 'whatsapp_updates', granted: true }],
      whatsapp_alert_prefs: [],
      whatsapp_status_events: [],
    });
    return { dispatchAlerts, db, outbox };
  }

  it('an accepted message whose result cannot be recorded is never sent a second time', async () => {
    const { dispatchAlerts, db, outbox } = await setup();
    db.failUpdateOnce((t, p) => t === 'whatsapp_alert_outbox' && p['status'] === 'ACCEPTED');
    const first = await dispatchAlerts(db as never);
    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(first).toMatchObject({ sent: 1, uncertain: 1 });
    expect(outbox[0]!['status']).toBe('SENDING');
    // Later runs, even long after: no second send.
    outbox[0]!['next_attempt_at'] = past;
    await dispatchAlerts(db as never);
    await dispatchAlerts(db as never);
    expect(sendSpy).toHaveBeenCalledTimes(1);
  });

  it('normal case: sent once and recorded as accepted', async () => {
    const { dispatchAlerts, db, outbox } = await setup();
    await dispatchAlerts(db as never);
    await dispatchAlerts(db as never);
    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(outbox[0]!['status']).toBe('ACCEPTED');
  });
});
