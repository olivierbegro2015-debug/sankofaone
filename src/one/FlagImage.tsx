import { INLINE_FLAGS } from './flagsInline';

// Flags of the 54 platform countries are embedded (flagsInline.ts, ~7 KB compressed) and show instantly, with no
// network request and offline too. Other countries' flags (residence pickers) stay small static SVG files in
// public/flags/, loaded only when shown.
const uris = new Map<string, string>();
export const flagSrc = (code: string) => {
  const svg = INLINE_FLAGS[code];
  if (!svg) return `/flags/${code}.svg`;
  let uri = uris.get(code);
  if (!uri) { uri = `data:image/svg+xml,${encodeURIComponent(svg)}`; uris.set(code, uri); }
  return uri;
};

export function FlagImage({ code, className, eager }: { code: string; className?: string | undefined; eager?: boolean | undefined }) {
  const c = /^[A-Z]{2}$/.test(code) ? code : '';
  const inline = Boolean(c && INLINE_FLAGS[c]);
  return <span className={className} aria-hidden>
    {c ? <img src={flagSrc(c)} alt="" width={30} height={20} loading={eager || inline ? 'eager' : 'lazy'} decoding={inline ? 'sync' : 'async'} draggable={false} /> : null}
  </span>;
}
