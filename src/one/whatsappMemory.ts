// Short WhatsApp conversation memory for Djeli (browser-safe, deterministic).
// Stored in the contact's own row only: last exchanges, expired after a pause, erased on STOP.
export const MEMORY_KEY = '_recent';
export const MEMORY_TTL_MS = 2 * 60 * 60 * 1000;
export const MEMORY_MAX_TURNS = 3;
export const MEMORY_MAX_CHARS = 500;

export type Turn = { q: string; a: string; at: number };

export function readMemory(answers: Record<string, string> | null | undefined, now = Date.now()): Turn[] {
  const raw = answers?.[MEMORY_KEY];
  if (!raw) return [];
  try {
    const list = JSON.parse(raw) as unknown;
    if (!Array.isArray(list)) return [];
    return list.filter((t): t is Turn => !!t && typeof t.q === 'string' && typeof t.a === 'string' && typeof t.at === 'number' && now - t.at < MEMORY_TTL_MS && t.at <= now + 60_000).slice(-MEMORY_MAX_TURNS);
  } catch { return []; }
}

export function writeMemory(answers: Record<string, string>, q: string, a: string, now = Date.now()): Record<string, string> {
  const next = [...readMemory(answers, now), { q: q.slice(0, MEMORY_MAX_CHARS), a: a.slice(0, MEMORY_MAX_CHARS), at: now }].slice(-MEMORY_MAX_TURNS);
  return { ...answers, [MEMORY_KEY]: JSON.stringify(next) };
}

/** Keeps the memory through menu commands (« bonjour », « MENU »); STOP passes keep=false. */
export function carryMemory(prev: Record<string, string> | null | undefined, next: Record<string, string>, keep: boolean): Record<string, string> {
  const { [MEMORY_KEY]: _drop, ...rest } = next;
  const raw = prev?.[MEMORY_KEY];
  return keep && raw ? { ...rest, [MEMORY_KEY]: raw } : rest;
}

export function memoryMessages(turns: Turn[]): { role: 'user' | 'assistant'; content: string }[] {
  return turns.flatMap(t => [{ role: 'user' as const, content: t.q }, { role: 'assistant' as const, content: t.a }]);
}
