// Pays où Wave existe (liste des conditions générales de wave.com, lue le 30 déc. 2026). Tous sont proposés sur SANKOFA ONE.
// Décision d'Olivier (30 déc.) : le paiement depuis ces pays vers le compte Wave Business ivoirien est considéré confirmé.
// Le compte encaisse uniquement en francs CFA (XOF) : le prix est montré dans la monnaie du pays, le montant demandé reste en FCFA.
import { countryPack } from './countries';
import type { UiLang } from './i18n';

export const WAVE_COUNTRIES = ['CI', 'SN', 'ML', 'BF', 'NE', 'GM', 'GN', 'SL', 'CM', 'CD', 'UG', 'MW'] as const;
export const isWaveCountry = (code: string | null | undefined): boolean => (WAVE_COUNTRIES as readonly string[]).includes(String(code ?? '').toUpperCase());

// Phrases fixes et code ISO de la monnaie : les noms fournis par Intl diffèrent entre le serveur et le navigateur
// (Sierra Leone), ce qui cassait le premier affichage de la page.
const CFA_LINE: Record<UiLang, string> = {
  fr: 'Wave est accepté dans ton pays : tu paies en francs CFA (FCFA).',
  en: 'Wave is accepted in your country: you pay in CFA francs (FCFA).',
  pt: 'A Wave é aceite no teu país: pagas em francos CFA (FCFA).',
  es: 'Se acepta Wave en tu país: pagas en francos CFA (FCFA).',
  ar: 'Wave مقبول في بلدك: تدفع بالفرنك الأفريقي (FCFA).',
};
const LOCAL_LINE: Record<UiLang, (currency: string) => string> = {
  fr: m => `Wave est accepté dans ton pays : les prix sont montrés en ${m} et SANKOFA ONE reçoit des francs CFA (FCFA).`,
  en: m => `Wave is accepted in your country: prices are shown in ${m} and SANKOFA ONE receives CFA francs (FCFA).`,
  pt: m => `A Wave é aceite no teu país: os preços são mostrados em ${m} e a SANKOFA ONE recebe francos CFA (FCFA).`,
  es: m => `Se acepta Wave en tu país: los precios se muestran en ${m} y SANKOFA ONE recibe francos CFA (FCFA).`,
  ar: m => `Wave مقبول في بلدك: تظهر الأسعار بعملة ${m} وتستلم SANKOFA ONE الفرنك الأفريقي (FCFA).`,
};

/** One sentence about paying with Wave from this country, or null where Wave does not exist. */
export function waveLine(code: string, lang: UiLang): string | null {
  const pack = countryPack(code);
  if (!pack || !isWaveCountry(code)) return null;
  return pack.currency === 'XOF' || pack.currency === 'XAF' ? CFA_LINE[lang] ?? CFA_LINE.fr : (LOCAL_LINE[lang] ?? LOCAL_LINE.fr)(pack.currency);
}
