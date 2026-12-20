import { describe, expect, it } from 'vitest';
import { isSafeNext, rememberNext, takeRememberedNext } from '@/one/nextPath';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

describe('return to the partner journey after sign-up', () => {
  it('allows only exact client-space destinations for WhatsApp, never privileged or external targets', () => {
    expect(isSafeNext('/?espace=1#manage')).toBe(true);
    expect(isSafeNext('/?espace=1#documents')).toBe(true);
    expect(isSafeNext('/?espace=1#admin')).toBe(false);
    expect(isSafeNext('/?espace=1#manage&next=https://evil.example')).toBe(false);
    expect(isSafeNext('/?espace=1#manage/../admin')).toBe(false);
  });
  it('accepts only the closed list of destinations', () => {
    expect(isSafeNext('/partenaires')).toBe(true);
    expect(isSafeNext('/partenaires?profession=gude_pme')).toBe(true);
    expect(isSafeNext('/partenaires?profession=agence_pme&pays=sn')).toBe(true);
    expect(isSafeNext('/partenaires?profession=gude_pme&next=https://evil.example')).toBe(false);
    expect(isSafeNext('/partenaires?profession=https://evil.example')).toBe(false);
    expect(isSafeNext('https://evil.example')).toBe(false);
    expect(isSafeNext('//evil.example')).toBe(false);
  });
  it('accepts the desk handover link, and nothing else under /remise', () => {
    expect(isSafeNext('/remise/abcdefghijklmnopqrstuvwxyz012345')).toBe(true);
    expect(isSafeNext('/remise/short')).toBe(false);
    expect(isSafeNext('/remise/abcdefghijklmnopqrstuvwxyz012345/../admin')).toBe(false);
  });
  it('resumes /partenaires once, then forgets it', () => {
    const s = mem(); rememberNext('/partenaires', s, 1000);
    expect(takeRememberedNext(s, 2000)).toBe('/partenaires');
    expect(takeRememberedNext(s, 3000)).toBeNull();
  });
  it('ignores a destination older than three days', () => {
    const s = mem(); rememberNext('/partenaires', s, 0);
    expect(takeRememberedNext(s, 4 * 24 * 3600 * 1000)).toBeNull();
  });
  it('never throws when the browser refuses access to its storage', () => {
    const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
    try {
      expect(takeRememberedNext()).toBeNull();
      expect(() => rememberNext('/partenaires')).not.toThrow();
    } finally { if (real) Object.defineProperty(globalThis, 'localStorage', real); else delete (globalThis as { localStorage?: unknown }).localStorage; }
  });
});

describe('Carte Jeunes path return address', () => {
  it('accepts only the exact address', () => {
    expect(isSafeNext('/partenaires?carte=1')).toBe(true);
    expect(isSafeNext('/partenaires?carte=1&next=https://evil.example')).toBe(false);
    expect(isSafeNext('/partenaires?carte=2')).toBe(false);
  });
});
