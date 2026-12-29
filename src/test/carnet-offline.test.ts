// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { __resetVaultForTests, enableVault, listCarnetDrafts, saveCarnetDraft, sendCarnetDrafts, lockVault, unlockVault, readCarnetView, saveCarnetView } from '@/one/offlineVault';
import { afterRetry, canRedate, keepable, nextCarnetState, redateCarnetInput, pendingTotals, sanitizeCarnetInput, staleView, type CarnetDraft, type CarnetView } from '@/one/carnetOffline';
import { carnetState, daySummary, payloadKey, type OpInput } from '@/one/carnet';
const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', BIZ = '33333333-3333-4333-8333-333333333333';
const PASS = 'phrase secrète du carnet';
const input = (n: number): OpInput => ({ clientRef: `vente-ref-${n}`, kind: 'SALE', opDate: '2026-12-23', amount: 85000, received: { CASH: 60000, MOBILE: 0, BANK: 0 }, customer: 'Awa ESSAI', dueDate: '2026-12-30', label: '' });
const draft = (n: number): CarnetDraft => ({ id: input(n).clientRef, userId: A, businessId: BIZ, savedAt: `2026-12-23T10:${String(n).padStart(2,'0')}:00Z`, updatedAt: '2026-12-23T10:00:00Z', state: 'QUEUED', input: input(n) });
beforeEach(async () => { await __resetVaultForTests(); indexedDB.deleteDatabase('sankofa-offline-vault'); });
describe('carnet hors connexion', () => {
  it('ne garde ni clôture, ni annulation, ni champs ajoutés, conserve exactement la référence et le contenu envoyés', () => {
    expect(keepable('CLOSE')).toBe(false); expect(keepable('CANCEL')).toBe(false);
    expect(sanitizeCarnetInput({ ...input(1), role: 'admin', photos: ['secret'], amount: 85000 })).toEqual(input(1));
    expect(payloadKey(sanitizeCarnetInput(input(1))!)).toBe(payloadKey(input(1)));
  });
  it('sépare les montants en attente des chiffres confirmés', () => {
    expect(pendingTotals([draft(1)])).toEqual({ count: 1, sold: 85000, received: 60000, spent: 0, credit: 25000 });
    expect(carnetState([]).balances.CASH).toBe(0);
  });
  it('retrouve vingt ventes, reprend après dix confirmées et une coupure, sans doublon ni envoi automatique', async () => {
    await enableVault(A, PASS);
    for (let n = 1; n <= 20; n++) await saveCarnetDraft(draft(n));
    expect(await listCarnetDrafts(A,BIZ)).toHaveLength(20);
    const server = new Map<string,string>(); let calls = 0;
    const first = await sendCarnetDrafts(A,BIZ,async i => { calls++; server.set(i.clientRef,payloadKey(i)); return calls === 11 ? { ok: false } : { ok: true }; });
    expect(first.sent).toBe(10); expect(server.size).toBe(11);
    const left = await listCarnetDrafts(A,BIZ); expect(left).toHaveLength(10); expect(left[0]?.state).toBe('UNKNOWN_RESULT');
    lockVault(); await expect(listCarnetDrafts(A,BIZ)).rejects.toMatchObject({ code: 'LOCKED' });
    expect(await unlockVault(A,PASS)).toBe(true); expect(server.size).toBe(11);
    const second = await sendCarnetDrafts(A,BIZ,async i => { const previous = server.get(i.clientRef); if(previous) expect(previous).toBe(payloadKey(i)); server.set(i.clientRef,payloadKey(i)); return { ok:true }; });
    expect(second.sent).toBe(10); expect(server.size).toBe(20); expect(await listCarnetDrafts(A,BIZ)).toHaveLength(0);
  },20000);
  it('arrête les suivantes si les droits ou la session sont refusés ; un autre compte ne peut rien lire ni envoyer', async () => {
    await enableVault(A,PASS); await saveCarnetDraft(draft(1)); await saveCarnetDraft(draft(2)); let calls=0;
    const r=await sendCarnetDrafts(A,BIZ,async () => {calls++;return {ok:false,status:403};});
    expect(r.sent).toBe(0); expect(calls).toBe(1); expect(await listCarnetDrafts(A,BIZ)).toHaveLength(2);
    await expect(sendCarnetDrafts(B,BIZ,async () => ({ok:true}))).rejects.toMatchObject({code:'LOCKED'});
  },20000);
  it('garde les refus pour correction, ne renvoie pas silencieusement des données modifiées', async () => {
    await enableVault(A,PASS);await saveCarnetDraft(draft(1));await saveCarnetDraft(draft(2));
    await sendCarnetDrafts(A,BIZ,async () => ({ok:false,status:422,message:'Journée clôturée'}));
    let calls=0;await sendCarnetDrafts(A,BIZ,async () => {calls++;return {ok:true};});expect(calls).toBe(0);
    expect((await listCarnetDrafts(A,BIZ))[0]?.state).toBe('REJECTED');
    expect(nextCarnetState({ok:false,status:409,code:'REPLAY_CONFLICT'})).toBe('REJECTED');
  },20000);
  it('copie les chiffres dans le coffre ouvert seulement, sans photos ; un nouveau jour ne garde pas les ventes d’hier dans aujourd’hui',async () => {
    const v:CarnetView={currency:'XOF',today:'2026-12-23',state:carnetState([]),day:{...daySummary([],'2026-12-23'),sold:85000},ops:[],total:0,canWrite:true};
    expect(await saveCarnetView(A,BIZ,v)).toBe(false);await enableVault(A,PASS);expect(await saveCarnetView(A,BIZ,v)).toBe(true);
    const copy=await readCarnetView(A,BIZ);expect(copy?.view.day.sold).toBe(85000);expect(staleView(copy!,'2026-12-24').day.sold).toBe(0);
    expect(await readCarnetView(B,BIZ)).toBeNull();
  },20000);
  it('caissier : une vente d’un jour passé refusée est à corriger ; redatée sur demande, même référence, l’ancien jour reste écrit', () => {
    expect(nextCarnetState({ ok: false, status: 403, code: 'CASHIER_LIMITED' })).toBe('REJECTED');
    const moved = redateCarnetInput(input(1), '2026-12-31');
    expect(moved).toEqual({ ...input(1), opDate: '2026-12-31', label: '(du 23/12)', dueDate: '2026-12-31' });
    expect(redateCarnetInput(moved, '2027-01-02').label).toBe('(du 23/12)');
    expect(redateCarnetInput(input(1), '2026-12-23')).toEqual(input(1));
    expect(canRedate(draft(1), '2026-12-24')).toBe(true);
    // Peut-être déjà écrite : d'abord renvoyée telle quelle, même après un essai sans réseau.
    expect(canRedate({ ...draft(1), state: 'UNKNOWN_RESULT' }, '2026-12-24')).toBe(false);
    expect(afterRetry('UNKNOWN_RESULT', 'QUEUED')).toBe('UNKNOWN_RESULT');
    expect(afterRetry('UNKNOWN_RESULT', 'REJECTED')).toBe('REJECTED');
  });
});
