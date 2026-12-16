// First import: on the server, every curated translation row is loaded before any page module, in the same order as
// the browser's language pack, so the first render of a non-French page matches what the browser hydrates.
import 'virtual:all-term-modules';
import { lastCountryHome } from "@/one/countryChoice";
import { BackButton } from '@/one/BackButton';
import { canonicalUrl } from "@/lib/seo";
import { setAppLang, L, setTermPackUrls, termPackReady, whenLangReady } from '@/one/appI18n';
import termPackUrls from 'virtual:term-pack-urls';

setTermPackUrls(termPackUrls);
import { useUiLang } from '@/one/useUiLang';
import { officialUiLang } from '@/one/i18n';
import { TR_WAIT_ATTR, TR_WAIT_SCRIPT, useDomTranslation, waitsForDomTranslation } from '@/one/domTranslate';
import { readVisitorPrefs, useVisitorPrefs } from '@/one/visitorPrefs';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { loadArabicFontWhenNeeded, syncHomeHint } from "@/one/fastStart";
import { DATA_SAVER_ATTR, DATA_SAVER_EVENT, isDataSaverOn, readDataSaver, watchConnection, type DataSaverState } from "@/one/dataSaver";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { CONSENT_DEFAULTS_SCRIPT } from "../lib/consentDefaults";
import { NotFoundPage } from '@/one/NotFoundPage';
import { CookieConsent } from '@/one/CookieConsent';
import { BRAND_FONT_CSS as FONT_CSS, BRAND_FONT_LOADER as FONT_LOADER } from '@/one/fontLoading';

function NotFoundComponent() {
  const { lang } = useUiLang();
  useDomTranslation(lang);
  return <NotFoundPage />;
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const { lang } = useUiLang();
  useDomTranslation(lang);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {L('Cette page ne s’est pas chargée')}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {L('Un problème est survenu de notre côté. Tu peux réessayer ou revenir à l’accueil.')}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {L('Réessayer')}
          </button>
          <a
            href="/"
            onClick={(e) => { const h = lastCountryHome(); if (h !== "/") { e.preventDefault(); window.location.href = h; } }}
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {L('Retour à l’accueil')}
          </a>
        </div>
      </div>
    </div>
  );
}

function canonicalLinks(pathname: string) {
  const href = canonicalUrl(pathname);
  return href ? [{ rel: "canonical", href }] : [];
}

// A slow font must not replace already-painted text and move the page under the user's finger.

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Last country/language of the visitor (cookie), so pages without a country in the address render in that language at once.
  beforeLoad: async () => {
    const [visitor, lite] = await Promise.all([readVisitorPrefs(), readDataSaver()]);
    return { visitor, lite };
  },
  head: ({ matches }) => ({
    // First script of the page: Google Consent Mode defaults, before any measurement (cookie banner).
    scripts: [{ children: CONSENT_DEFAULTS_SCRIPT }],
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      // Google Search Console ownership (www.sankofaone.com, Olivier BEGRO account).
      { name: "google-site-verification", content: "-YWf8HMcTO3ptP4FEPiCeh9Bkr0wv4tKZYHcY-4GQjc" },
      { title: "SANKOFA ONE" },
      { name: "description", content: "SANKOFA ONE par Legalis Africa" },
      
      { property: "og:title", content: "SANKOFA ONE" },
      { property: "og:description", content: "SANKOFA ONE par Legalis Africa" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#0f1d3d" },
      // Installed from the iPhone home screen: opens full screen with its own name, like the Android app.
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "SANKOFA ONE" },
      
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      // Montserrat is preloaded and applied by FONT_LOADER, so it never blocks the first paint (system font until it arrives).
      { rel: "preload", as: "style", href: FONT_CSS },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      // One address per public page for Google (primary domain, lowercase country); none on private pages.
      ...canonicalLinks(matches[matches.length - 1]?.pathname ?? "/"),
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

/**
 * Language a page is sent in: the country in the address (/pays/xx, ?pays=, ?country=) in the visitor's language for it
 * (cookie) or its official language; without a country, the language of the visitor's last country page; else French.
 */
function usePageLang() {
  const visitor = useVisitorPrefs();
  const urlCountry = useLocation({ select: l => { const q = l.search as Record<string, unknown>; const c = /^\/pays\/([a-z]{2})(?:\/|$)/i.exec(l.pathname)?.[1] ?? q['pays'] ?? q['country']; return typeof c === 'string' && /^[a-z]{2}$/i.test(c) ? c.toUpperCase() : undefined; } });
  return urlCountry ? (visitor.country === urlCountry && visitor.lang ? visitor.lang : officialUiLang(urlCountry)) : visitor.lang ?? 'fr';
}

function RootShell({ children }: { children: ReactNode }) {
  // Country page (/pays/xx) or ?pays= / ?country=: the page is sent with that country's official language and direction.
  const lang = usePageLang();
  const path = useLocation({ select: l => l.pathname });
  const wait = lang !== 'fr' && waitsForDomTranslation(path);
  // Data saver decided on the server (cookie or Save-Data header) so the first page is already light.
  const lite = (useRouter().state.matches[0]?.context as { lite?: DataSaverState } | undefined)?.lite?.active;
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const flags: Record<string, string> = {};
  if (wait) flags[TR_WAIT_ATTR] = '';
  if (lite) flags[DATA_SAVER_ATTR] = '';
  return (
    <html lang={lang} dir={dir} suppressHydrationWarning {...flags}>
      <head>
        {wait && <script dangerouslySetInnerHTML={{ __html: TR_WAIT_SCRIPT }} />}
        {/* Curated translations of this page's language only; French pages download none. */}
        {lang !== 'fr' && <script src={termPackUrls[lang]} />}
        <script dangerouslySetInnerHTML={{ __html: FONT_LOADER }} />
        <noscript><link rel="stylesheet" href={FONT_CSS} /></noscript>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => { loadArabicFontWhenNeeded(); syncHomeHint(); }, []);
  // Data saver: no preloading on hover, no page transition animation, fewer automatic refreshes.
  useEffect(() => {
    const sync = () => {
      const lite = isDataSaverOn();
      router.update({ ...router.options, defaultPreload: lite ? false : 'intent', defaultViewTransition: !lite });
      queryClient.setDefaultOptions({ queries: { ...queryClient.getDefaultOptions().queries, staleTime: lite ? 300_000 : 30_000 } });
    };
    const stop = watchConnection();
    sync(); addEventListener(DATA_SAVER_EVENT, sync);
    return () => { stop(); removeEventListener(DATA_SAVER_EVENT, sync); };
  }, [router, queryClient]);
  // Same safety net after in-app navigation: content hidden while translating is always shown again.
  const path = useLocation({ select: l => l.pathname });
  useEffect(() => { const t = setTimeout(() => document.documentElement.removeAttribute(TR_WAIT_ATTR), 2500); return () => clearTimeout(t); }, [path]);
  // The interface language is module state: every server render starts in this page's language (never a previous
  // visitor's), and the browser's first render uses the same one so texts appear directly in that language.
  const pageLang = usePageLang();
  const first = useRef(true);
  if (typeof window === 'undefined' || first.current) { setAppLang(pageLang); first.current = false; }
  // Navigating to a country page in another language: fetch that language's pack, then let texts re-render.
  useEffect(() => { if (!termPackReady(pageLang)) whenLangReady(pageLang, () => dispatchEvent(new CustomEvent('sankofa-lang-change', { detail: pageLang }))); }, [pageLang]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <BackButton />
      <CookieConsent />
    </QueryClientProvider>
  );
}
