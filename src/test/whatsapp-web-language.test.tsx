import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
vi.mock('@/one/visitorPrefs', () => ({ useVisitorPrefs: () => ({ country: 'SN', lang: 'fr' }), writeVisitorPrefs: vi.fn() }));
import { useUiLang } from '@/one/useUiLang';
beforeEach(() => { localStorage.clear(); });
describe('WhatsApp → Web : langue choisie', () => {
  it('garde le Sénégal et mémorise EN sans empêcher un changement manuel ensuite', () => {
    const hook = renderHook(() => useUiLang(undefined, 'SN', 'en'));
    expect(hook.result.current.lang).toBe('en');
    expect(JSON.parse(localStorage.getItem('sankofa-lang-by-country') ?? '{}')).toMatchObject({ SN: 'en' });
    act(() => hook.result.current.setLang('pt'));
    expect(hook.result.current.lang).toBe('pt');
    expect(JSON.parse(localStorage.getItem('sankofa-lang-by-country') ?? '{}')).toMatchObject({ SN: 'pt' });
  });
});