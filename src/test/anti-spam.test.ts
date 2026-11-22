import { describe, expect, it } from 'vitest';
import { looksAutomated, MIN_FILL_MS } from '@/one/antiSpam';

describe('Protection anti-spam des formulaires publics', () => {
  it('bloque un envoi dont le champ piège est rempli', () => {
    expect(looksAutomated({ honeypot: 'http://spam.example', elapsedMs: 10_000 })).toBe(true);
  });
  it('bloque un envoi plus rapide que 2 secondes', () => {
    expect(MIN_FILL_MS).toBe(2000);
    expect(looksAutomated({ honeypot: '', elapsedMs: 1999 })).toBe(true);
  });
  it('bloque un envoi sans durée de saisie', () => {
    expect(looksAutomated({ honeypot: '' })).toBe(true);
  });
  it('laisse passer une personne', () => {
    expect(looksAutomated({ honeypot: '', elapsedMs: 2000 })).toBe(false);
  });
});
