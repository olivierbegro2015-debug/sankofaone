import { describe, expect, it } from 'vitest';
import { budgeted, jobResponse } from '../one/jobResponse';

const req = (withWait: boolean) => { const r = new Request('https://x/api') as Request & { waitUntil?: (p: Promise<unknown>) => void; kept?: Promise<unknown> }; if (withWait) r.waitUntil = (p) => { r.kept = p; }; return r; };

describe('automatismes sous la limite de 5 s', () => {
  it('garde la vraie réponse quand le travail est rapide', async () => {
    const res = await budgeted(async () => jobResponse(false, {}), 50)({ request: req(true) });
    expect(res.status).toBe(500);
  });
  it('répond 202 et continue en arrière-plan quand le travail est long', async () => {
    const r = req(true); let done = false;
    const res = await budgeted(async () => { await new Promise(s => setTimeout(s, 80)); done = true; return jobResponse(true, {}); }, 20)({ request: r });
    expect(res.status).toBe(202);
    await (r as unknown as { kept: Promise<unknown> }).kept; expect(done).toBe(true);
  });
});
