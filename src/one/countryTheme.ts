// Browser-safe interface colours derived from each country's flag (src/one/flags.ts).
// Presentation only: the chosen country re-colours accents, buttons, the top band and the pattern stripe.
import { FLAG_COLORS } from './flags';

const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
/** WCAG relative luminance of a #RRGGBB colour. */
export function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** Flag colours usable as accents: neither near-white nor near-black. */
export function vividFlagColors(code: string): string[] {
  const cols = FLAG_COLORS[code] ?? FLAG_COLORS['CI']!;
  const vivid = cols.filter(c => { const l = luminance(c); return l > 0.012 && l < 0.8; });
  return [...new Set(vivid.length ? vivid : cols)];
}

/** Light colours (yellow, light blue…) are darkened so white text on buttons stays readable. */
const readable = (hex: string) => luminance(hex) > 0.18 ? `color-mix(in oklch, ${hex} ${luminance(hex) > 0.45 ? 62 : 86}%, black)` : hex;

/** Côte d'Ivoire: the flag orange replaces the dark brown band, hero and audience band; hero buttons turn white for contrast. */
const IVORIAN_ORANGE: Record<string, string> = {
  '--c5-top': 'color-mix(in oklch, #F77F00 84%, black)',
  '--c5-gold': 'oklch(0.95 0.08 92)',
  '--c5-hero-cta': 'linear-gradient(95deg, #ffffff, oklch(0.96 0.03 80))',
  // Soft orange tints read as pink: use warm ivory and a light flag-green glow instead.
  '--c5-soft': 'oklch(0.97 0.03 88)',
  '--c5-glow': 'color-mix(in oklch, #009E60 9%, white)',
  '--tone-orange-bg': 'oklch(0.97 0.03 88)',
  '--c5-hero-cta-ink': 'color-mix(in oklch, #F77F00 70%, black)',
};

export function countryTheme(code: string): Record<string, string> {
  const all = FLAG_COLORS[code] ?? FLAG_COLORS['CI']!;
  const vivid = vividFlagColors(code);
  const main = vivid[0]!;
  const second = vivid.find(c => c !== main) ?? main;
  const accent = readable(main);
  const a2 = readable(second);
  const stripes = all.map((c, i) => `${c} ${i * 22}px ${(i + 1) * 22 - 4}px, var(--c5-top) ${(i + 1) * 22 - 4}px ${(i + 1) * 22}px`).join(', ');
  return {
    '--c5-accent': accent,
    '--c5-a2': a2,
    '--c5-cta': `linear-gradient(95deg, ${accent}, color-mix(in oklch, ${accent} 76%, black))`,
    '--c5-soft': `color-mix(in oklch, ${main} 11%, white)`,
    '--c5-glow': `color-mix(in oklch, ${second} 13%, white)`,
    '--c5-top': `color-mix(in oklch, ${main} 26%, oklch(0.16 0 0))`,
    '--c5-pattern': `repeating-linear-gradient(90deg, ${stripes})`,
    '--tone-orange': accent,
    '--tone-orange-bg': `color-mix(in oklch, ${main} 12%, white)`,
    ...(code === 'CI' ? IVORIAN_ORANGE : {}),
  };
}
