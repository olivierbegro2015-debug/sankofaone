// WhatsApp dans une langue traditionnelle du pays : règles pures.
// La langue officielle reste affichée et fait foi ; sous chaque phrase fixe s’ajoute sa traduction automatique en essai
// (jamais relue par un locuteur). Seules des phrases fixes de l’application sont traduites : ni nom, ni montant, ni texte
// écrit par la personne. Aucune voix n’est inventée.
import { COUNTRY_LANGUAGES, INTERNATIONAL_LANGS, languageName } from './simulator';
import { normalizeWaCommand } from './whatsappIntent';
import type { WaLang } from './whatsappTransactionCatalog';

type T5 = Record<WaLang, string>;
export const waTradLangs = (country: string | null): string[] => (COUNTRY_LANGUAGES[country ?? 'CI'] ?? []).filter(l => !INTERNATIONAL_LANGS.includes(l));

/** « LANGUE 2 », « LANGUE BAOULE » ou « LANGUE BCI » : seulement une langue du pays choisi. */
export function resolveTradLang(token: string, country: string | null): string | null {
  const list = waTradLangs(country);
  const word = normalizeWaCommand(token);
  if (/^\d{1,2}$/.test(word)) return list[Number(word) - 1] ?? null;
  return list.find(code => code.toUpperCase() === word || languageName(code).split('/').some(part => normalizeWaCommand(part) === word)) ?? null;
}

const HEAD: T5 = { fr: '🗣️ Dans ta langue (traduction en essai) :', en: '🗣️ In your language (trial translation):', pt: '🗣️ Na tua língua (tradução em teste):', es: '🗣️ En tu idioma (traducción en prueba):', ar: '🗣️ بلغتك (ترجمة تجريبية):' };
export function tradChoiceLines(country: string | null, lang: WaLang): string[] {
  const list = waTradLangs(country);
  return list.length ? [HEAD[lang], ...list.map((code, i) => `LANGUE ${i + 1} · ${languageName(code)}`)] : [];
}
export function tradHint(country: string | null, lang: WaLang): string | null {
  const list = waTradLangs(country);
  if (!list.length) return null;
  const names = list.slice(0, 3).map(languageName).join(', ');
  const send: T5 = { fr: 'envoie LANGUE', en: 'send LANGUAGE', pt: 'envia IDIOMA', es: 'envía IDIOMA', ar: 'أرسل LANGUE' };
  return `🗣️ ${names}… : ${send[lang]}`;
}

const NOTE: T5 = {
  fr: '🧪 Traduction automatique en essai, non relue : le texte en français fait foi.',
  en: '🧪 Automatic trial translation, not reviewed: the English text prevails.',
  pt: '🧪 Tradução automática em teste, não revista: o texto em português prevalece.',
  es: '🧪 Traducción automática en prueba, sin revisar: prevalece el texto en español.',
  ar: '🧪 ترجمة آلية تجريبية غير مراجعة: النص العربي هو المعتمد.',
};
const PREPARING: T5 = {
  fr: '⏳ Les textes dans ta langue se préparent : ils arrivent dans quelques minutes. En attendant, tout s’affiche en français.',
  en: '⏳ Texts in your language are being prepared and arrive in a few minutes. Meanwhile everything shows in English.',
  pt: '⏳ Os textos na tua língua estão a ser preparados: chegam em alguns minutos. Entretanto aparece em português.',
  es: '⏳ Los textos en tu idioma se están preparando: llegan en unos minutos. Mientras tanto se muestra en español.',
  ar: '⏳ يجري تحضير النصوص بلغتك وستصل خلال دقائق. في الأثناء يظهر كل شيء بالعربية.',
};
export const tradPreparing = (lang: WaLang) => PREPARING[lang];

/** La phrase sans son numéro de choix ni le gras : la même découpe sert à préparer et à retrouver les traductions. */
export const tradStrip = (line: string) => line.replace(/^\d{1,2} · /, '').replace(/\*/g, '').trim();
export const tradParts = (line: string) => tradStrip(line).split(/( — | : )/);

function translated(line: string, rows: Record<string, string>): string | null {
  const whole = rows[tradStrip(line)];
  if (whole) return whole;
  let found = false;
  const out = tradParts(line).map((part, i) => {
    if (i % 2) return part;
    const hit = rows[part.trim()];
    if (hit) found = true;
    return hit ?? part;
  });
  return found ? out.join('') : null;
}

/** Ajoute « ↳ traduction » sous chaque phrase connue, sans dépasser la taille d’un message WhatsApp. */
export function addTradLines(body: string, rows: Record<string, string>, lang: WaLang, max = 4000): string {
  const note = NOTE[lang];
  let room = max - body.length - note.length - 2;
  let added = 0;
  const lines = body.split('\n').flatMap(line => {
    const text = line.trim() ? translated(line, rows) : null;
    if (!text) return [line];
    const extra = `   ↳ ${text}`;
    if (extra.length + 1 > room) return [line];
    room -= extra.length + 1; added++;
    return [line, extra];
  });
  return added ? `${lines.join('\n')}\n\n${note}` : body;
}
