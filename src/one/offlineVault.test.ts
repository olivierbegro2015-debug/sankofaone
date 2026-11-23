// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { aad, deriveKey, open, seal, enableVault, unlockVault, lockVault, unlockedFor, vaultStatus, saveSnapshot, readSnapshot, saveLocalDraft, listOps, syncNow, resolveConflict, wipeVault, pendingSummary, saveFormDraft, readFormDraft, __resetVaultForTests, type SendResult } from './offlineVault';
import { minimizeSnapshot, nextSyncState, parseSyncCommand, diffFields } from './offlineSync';

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222';
const BIZ = '33333333-3333-4333-8333-333333333333', REC = '44444444-4444-4444-8444-444444444444';
const PASS = 'une phrase longue 2026';
beforeEach(async () => { await __resetVaultForTests(); indexedDB.deleteDatabase('sankofa-offline-vault'); });

describe('chiffrement du coffre', () => {
  it('chiffre et déchiffre, refuse une autre AAD (autre compte)', async () => {
    const key = await deriveKey(PASS, new Uint8Array(16), 1000);
    const box = await seal(key, { secret: 'Atelier des Lagunes' }, aad(A, BIZ, 'op:1'));
    expect(atob(box.ct)).not.toContain('Atelier');
    expect(await open(key, box, aad(A, BIZ, 'op:1'))).toEqual({ secret: 'Atelier des Lagunes' });
    await expect(open(key, box, aad(B, BIZ, 'op:1'))).rejects.toBeTruthy();
  });
});

describe('coffre IndexedDB', () => {
  it('refuse une phrase trop courte et une mauvaise phrase', async () => {
    await expect(enableVault(A, 'court')).rejects.toMatchObject({ code: 'WEAK_PASSPHRASE' });
    await enableVault(A, PASS); lockVault();
    expect(await vaultStatus(A)).toBe('locked');
    expect(await unlockVault(A, 'mauvaise phrase 123')).toBe(false);
    expect(await unlockVault(A, PASS)).toBe(true);
    expect(unlockedFor(A)).toBe(true); expect(unlockedFor(B)).toBe(false);
  }, 20000);
  it('un autre compte ne voit ni l’instantané ni les brouillons', async () => {
    await enableVault(A, PASS);
    await saveSnapshot(A, [{ id: BIZ, name: 'Atelier', country: 'CI', legalForm: 'SARL', status: 'ACTIVE', role: 'OWNER', email: 'secret@x.ci' }], [{ id: REC, businessId: BIZ, kind: 'formalizations', title: 'Création', status: 'DRAFT', revision: 1, updatedAt: '2026-01-01', data: { companyName: 'Atelier', idNumber: 'CI0001' } }]);
    await saveLocalDraft({ userId: A, businessId: BIZ, recordId: REC, baseRevision: 1, fields: { companyName: 'Atelier 2', idNumber: 'X' } });
    const snap = await readSnapshot(A);
    expect(JSON.stringify(snap)).not.toContain('secret@x.ci');
    expect(JSON.stringify(snap)).not.toContain('CI0001');
    const ops = await listOps(A);
    expect(ops[0]!.fields).toEqual({ companyName: 'Atelier 2' });
    await expect(listOps(B)).rejects.toMatchObject({ code: 'LOCKED' });
    expect(await pendingSummary(B)).toEqual({ pending: 0, attention: 0 });
  }, 20000);
  it('un résultat inconnu n’est jamais renvoyé automatiquement, puis vérifié avec le même identifiant', async () => {
    await enableVault(A, PASS);
    await saveLocalDraft({ userId: A, businessId: BIZ, recordId: REC, baseRevision: 1, fields: { activity: 'Couture' } });
    const sent: string[] = [];
    let reply: SendResult = { ok: false };
    const send = async (c: { operationId: string }) => { sent.push(c.operationId); return reply; };
    expect((await syncNow(A, send)).stopped).toBeTruthy();
    expect((await listOps(A))[0]!.state).toBe('UNKNOWN_RESULT');
    await syncNow(A, send); expect(sent).toHaveLength(1);
    reply = { ok: true, result: { replayed: true } };
    const id = (await listOps(A))[0]!.operationId;
    expect((await syncNow(A, send, { includeUnknown: id })).sent).toBe(1);
    expect(sent).toEqual([id, id]);
    expect((await listOps(A))[0]!.state).toBe('SYNCED');
  }, 20000);
  it('un conflit garde les deux versions et repart de la version serveur', async () => {
    await enableVault(A, PASS);
    await saveLocalDraft({ userId: A, businessId: BIZ, recordId: REC, baseRevision: 1, fields: { companyName: 'Local', address: 'Cocody' } });
    await syncNow(A, async () => ({ ok: false, status: 409, code: 'REVISION_CONFLICT', details: { serverRevision: 3, serverFields: { companyName: 'Serveur', address: 'Cocody' } } }));
    const [op] = await listOps(A);
    expect(op!.state).toBe('CONFLICT');
    expect(diffFields(op!.fields, op!.server!.fields).find(d => d.key === 'companyName')).toMatchObject({ local: 'Local', server: 'Serveur', same: false });
    const next = await resolveConflict(A, op!.operationId, ['companyName']);
    expect(next).toMatchObject({ baseRevision: 3, fields: { companyName: 'Local' }, state: 'QUEUED' });
    expect(await resolveConflict(A, next!.operationId, []).catch(() => 'none')).toBe('none');
  }, 20000);
  it('effacer le coffre supprime tout', async () => {
    await enableVault(A, PASS);
    await saveLocalDraft({ userId: A, businessId: BIZ, recordId: REC, baseRevision: 1, fields: { activity: 'Couture' } });
    await wipeVault(A);
    expect(await vaultStatus(A)).toBe('off');
    expect(await pendingSummary(A)).toEqual({ pending: 0, attention: 0 });
  }, 20000);
});

