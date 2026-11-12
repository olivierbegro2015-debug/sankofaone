import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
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

// Anti-copy and hardening headers on every response; known AI crawlers and site copiers get 403.
const BLOCKED_AGENTS = /(GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-Web|anthropic-ai|PerplexityBot|CCBot|Bytespider|Meta-ExternalAgent|Amazonbot|cohere-ai|Diffbot|ImagesiftBot|HTTrack|Wget|scrapy|python-requests)/i;
const securityMiddleware = createMiddleware().server(async ({ next, request }) => {
  if (new URL(request.url).pathname.startsWith("/lovable/")) return next();
  const ua = request.headers.get("user-agent") ?? "";
  const path = new URL(request.url).pathname;
  if (BLOCKED_AGENTS.test(ua) && path !== "/robots.txt") return new Response("Accès refusé.", { status: 403 }) as never;
  const result = await next();
  const res = (result as { response?: Response }).response ?? (result as unknown as Response);
  if (res instanceof Response) {
    const h = res.headers;
    try {
      h.set("X-Content-Type-Options", "nosniff");
      h.set("Referrer-Policy", "strict-origin-when-cross-origin");
      h.set("Permissions-Policy", "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), interest-cohort=()");
      h.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
      h.set("X-Robots-Tag", "noai, noimageai");
      h.set("X-Permitted-Cross-Domain-Policies", "none");
      h.set("Content-Security-Policy", "frame-ancestors 'self' https://*.lovable.app https://*.lovable.dev https://lovable.dev; object-src 'none'; base-uri 'self'");
    } catch { /* immutable headers on some responses */ }
  }
  return result;
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware, securityMiddleware, csrfMiddleware],
}));
