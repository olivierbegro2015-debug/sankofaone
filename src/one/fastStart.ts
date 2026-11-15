// Browser-only helpers for a fast first visit. Called from the root component's effect.

const AR_FONT = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700&display=swap';

/** The Arabic font (≈170 KB) is downloaded only when an Arabic / right-to-left screen is actually shown. */
export function loadArabicFontWhenNeeded(): void {
  if (typeof document === 'undefined') return;
  const needed = () => document.documentElement.lang.startsWith('ar') || document.documentElement.dir === 'rtl' || Boolean(document.querySelector('[dir="rtl"],[lang^="ar"]'));
  const load = () => {
    if (document.documentElement.hasAttribute('data-lite')) return; // data saver: system Arabic font
    if (document.querySelector(`link[href="${AR_FONT}"]`)) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = AR_FONT; document.head.appendChild(l);
  };
  if (needed()) { load(); return; }
  const mo = new MutationObserver(() => { if (needed()) { load(); mo.disconnect(); } });
  mo.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['lang', 'dir'] });
}

/** Cookie name read by the server: "1" means this browser holds a Sankofa One session (no personal data). */
export const HOME_HINT_COOKIE = 'sk_auth';
/** Short-lived marker set by the server when it sent "/" straight to a country page. */
export const HOME_REDIRECT_COOKIE = 'sk_home';

const hasSession = () => { try { for (let i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token$/.test(localStorage.key(i) ?? '')) return true; } catch { /* storage blocked */ } return false; };
const setCookie = (v: string, maxAge: number) => { document.cookie = `${HOME_HINT_COOKIE}=${v}; Path=/; Max-Age=${maxAge}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; };

/** Keeps the session hint in sync so the server can send anonymous visitors of "/" straight to their country page. */
export function syncHomeHint(): void {
  if (typeof document === 'undefined') return;
  const apply = () => { if (hasSession()) setCookie('1', 31536000); else if (document.cookie.includes(`${HOME_HINT_COOKIE}=`)) setCookie('', 0); };
  apply();
  // A signed-in browser from before the hint existed: if the server redirected it away from "/", go back once.
  if (document.cookie.includes(`${HOME_REDIRECT_COOKIE}=1`)) {
    document.cookie = `${HOME_REDIRECT_COOKIE}=; Path=/; Max-Age=0`;
    if (hasSession() && location.pathname.startsWith('/pays/') && window.top === window) { location.replace('/'); return; }
  }
  addEventListener('pagehide', apply);
  addEventListener('storage', apply);
}
