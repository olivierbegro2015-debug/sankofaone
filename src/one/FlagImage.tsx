import { useEffect, useState } from 'react';
import { INLINE_FLAGS } from './flagsInline';

// Flags of the 54 platform countries are embedded (flagsInline.ts, ~7 KB compressed) and show instantly, with no
// network request and offline too. Other countries' flags (residence pickers) come from one separate chunk
// (flagsWorld.ts) loaded once, the first time such a flag is shown, instead of one download per flag.
const uris = new Map<string, string>();
const toUri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
let world: Record<string, string> | null = null;
let loading: Promise<Record<string, string>> | null = null;
const loadWorld = () => (loading ??= import('./flagsWorld').then(m => (world = m.WORLD_FLAGS)));

/** Data URI of a flag when it is available now (platform countries, or other countries once loaded). */
export const flagSrc = (code: string): string | null => {
  const svg = INLINE_FLAGS[code] ?? world?.[code];
  if (!svg) return null;
  let uri = uris.get(code);
  if (!uri) { uri = toUri(svg); uris.set(code, uri); }
  return uri;
};

export function FlagImage({ code, className }: { code: string; className?: string | undefined; eager?: boolean | undefined }) {
  const c = /^[A-Z]{2}$/.test(code) ? code : '';
  const [, setLoaded] = useState(0);
  const src = c ? flagSrc(c) : null;
  useEffect(() => { if (c && !src) void loadWorld().then(() => setLoaded(n => n + 1)).catch(() => {}); }, [c, src]);
  return <span className={className} aria-hidden>
    {src ? <img src={src} alt="" width={30} height={20} decoding="sync" draggable={false} /> : null}
  </span>;
}
