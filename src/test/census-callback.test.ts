import { describe, expect, it } from 'vitest';
import { callbackAssignment, callbackOverdue, callbackVisible } from '@/one/censusCallback';
import { assignCensusCallback, markCensusCallback } from '@/one/selfCensus.server';
import { DATA_REGISTER } from '@/one/privacy';
import { CALLBACK_TRANSLATIONS, localizeCallbackText } from '@/one/censusCallbackMessages';
import { transactionTurn, TX_KEY } from '@/one/whatsappTransaction';
import { PNRI_KEY } from '@/one/whatsappPnri';
import type { BotState } from '@/one/whatsappBot';
const row = { answers: { since: 'UNKNOWN' }, orientation: {}, consent_share: true, status: 'SELF_DECLARED', updated_at: '2026-12-21T14:00:00Z' };
const mock = (data: unknown, changed = false) => { const writes: any[] = []; const filters: any[] = []; const q: any = { select: () => q, eq: (k: string, v: unknown) => { filters.push([k,v]); return q; }, maybeSingle: async () => ({ data, error: null }), update: (v: unknown) => { writes.push(v); return q; }, then: (f: any) => f({ data: changed ? [] : [{ id: 'x' }], error: null }) }; return { db: { from: () => q } as any, writes, filters }; };
describe('attribution des rappels', () => {
  it('échéance exactement 24 heures après création, pas après réattribution', () => {
    const a = callbackAssignment({ callbackAssignee: 'a', callbackCreatedAt: row.updated_at }, '2026-12-22T13:00:00Z');
    expect(a?.dueAt).toBe('2026-12-22T14:00:00.000Z');
    expect(callbackOverdue(a!.dueAt, new Date('2026-12-22T13:59:59Z'))).toBe(false);
    expect(callbackOverdue(a!.dueAt, new Date('2026-12-22T14:00:00Z'))).toBe(true);
  });
  it('un conseiller ne voit que ses rappels ; la direction peut répartir', () => {
    expect(callbackVisible(false, 'a', { callbackAssignee: 'a' })).toBe(true);
    expect(callbackVisible(false, 'b', { callbackAssignee: 'a' })).toBe(false);
    expect(callbackVisible(false, 'a', {})).toBe(false);
    expect(callbackVisible(true, 'b', {})).toBe(true);
  });
  it('attribution gardée avec sa date, son auteur et le départ du délai', async () => {
    const m = mock(row); expect(await assignCensusCallback(m.db, 'x', { userId: 'a', name: 'Awa' }, 'head', new Date('2026-12-21T15:00:00Z'))).toBe('OK');
    expect(m.writes[0].orientation).toMatchObject({ callbackAssignee: 'a', callbackAssigneeName: 'Awa', callbackCreatedAt: row.updated_at, callbackAssignedBy: 'head' });
    expect(m.filters).toContainEqual(['orientation', '{}']);
  });
  it('pas de tâche sans partage et pas d’écrasement d’une modification concurrente', async () => {
    const n = mock({ ...row, consent_share: false }); expect(await assignCensusCallback(n.db, 'x', { userId: 'a', name: 'A' }, 'head')).toBe('NO_TASK'); expect(n.writes).toHaveLength(0);
    expect(await assignCensusCallback(mock(row, true).db, 'x', { userId: 'a', name: 'A' }, 'head')).toBe('CHANGED');
  });
  it('réattribuer conserve la création du rappel et son échéance initiale', async () => {
    const n = mock({ ...row, orientation: { callbackAssignee: 'a', callbackCreatedAt: row.updated_at } });
    expect(await assignCensusCallback(n.db, 'x', { userId: 'b', name: 'B' }, 'head', new Date('2026-12-22T13:00:00Z'))).toBe('OK');
    expect(callbackAssignment(n.writes[0].orientation, row.updated_at)?.dueAt).toBe('2026-12-22T14:00:00.000Z');
  });
  it('un autre conseiller ne peut pas noter le rappel fait', async () => {
    const n = mock({ ...row, orientation: { callbackAssignee: 'a' } });
    expect(await markCensusCallback(n.db, 'x', 'b', new Date(), false)).toBe('NO_TASK'); expect(n.writes).toHaveLength(0);
  });
  it('numéro de rappel au registre, avec accord séparé et destinataire guichet', () => {
    const r = DATA_REGISTER.find(r => r.data.startsWith('Rappel PNRI')); expect(r?.basis).toContain('accord séparé'); expect(r?.recipients).toContain('AGENCY'); expect(r?.recipients).not.toContain('AI');
  });
  it.each(['en','pt','es','ar'] as const)('question WhatsApp de rappel réellement traduite en %s', lang => {
    const state = { step: 'menu', country: 'CI', answers: { [TX_KEY]: JSON.stringify({ version: 1, lang, mode: 'transaction' }), [PNRI_KEY]: JSON.stringify({ v: 1, phase: 'step', step: 2, done: [], nums: [], name: 'Awa', activity: 'vente', commune: 'Abobo', census: { i: 7, values: { consentShare: true } } }) } } as unknown as BotState;
    const t = transactionTurn(state, '2', 'https://sankofaone.com');
    const key = Object.keys(CALLBACK_TRANSLATIONS)[0]!;
    expect(t.replies.join('\n')).toContain(localizeCallbackText(key, lang)); expect(t.replies.join('\n')).not.toContain('acceptes-tu d’être rappelé');
  });
});
