import { describe, it, expect } from 'vitest';
import { moveCandidate } from '@/one/nativeVoice.server';

// Base simulée en mémoire : aucune donnée réelle créée ni supprimée.
const CID = '33333333-3333-3333-3333-333333333333', SID = '44444444-4444-4444-4444-444444444444';
function fakeDb(speaker: Record<string, unknown> | null) {
  const updates: Record<string, unknown>[] = []; const events: Record<string, unknown>[] = [];
  const db = { from(table: string) {
    const qb: any = { select: () => qb, eq: () => qb, is: () => qb, limit: () => qb,
      maybeSingle: () => Promise.resolve({ data: table === 'native_voice_candidates' ? { id: CID, lang: 'dyu', status: 'LANGUAGE_OK', notes: '', speaker_id: null } : speaker, error: null }),
      update: (v: Record<string, unknown>) => { updates.push(v); return qb; },
      insert: (v: Record<string, unknown>) => { events.push(v); return qb; },
      then: (r: (x: unknown) => unknown) => r({ data: [], error: null }) };
    return qb;
  } };
  return { db: db as any, updates, events };
}
const scope = { global: true, countries: [] }, actor = { id: 'a', name: 'Test' };
const okSpeaker = { id: SID, lang: 'dyu', withdrawn_at: null, consent_record: true, consent_store: true, evidence_path: 'consents/dyu/x' };

describe('passage à « Consentement signé »', () => {
  it('accepté avec un consentement de test complet : statut SIGNED, locuteur relié, journal écrit', async () => {
    const { db, updates, events } = fakeDb(okSpeaker);
    await expect(moveCandidate(db, scope, actor, CID, { to: 'SIGNED', speakerId: SID })).resolves.toEqual({ ok: true });
    expect(updates[0]).toMatchObject({ status: 'SIGNED', speaker_id: SID });
    expect(events[0]).toMatchObject({ action: 'CANDIDATE_STEP', speaker_id: SID });
  });
  it('refusé sans preuve signée jointe, rien n’est modifié', async () => {
    const { db, updates } = fakeDb({ ...okSpeaker, evidence_path: null });
    await expect(moveCandidate(db, scope, actor, CID, { to: 'SIGNED', speakerId: SID })).rejects.toMatchObject({ status: 409 });
    expect(updates).toEqual([]);
  });
});
