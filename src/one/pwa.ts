import { listenForInstallOffer } from './installApp';
// Seul point d'enregistrement du service worker (mode hors ligne de l'application publiée).
export async function registerOfflineApp() {
  listenForInstallOffer(); // keep the browser's install offer for « Installer l’appli »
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
  await navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  // V5.4 : l'ancien cache « pages » (V5.3) pouvait contenir des pages privées en clair.
  if ('caches' in window) await caches.delete('pages').catch(() => false);
}
