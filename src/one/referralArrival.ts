// Remember only the public referral code; importing this helper must not load account tools.
export const REFERRAL_STORAGE_KEY = 'sankofa-parrain';
export function rememberReferralFromUrl() {
  if (typeof window === 'undefined') return;
  const code = new URLSearchParams(window.location.search).get('parrain');
  if (code) localStorage.setItem(REFERRAL_STORAGE_KEY, code.slice(0, 20));
}