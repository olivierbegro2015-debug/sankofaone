// National flags served as small static SVG files (public/flags/XX.svg) instead of JavaScript: keeps every page's
// code light; images are cached by the browser and loaded only when shown.
export function FlagImage({ code, className, eager }: { code: string; className?: string | undefined; eager?: boolean | undefined }) {
  const c = /^[A-Z]{2}$/.test(code) ? code : '';
  return <span className={className} aria-hidden>
    {c ? <img src={`/flags/${c}.svg`} alt="" width={30} height={20} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} /> : null}
  </span>;
}
