// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";
import { termPacks } from "./tools/termPacks";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    // No source maps in production: the published site never exposes the original source files.
    build: { sourcemap: false },
    plugins: [
      termPacks(),
      VitePWA({
        strategies: "generateSW",
        registerType: "autoUpdate",
        injectRegister: null,
        manifest: false,
        devOptions: { enabled: false },
        filename: "sw.js",
        workbox: {
          globPatterns: ["**/*.{js,css,woff2,png,jpg,svg,webmanifest}", "offline.html"],
          // Social share images (public/og, one per country) are for link previews only: never downloaded for offline use.
          globIgnores: ["**/og/**", "**/terms-*.js"],
          // V5.4 : supprime les caches des anciennes versions (dont les pages privées mises en cache par la V5.3).
          cleanupOutdatedCaches: true,
          navigateFallback: null,
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          runtimeCaching: [
            // V5.4 : aucune page HTML n'est mise en cache (elles peuvent contenir des données privées). Sans réseau,
            // on affiche l'écran anonyme /offline.html qui ouvre seulement le coffre chiffré.
            // Public pages (allowlist mirrored from src/lib/botAccess.ts, without "/" which depends on the session):
            // a copy fetched WITHOUT cookies (never private) is kept, refreshed at most daily, and shown only when offline.
            {
              urlPattern: ({ request, url }) => request.mode === "navigate" && (/^\/pays\/[a-z]{2}\/?$/i.test(url.pathname) || ["/simulateur", "/pays", "/entreprenant", "/osc", "/partenaires", "/whatsapp", "/mentions-legales", "/confidentialite", "/cgu", "/cgv", "/djeli", "/annuaire", "/olivier-begro", "/guichet-numerique", "/assistant-ia", "/boussole"].includes(url.pathname.replace(/\/$/, ""))),
              handler: async ({ request, url, event }: any) => {
                const key = url.origin + url.pathname.replace(/\/$/, "");
                const cache = await caches.open("public-pages-anon");
                const saved = await cache.match(key);
                const fresh = saved && Date.now() - Number(saved.headers.get("x-sankofa-saved") || 0) < 86400000;
                const refresh = fresh ? Promise.resolve() : fetch(key, { credentials: "omit", cache: "no-store" }).then(async (r) => {
                  if (!r.ok || r.redirected || !(r.headers.get("content-type") || "").includes("text/html")) return;
                  const h = new Headers(r.headers); h.set("x-sankofa-saved", String(Date.now()));
                  await cache.put(key, new Response(await r.blob(), { status: 200, headers: h }));
                }).catch(() => {});
                try { const res = await fetch(request); event?.waitUntil?.(refresh); return res; }
                catch { return saved || (await caches.match("/offline.html", { ignoreSearch: true })) || Response.error(); }
              },
            },
            { urlPattern: ({ request, url }) => request.mode === "navigate" && !url.pathname.startsWith("/~oauth"), handler: "NetworkOnly", options: { precacheFallback: { fallbackURL: "/offline.html" } } },
            { urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/assets/"), handler: "CacheFirst", options: { cacheName: "assets", expiration: { maxEntries: 200 } } },
          ],
        },
      }),
    ],
  },
});
