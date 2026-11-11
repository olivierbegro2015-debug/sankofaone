import { createFileRoute } from '@tanstack/react-router';

// Sankofa One public API for partner applications. Authentication (API key), scopes and owner grants are checked
// inside createPublicApi; /health and /openapi.json are the only unauthenticated endpoints.
async function serve(request: Request) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { createPublicApi } = await import('@/one/openApi.server');
  const { publicBaseUrl } = await import('@/one/publicUrl');
  return createPublicApi(supabaseAdmin, publicBaseUrl())(request);
}

export const Route = createFileRoute('/api/public/v1/$')({
  server: {
    handlers: {
      GET: ({ request }) => serve(request),
      POST: ({ request }) => serve(request),
      DELETE: ({ request }) => serve(request),
      OPTIONS: ({ request }) => serve(request),
    },
  },
});
