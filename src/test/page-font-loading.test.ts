import { afterEach, expect, it, vi } from 'vitest';
import { BRAND_FONT_CSS, BRAND_FONT_LOADER } from '@/one/fontLoading';
import { rememberReferralFromUrl, REFERRAL_STORAGE_KEY } from '@/one/referralArrival';

afterEach(() => { document.head.innerHTML = ''; localStorage.clear(); vi.restoreAllMocks(); });
it('une police distante lente ne bloque pas le premier affichage et s’active seulement une fois chargée', () => {
  Function(BRAND_FONT_LOADER)();
  const link = document.head.querySelector('link');
  expect(link?.href).toBe(BRAND_FONT_CSS);
  expect(link?.media).toBe('print');
  link?.dispatchEvent(new Event('load'));
  expect(link?.media).toBe('all');
  Function(BRAND_FONT_LOADER)();
  expect(document.head.querySelectorAll('link')).toHaveLength(1);
});
it('un échec de police conserve le chargement non bloquant', () => {
  Function(BRAND_FONT_LOADER)();
  const link = document.head.querySelector('link');
  link?.dispatchEvent(new Event('error'));
  expect(link?.media).toBe('print');
});
it('le lien de parrainage est conservé sans ouvrir les outils du compte', () => {
  history.replaceState(null, '', '/?parrain=CODE-ESSAI');
  rememberReferralFromUrl();
  expect(localStorage.getItem(REFERRAL_STORAGE_KEY)).toBe('CODE-ESSAI');
  history.replaceState(null, '', '/');
});