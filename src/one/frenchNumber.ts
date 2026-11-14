// Montants en toutes lettres (français), pour les actes qui exigent « le montant en lettres et en chiffres ». Navigateur et serveur.
const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];

function below100(n: number): string {
  if (n < 20) return UNITS[n]!;
  const t = Math.floor(n / 10), u = n % 10;
  if (t === 7 || t === 9) return `${TENS[t]}${t === 7 && u === 1 ? ' et ' : '-'}${UNITS[10 + u]}`;
  if (u === 0) return t === 8 ? 'quatre-vingts' : TENS[t]!;
  return `${TENS[t]}${u === 1 && t !== 8 ? ' et ' : '-'}${UNITS[u]}`;
}
function below1000(n: number): string {
  const h = Math.floor(n / 100), r = n % 100;
  const head = h === 0 ? '' : h === 1 ? 'cent' : `${UNITS[h]} cent${r === 0 ? 's' : ''}`;
  return [head, r || !head ? below100(r) : ''].filter(Boolean).join(' ');
}

/** Whole number in French words (traditional spelling used in legal deeds), up to 999 999 999 999. */
export function frenchNumber(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999_999_999) throw new RangeError('frenchNumber: entier de 0 à 999 999 999 999');
  if (n === 0) return 'zéro';
  const parts: string[] = [];
  const groups: [number, string][] = [[1_000_000_000, 'milliard'], [1_000_000, 'million'], [1000, 'mille']];
  let rest = n;
  for (const [size, word] of groups) {
    const q = Math.floor(rest / size); rest %= size;
    if (!q) continue;
    if (word === 'mille') parts.push(q === 1 ? 'mille' : `${below1000(q).replace(/cents$/, 'cent').replace(/vingts$/, 'vingt')} mille`);
    else parts.push(`${below1000(q)} ${word}${q > 1 ? 's' : ''}`);
  }
  if (rest) parts.push(below1000(rest));
  return parts.join(' ');
}
