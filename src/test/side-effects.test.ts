import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';

// The production build drops modules imported only for their side effects unless package.json lists them.
const globs: string[] = JSON.parse(readFileSync('package.json', 'utf8')).sideEffects;
const toRe = (g: string) => new RegExp(`(^|/)${g.replace(/^\*\*\//, '').replace(/[.]/g, '\\.').replace(/\*/g, '[^/]*')}$`);
const listed = (file: string) => globs.some(g => toRe(g).test(file));
function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) { if (f !== 'test' && f !== 'generated') walk(p, out); } else if (/\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith('.d.ts')) out.push(p); }
  return out;
}
const resolveImport = (from: string, spec: string) => {
  const base = spec.startsWith('@/') ? resolve('src', spec.slice(2)) : resolve(dirname(from), spec);
  return ['.ts', '.tsx', '/index.ts'].map(e => base + e).find(p => { try { return statSync(p).isFile(); } catch { return false; } }) ?? base;
};

describe('side-effect-only imports survive the production build', () => {
  it('keeps package.json sideEffects as a list, not false', () => { expect(Array.isArray(globs)).toBe(true); });
  it('lists every module imported only for its side effects (translations…)', () => {
    const missing: string[] = [];
    for (const file of walk('src')) {
      for (const m of readFileSync(file, 'utf8').matchAll(/^import ['"]([^'"]+)['"];?$/gm)) {
        const spec = m[1]!;
        if (!spec.startsWith('.') && !spec.startsWith('@/')) continue;
        const target = resolveImport(file, spec).replace(/\\/g, '/');
        if (!listed(target)) missing.push(`${file} → ${spec}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
