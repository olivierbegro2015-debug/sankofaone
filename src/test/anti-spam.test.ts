import { afterEach, describe, expect, it, vi } from 'vitest';
import { looksAutomated, MIN_FILL_MS, waitForMinimumFillTime } from '@/one/antiSpam';

afterEach(() => vi.useRealTimers());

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
  it.each(['otp', 'reset', 'signup'])('retient puis exécute un envoi rapide %s après 2 secondes', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const send = vi.fn();
    const pending = waitForMinimumFillTime(Date.now()).then(send);
    await vi.advanceTimersByTimeAsync(1999);
    expect(send).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('attend seulement la durée restante après remplissage automatique', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const send = vi.fn();
    const pending = waitForMinimumFillTime(8500).then(send);
    await vi.advanceTimersByTimeAsync(499);
    expect(send).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('ne retarde pas un formulaire ouvert depuis au moins 2 secondes', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    await waitForMinimumFillTime(8000);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('garde la durée minimale même sans date de début', async () => {
    vi.useFakeTimers();
    const send = vi.fn();
    const pending = waitForMinimumFillTime(null).then(send);
    await vi.advanceTimersByTimeAsync(1999);
    expect(send).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(send).toHaveBeenCalledTimes(1);
  });
});