describe('protocole de synchronisation', () => {
  const ok = { operationId: '55555555-5555-4555-8555-555555555555', userId: A, businessId: BIZ, entity: 'formalization', entityId: REC, intent: 'PATCH_DRAFT_FIELDS', fields: { companyName: 'Atelier' }, baseRevision: 2, createdAt: '2026-01-01T00:00:00Z' };
  it('accepte uniquement l’intention et les champs autorisés', () => {
    expect(typeof parseSyncCommand(ok)).toBe('object');
    expect(typeof parseSyncCommand({ ...ok, intent: 'SUBMIT' })).toBe('string');
    expect(typeof parseSyncCommand({ ...ok, fields: { status: 'APPROVED' } })).toBe('string');
    expect(typeof parseSyncCommand({ ...ok, fields: { amount: 1 } })).toBe('string');
    expect(typeof parseSyncCommand({ ...ok, baseRevision: -1 })).toBe('string');
  });
  it('associe chaque réponse à un état clair', () => {
    expect(nextSyncState({ ok: true })).toBe('SYNCED');
    expect(nextSyncState({ ok: false, status: 401 })).toBe('QUEUED');
    expect(nextSyncState({ ok: false, status: 428 })).toBe('QUEUED');
    expect(nextSyncState({ ok: false })).toBe('UNKNOWN_RESULT');
    expect(nextSyncState({ ok: false, status: 503 })).toBe('UNKNOWN_RESULT');
    expect(nextSyncState({ ok: false, status: 409, code: 'REVISION_CONFLICT' })).toBe('CONFLICT');
    expect(nextSyncState({ ok: false, status: 403 })).toBe('REJECTED');
  });
  it('l’instantané ne garde que les champs minimaux', () => {
    const s = minimizeSnapshot([{ id: BIZ, name: 'A', country: 'CI', legalForm: 'SARL', status: 'ACTIVE', role: 'OWNER', phone: '+225' }], [{ id: REC, businessId: BIZ, kind: 'invoices', title: 'F', status: 'DRAFT', revision: 1, updatedAt: '', data: { amount: 1 } }]);
    expect(JSON.stringify(s)).not.toContain('+225');
    expect(s.drafts).toEqual([]);
  });
});

describe('réponses du dossier de financement (CRD-04)', () => {
  const raw = () => new Promise<unknown[]>((resolve, reject) => { const r = indexedDB.open('sankofa-offline-vault'); r.onerror = () => reject(r.error); r.onsuccess = () => { const q = r.result.transaction('items').objectStore('items').getAll(); q.onsuccess = () => { r.result.close(); resolve(q.result); }; }; });
  it('ne garde rien quand le coffre est fermé ou absent', async () => {
    expect(await saveFormDraft(A, BIZ, 'funding', { values: { revenue: '12000000' } })).toBe(false);
    await enableVault(A, PASS); lockVault();
    expect(await saveFormDraft(A, BIZ, 'funding', { values: { revenue: '12000000' } })).toBe(false);
    expect(await raw()).toHaveLength(0);
  }, 20000);
  it('garde les réponses chiffrées, lisibles seulement par le même compte', async () => {
    await enableVault(A, PASS);
    expect(await saveFormDraft(A, BIZ, 'funding', { values: { project: 'Boulangerie de Daloa', revenue: '12000000' } })).toBe(true);
    expect(JSON.stringify(await raw())).not.toContain('Daloa');
    expect(await readFormDraft(A, BIZ, 'funding')).toEqual({ values: { project: 'Boulangerie de Daloa', revenue: '12000000' } });
    expect(await readFormDraft(B, BIZ, 'funding')).toBeNull();
    lockVault();
    expect(await readFormDraft(A, BIZ, 'funding')).toBeNull();
  }, 20000);
});

