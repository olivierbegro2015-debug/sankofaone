import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
vi.mock('@/one/visitorPrefs', () => ({ useVisitorPrefs: () => ({ country: 'SN', lang: 'fr' }), writeVisitorPrefs: vi.fn() }));
import { useUiLang } from '@/one/useUiLang';
import { resetLangPick } from '@/one/appI18n';
beforeEach(() => { localStorage.clear(); resetLangPick(); });
describe('WhatsApp → Web : langue choisie', () => {
  it('affiche EN depuis le lien sans le mémoriser, puis garde le changement manuel', () => {
    const hook = renderHook(() => useUiLang(undefined, 'SN', 'en'));
    expect(hook.result.current.lang).toBe('en');
    expect(JSON.parse(localStorage.getItem('sankofa-lang-by-country') ?? '{}')['SN']).toBeUndefined();
    act(() => hook.result.current.setLang('pt'));
    expect(hook.result.current.lang).toBe('pt');
    expect(JSON.parse(localStorage.getItem('sankofa-lang-by-country') ?? '{}')).toMatchObject({ SN: 'pt' });
  });
  it('le Maroc s’ouvre en arabe même après une langue globale française', () => {
    localStorage.setItem('sankofa-lang', 'fr');
    const hook = renderHook(() => useUiLang(undefined, 'MA'));
    expect(hook.result.current.lang).toBe('ar');
  });
  it('un lien français au Maroc ne transforme pas le français en choix permanent', () => {
    const hook = renderHook(({ requested }: { requested: 'fr' | undefined }) => useUiLang(undefined, 'MA', requested), { initialProps: { requested: 'fr' as 'fr' | undefined } });
    expect(hook.result.current.lang).toBe('ar');
    expect(JSON.parse(localStorage.getItem('sankofa-lang-by-country') ?? '{}')['MA']).toBeUndefined();
    hook.rerender({ requested: undefined }); expect(hook.result.current.lang).toBe('ar');
  });
  it('une langue choisie volontairement pour le Maroc reste prioritaire', () => {
    localStorage.setItem('sankofa-lang-by-country', JSON.stringify({ MA: 'fr', SN: 'en' }));
    const hook = renderHook(() => useUiLang(undefined, 'MA'));
    expect(hook.result.current.lang).toBe('fr');
    act(() => hook.result.current.setLang('ar'));
    expect(JSON.parse(localStorage.getItem('sankofa-lang-by-country') ?? '{}')).toEqual({ MA: 'ar', SN: 'en' });
  });
});