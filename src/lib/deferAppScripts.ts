// Pure rule: in a built HTML page, the application code starts downloading only after the page's first paint.
// Without it, ~450 KB of code competes with the page's styles on slow mobile networks, so the page stays blank longer.
// The same files are still requested, in parallel, right after the first frame; nothing else in the page changes.
const ENTRY = /<script type="module" async="" src="(\/assets\/[^"]+\.js)"><\/script>/;
const PRELOAD = /<link rel="modulepreload" href="(\/assets\/[^"]+\.js)"[^>]*>/g;

export function deferAppScripts(html: string): string {
  const entry = ENTRY.exec(html);
  if (!entry) return html; // development pages or pages without the app code: unchanged
  const src = entry[1]!;
  const preloads = [...html.matchAll(PRELOAD)].map(m => m[1]!).filter(h => h !== src);
  const loader = `<script>(function(){var done=false;function go(){if(done)return;done=true;var d=document;${JSON.stringify(preloads)}.forEach(function(h){var l=d.createElement('link');l.rel='modulepreload';l.href=h;d.head.appendChild(l)});var s=d.createElement('script');s.type='module';s.src=${JSON.stringify(src)};d.body.appendChild(s)}requestAnimationFrame(function(){setTimeout(go,0)});setTimeout(go,1500)})()</script>`;
  return html.replace(PRELOAD, '').replace(entry[0], () => loader);
}
