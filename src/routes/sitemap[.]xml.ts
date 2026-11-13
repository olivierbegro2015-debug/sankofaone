import { createFileRoute } from '@tanstack/react-router';
import { buildSitemap } from '@/lib/sitemap';
import { PRIMARY_PUBLIC_URL } from '@/one/publicUrl';

// Public page list for search engines, always on the primary address.
export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: () => new Response(buildSitemap(PRIMARY_PUBLIC_URL), {
        headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' },
      }),
    },
  },
});
