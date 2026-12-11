import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";
import { publicCacheControl } from "./lib/publicCache";

import { renderErrorPage } from "./lib/error-page";
import { botAccess } from "./lib/botAccess";
import { homeRedirectTarget } from "./lib/homeRedirect";
import { httpsRedirectTarget } from "./lib/httpsRedirect";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  if (new URL(request.url).pathname.startsWith("/lovable/")) return next();
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Anti-copy and hardening headers on every response; bot rules live in the pure botAccess() (src/lib/botAccess.ts):
// training crawlers and site copiers get 403, ChatGPT-User / OAI-SearchBot may only read the listed public pages.
const securityMiddleware = createMiddleware().server(async ({ next, request }) => {
  const url = new URL(request.url);
  if (url.pathname.startsWith("/lovable/")) return next();
  if (botAccess(request.headers.get("user-agent"), request.method, url.pathname) === "deny") return new Response("Accès refusé.", { status: 403 }) as never;
  // Plain http on a SANKOFA ONE address: same page over https (the hosting does it first; this is the app's own guard).
  const secure = httpsRedirectTarget(request.url, request.headers.get("x-forwarded-proto"));
  if (secure) return new Response(null, { status: 301, headers: { Location: secure, "Strict-Transport-Security": "max-age=31536000; includeSubDomains" } }) as never;
  const result = await next();
  const res = (result as { response?: Response }).response ?? (result as unknown as Response);
  if (res instanceof Response) {
    const h = res.headers;
    try {
      h.set("X-Content-Type-Options", "nosniff");
      h.set("Referrer-Policy", "strict-origin-when-cross-origin");
      h.set("Permissions-Policy", "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=()");
      h.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
      h.set("X-Robots-Tag", "noai, noimageai");
      h.set("X-Permitted-Cross-Domain-Policies", "none");
      const cache = publicCacheControl({ method: request.method, path: url.pathname, search: url.search, authenticated: request.headers.has("authorization") || request.headers.has("x-lovable-identity-token"), cookie: request.headers.get("cookie"), saveData: request.headers.get("save-data"), status: res.status, contentType: h.get("content-type"), setsCookie: h.has("set-cookie") });
      if (/^text\/html/i.test(h.get("content-type") ?? "")) {
        h.set("Cache-Control", cache ?? "private, no-store");
        const vary = new Set((h.get("Vary") ?? "").split(",").map(v => v.trim()).filter(Boolean));
        for (const name of ["Cookie", "Save-Data", "Authorization", "X-Lovable-Identity-Token", "Accept-Language", "CF-IPCountry"]) vary.add(name);
        h.set("Vary", [...vary].join(", "));
      }
      h.set("Content-Security-Policy", "frame-ancestors 'self' https://*.lovable.app https://*.lovable.dev https://lovable.dev; object-src 'none'; base-uri 'self'; upgrade-insecure-requests");
    } catch { /* immutable headers on some responses */ }
  }
  return result;
});

// Anonymous visitors of "/" go straight to their country page with one fast redirect, instead of loading
// the app shell first. Signed-in browsers carry the sk_auth hint cookie (set by src/one/fastStart.ts).
const homeRedirectMiddleware = createMiddleware().server(async ({ next, request }) => {
  if (new URL(request.url).pathname.startsWith("/lovable/")) return next();
  const req = request as Request & { cf?: { country?: string } };
  const target = homeRedirectTarget({
    method: request.method, url: request.url, cookie: request.headers.get("cookie"),
    secFetchDest: request.headers.get("sec-fetch-dest"), accept: request.headers.get("accept"), userAgent: request.headers.get("user-agent"),
    country: request.headers.get("cf-ipcountry") || req.cf?.country || null,
  });
  if (!target) return next();
  return new Response(null, {
    status: 302,
    headers: {
      Location: target, "Cache-Control": "no-store", Vary: "Cookie",
      "Set-Cookie": "sk_home=1; Path=/; Max-Age=60; SameSite=Lax; Secure",
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains", "X-Content-Type-Options": "nosniff",
    },
  }) as never;
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware, securityMiddleware, homeRedirectMiddleware, csrfMiddleware],
}));
