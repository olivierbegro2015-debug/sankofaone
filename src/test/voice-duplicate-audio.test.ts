import { describe, it, expect } from 'vitest';
import { addRecording } from '@/one/nativeVoice.server';
import { sha256Hex } from '@/one/hash';

// Base simulée : aucune écriture dans le vrai corpus.
function wav(ms = 1000) {
  const rate = 8000, n = Math.round(rate * ms / 1000), b = new Uint8Array(44 + n), v = new DataView(b.buffer);
  const w = (o: number, t: string) => [...t].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  return b;
}
const PID = '11111111-1111-1111-1111-111111111111', SID = '22222222-2222-2222-2222-222222222222';
function fakeDb(existingSha: string | null) {
  const writes: string[] = [];
  const db = {
    from(table: string) {
      const qb: any = { select: () => qb, eq: () => qb, is: () => qb, limit: () => Promise.resolve({ data: existingSha ? [{ id: 'r1', phrase_id: PID }] : [], error: null }),
        maybeSingle: () => Promise.resolve({ data: table === 'native_voice_phrases' ? { id: PID, lang: 'bci', revision: 1 } : { id: SID, lang: 'bci', consent_record: true, consent_store: true }, error: null }),
        insert: () => { writes.push(table); return qb; }, update: () => { writes.push(table); return qb; } };
      return qb;
    },
    storage: { from: () => ({ upload: () => { writes.push('storage'); return Promise.resolve({ data: {}, error: null }); } }) },
  };
  return { db: db as any, writes };
}
const body = (bytes: Uint8Array) => ({ speakerId: SID, source: 'IMPORT', contentBase64: Buffer.from(bytes).toString('base64') });

describe('refus des audios en double', () => {
  it('refuse un son déjà présent (même empreinte) sans rien enregistrer', async () => {
    const bytes = wav();
    const { db, writes } = fakeDb(await sha256Hex(bytes));
    await expect(addRecording(db, { global: true, countries: [] }, { id: 'a', name: 'A' }, PID, body(bytes))).rejects.toMatchObject({ status: 409, code: 'DUPLICATE' });
    expect(writes).toEqual([]);
  });
});
