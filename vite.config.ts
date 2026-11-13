// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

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
      VitePWA({
        strategies: "generateSW",
        registerType: "autoUpdate",
        injectRegister: null,
        manifest: false,
        devOptions: { enabled: false },
        filename: "sw.js",
        workbox: {
          globPatterns: ["**/*.{js,css,woff2,png,jpg,svg,webmanifest,html}"],
          navigateFallback: null,
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          runtimeCaching: [
            // Cache only static public country/information HTML. Never cache private SSR or auth navigations.
            {
              urlPattern: ({ request, url }) => request.mode === "navigate" &&
                url.origin === self.location.origin &&
                (/^\\/pays\\/[a-z]{2}\\/?$/i.test(url.pathname) ||
                  ["/cgu", "/cgv", "/mentions-legales", "/confidentialite"].includes(url.pathname)),
              handler: "NetworkFirst",
              options: {
                cacheName: "public-pages-v54",
                networkTimeoutSeconds: 2,
                plugins: [{
                  cacheWillUpdate: async ({ response }) => response.status === 200 &&
                    !response.headers.has("set-cookie") &&
                    !/private|no-store/i.test(response.headers.get("cache-control") || "") ? response : null,
                  handlerDidError: async () => (await caches.open("sankofa-offline-fallback-v54").then(c => c.match("/offline.html"))) ?? Response.error(),
                }],
              },
            },
            // All other navigations: network only. The fallback is a standalone opt-in encrypted local vault.
            {
              urlPattern: ({ request }) => request.mode === "navigate",
              handler: "NetworkOnly",
              options: { plugins: [{
                handlerDidError: async () => (await caches.open("sankofa-offline-fallback-v54").then(c => c.match("/offline.html"))) ?? Response.error(),
              }] },
            },
            // Only immutable public built assets, no API / auth / document bytes / server functions.
            {
              urlPattern: ({ url, sameOrigin }) => sameOrigin &&
                (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/__l5e/assets-v1/")),
              handler: "CacheFirst",
              options: { cacheName: "public-assets-v54", expiration: { maxEntries: 200 } },
            },
          ],
        },
      }),
    ],
  },
});
