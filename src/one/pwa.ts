// Seul point d'enregistrement du service worker (mode hors ligne de l'application publiée).
export async function registerOfflineApp() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const host = window.location.hostname.toLowerCase();
  const first = host.split('.')[0] ?? '';
  const preview =
    !import.meta.env.PROD ||
    window.self !== window.top ||
    (/\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host) && (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first) || /^project--.+-dev$/.test(first))) ||
    host === 'lovableproject.com' || host.endsWith('.lovableproject.com') ||
    host === 'lovableproject-dev.com' || host.endsWith('.lovableproject-dev.com') ||
    host === 'beta.lovable.dev' || host.endsWith('.beta.lovable.dev') ||
    new URLSearchParams(window.location.search).get('sw') === 'off';
  if (preview) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.filter(r => r.active?.scriptURL.endsWith('/sw.js')).map(r => r.unregister()));
    return;
  }
  try {
    await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    // Explicitly prewarm a PUBLIC, anonymous offline shell only (never private HTML).
    // This CacheStorage item is used exclusively if a navigation has no network.
    const page = await fetch('/offline.html', { cache: 'reload', credentials: 'omit' });
    if (page.ok && page.headers.get('content-type')?.includes('text/html')) {
      const cache = await caches.open('sankofa-offline-fallback-v54');
      await cache.put('/offline.html', page.clone());
    }
  } catch { /* PWA install is optional and must not block the online application. */ }
}
