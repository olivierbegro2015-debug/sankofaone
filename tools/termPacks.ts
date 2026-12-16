// Build plugin: the browser downloads curated interface translations for ONE language only.
// "Pure" term modules (only `addTranslations({...})`, no exports) carry the 4 non-French languages side by side.
// In the browser bundle they become empty modules; their rows are merged into one pack per language
// (assets/terms-<lang>-<hash>.js), loaded in <head> for a non-French page and on demand when the language changes.
// The server bundle keeps the modules unchanged, so server rendering and e-mails are not affected.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';

const LANGS = ['en', 'pt', 'es', 'ar'] as const;
const ROOT = join(process.cwd(), 'src');
const VIRTUAL = 'virtual:term-pack-urls';
// Server only: every pure term module, in the pack's own order, so server rendering resolves L() exactly like the
// browser pack does (same rows, same first-wins precedence). Empty in the browser bundle.
const VIRTUAL_ALL = 'virtual:all-term-modules';

/** Only `import { addTranslations } from '…appI18n'` and one or more addTranslations calls; nothing exported. */
export function isPureTermModule(code: string): boolean {
  const imports = code.match(/^import .*$/gm) ?? [];
  return /\baddTranslations\(/.test(code) && !/^\s*export\b/m.test(code) && imports.length === 1 && /^import \{ addTranslations \} from '(\.\.?\/)+appI18n';$/.test(imports[0] ?? '');
}

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { if (f !== 'test') walk(p, out); }
    else if (/\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && isPureTermModule(readFileSync(p, 'utf8'))) out.push(p);
  }
  return out;
}

type Packs = { files: Set<string>; code: Record<string, string>; name: Record<string, string> };
async function makePacks(): Promise<Packs> {
  const files = walk(ROOT).sort();
  const entry = files.map(f => `import ${JSON.stringify('./' + relative(ROOT, f).replace(/\\/g, '/'))};`).join('\n');
  const out = await build({
    stdin: { contents: entry, resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'iife', platform: 'neutral', logLevel: 'silent',
    plugins: [{ name: 'stub-i18n', setup(b) {
      b.onResolve({ filter: /appI18n$/ }, () => ({ path: 'stub', namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export function addTranslations(rows){ for (const k in rows) if (!(k in globalThis.__ROWS)) globalThis.__ROWS[k] = rows[k]; }', loader: 'js' }));
    } }],
  });
  const g = globalThis as unknown as { __ROWS: Record<string, string[]> };
  g.__ROWS = {};
  new Function(out.outputFiles[0]!.text)();
  const rows = g.__ROWS;
  const code: Record<string, string> = {}, name: Record<string, string> = {};
  LANGS.forEach((lang, i) => {
    const t: Record<string, string> = {};
    for (const [fr, v] of Object.entries(rows)) if (v[i]) t[fr] = v[i]!;
    const js = `(self.__SK_TERMS=self.__SK_TERMS||{})[${JSON.stringify(lang)}]=${JSON.stringify(t)};`;
    code[lang] = js;
    name[lang] = `terms-${lang}-${createHash('sha256').update(js).digest('hex').slice(0, 10)}.js`;
  });
  return { files: new Set(files), code, name };
}

export function termPacks(): Plugin {
  let packs: Promise<Packs> | null = null;
  let dev = false;
  const get = () => (packs ??= makePacks());
  return {
    name: 'sankofa-term-packs',
    enforce: 'pre',
    configResolved(c) { dev = c.command === 'serve'; },
    resolveId(id) { return id === VIRTUAL ? '\0' + VIRTUAL : id === VIRTUAL_ALL ? '\0' + VIRTUAL_ALL : null; },
    async load(id, opts) {
      if (id === '\0' + VIRTUAL_ALL) {
        const server = opts?.ssr || (this.environment ? this.environment.config.consumer !== 'client' : false);
        if (!server) return 'export {};';
        return [...(await get()).files].sort().map(f => `import ${JSON.stringify(f)};`).join('\n') + '\nexport {};';
      }
      if (id !== '\0' + VIRTUAL) return null;
      const p = await get();
      const urls = Object.fromEntries(LANGS.map(l => [l, dev ? `/@term-pack/${l}.js` : `/assets/${p.name[l]}`]));
      return `export default ${JSON.stringify(urls)};`;
    },
    async transform(code, id, opts) {
      const server = opts?.ssr || (this.environment ? this.environment.config.consumer !== 'client' : false);
      if (server || !/\.tsx?$/.test(id.split('?')[0] ?? '')) return null;
      const file = id.split('?')[0]!;
      if (!(await get()).files.has(file) && !(dev && isPureTermModule(code))) return null;
      return { code: 'export {};', map: null };
    },
    async generateBundle(_o, bundle) {
      void bundle;
      if (this.environment && this.environment.config.consumer !== 'client') return;
      const p = await get();
      for (const l of LANGS) this.emitFile({ type: 'asset', fileName: `assets/${p.name[l]}`, source: p.code[l] ?? '' });
    },
    configureServer(server) {
      // Dev: packs are rebuilt when a term file changes.
      for (const ev of ['change', 'add'] as const) server.watcher.on(ev, f => { if (f.startsWith(ROOT) && /Terms?\.ts$|[sS]trings\.ts$/.test(f)) packs = null; });
      server.middlewares.use(async (req, res, next) => {
        const m = /^\/@term-pack\/(en|pt|es|ar)\.js/.exec(req.url ?? '');
        if (!m) return next();
        const p = await get();
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
        res.end(p.code[m[1]!]);
      });
    },
  };
}
