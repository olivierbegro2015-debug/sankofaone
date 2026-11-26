import { describe, expect, it } from 'vitest';
import { carryMemory, memoryMessages, readMemory, writeMemory, MEMORY_KEY, MEMORY_TTL_MS } from '@/one/whatsappMemory';
import { normalizeState, botTurn, INITIAL_STATE } from '@/one/whatsappBot';

describe('WhatsApp Djeli memory (recette P0)', () => {
  const t0 = 1_800_000_000_000;
  it('reprise de conversation : the previous exchange is sent back to Djeli', () => {
    const a = writeMemory({}, 'Comment créer une SARL ?', 'Voici les étapes…', t0);
    expect(memoryMessages(readMemory(a, t0 + 60_000))).toEqual([
      { role: 'user', content: 'Comment créer une SARL ?' }, { role: 'assistant', content: 'Voici les étapes…' },
    ]);
  });
  it('keeps only the last 3 exchanges', () => {
    let a: Record<string, string> = {};
    for (let i = 0; i < 5; i++) a = writeMemory(a, `q${i}`, `r${i}`, t0 + i);
    expect(readMemory(a, t0 + 10).map(t => t.q)).toEqual(['q2', 'q3', 'q4']);
  });
  it('expires after a 2-hour pause', () => {
    const a = writeMemory({}, 'q', 'r', t0);
    expect(readMemory(a, t0 + MEMORY_TTL_MS + 1)).toEqual([]);
  });
  it('survives the stored-state normalisation and « bonjour », but STOP erases it', () => {
    const a = writeMemory({}, 'Question longue sur la fiscalité', 'Réponse longue', t0);
    const state = normalizeState({ step: 'menu', country: 'CI', answers: a });
    expect(state.answers[MEMORY_KEY]).toBeDefined();
    const hello = botTurn(state, 'bonjour');
    expect(hello.state.country).toBe('CI');
    expect(carryMemory(state.answers, hello.state.answers, true)[MEMORY_KEY]).toBe(a[MEMORY_KEY]);
    const stop = botTurn(state, 'STOP');
    expect(stop.action).toBe('optout');
    expect(carryMemory(state.answers, stop.state.answers, false)[MEMORY_KEY]).toBeUndefined();
  });
  it('deux utilisateurs : memory lives only in each contact row', () => {
    const a = writeMemory({}, 'q A', 'r A', t0);
    const b = writeMemory({}, 'q B', 'r B', t0);
    expect(readMemory(a, t0)[0]!.q).toBe('q A');
    expect(readMemory(b, t0)[0]!.q).toBe('q B');
    expect(readMemory(INITIAL_STATE.answers, t0)).toEqual([]);
  });
  it('ignores corrupted memory', () => {
    expect(readMemory({ [MEMORY_KEY]: '{oops' }, t0)).toEqual([]);
  });
});
