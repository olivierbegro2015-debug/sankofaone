/**
 * Nom et personnage de l'assistant IA selon le pays (module browser-safe).
 * Règle : « Djeli » (griot malinké / dioula / bambara) là où vivent des populations mandingues ;
 * ailleurs, le terme traditionnel du conseiller, orateur ou griot de la plus grande ethnie / langue la plus parlée.
 * `review: true` = choix par défaut à faire valider par un locuteur ou un spécialiste du pays.
 */
import { currentAppLang } from './appI18n';

export type PersonaImage = 'mande' | 'arab' | 'hausa' | 'akan' | 'fonEwe' | 'fang' | 'kongo' | 'swahili' | 'horn' | 'somali' | 'southern' | 'malagasy' | 'creole' | 'dinka' | 'ganda' | 'ovambo' | 'makhuwa' | 'ovimbundu' | 'bamileke';
export type Persona = { name: string; nameAr?: string; role: string; people: string; image: PersonaImage; instrument: string; review?: boolean };

const P = (name: string, role: string, people: string, image: PersonaImage, instrument: string, review = false): Persona => ({ name, role, people, image, instrument, review });
const DJELI = P('Djeli', 'griot', 'malinké, dioula et bambara', 'mande', 'kora');
const RAWI: Persona = { ...P('Rawi', 'conteur (al-rāwī)', 'arabe', 'arab', 'oud'), nameAr: 'الراوي' };
const MAROKI = P('Maroki', 'chantre de louanges', 'haoussa', 'hausa', 'kalangu');
const NZONZI = (review = false) => P('Nzonzi', 'orateur et médiateur des palabres', 'kongo', 'kongo', 'likembe', review);
const MSHAURI = (people = 'swahili', review = false) => P('Mshauri', 'conseiller', people, 'swahili', 'nyatiti', review);
const MBOM = (review = false) => P('Mbom-mvet', 'barde du mvet', 'fang-beti', 'fang', 'mvet', review);
const RAKONTER = P('Rakonter', 'conteur', 'créole', 'creole', 'ravanne');

export const PERSONAS: Record<string, Persona> = {
  // Pays à populations malinké, dioula, bambara ou mandingue.
  CI: DJELI, ML: DJELI, GN: DJELI, BF: DJELI, SN: DJELI, GM: P('Jali', 'griot', 'mandinka', 'mande', 'kora'), GW: DJELI, LR: DJELI, SL: DJELI,
  // Pays arabes : personnage arabe.
  MA: RAWI, DZ: RAWI, TN: RAWI, LY: RAWI, EG: RAWI, SD: RAWI, MR: RAWI,
  TD: P('Rawi', 'conteur (al-rāwī)', 'arabe tchadien (langue la plus parlée)', 'arab', 'oud'),
  NE: MAROKI, NG: MAROKI,
  GH: P('Okyeame', 'porte-parole et conseiller du chef', 'akan', 'akan', 'canne d’okyeame'),
  BJ: P('Hanjitɔ', 'chanteur-poète', 'fon', 'fonEwe', 'gankogui'),
  TG: P('Heno', 'chanteur-poète et compositeur', 'éwé', 'fonEwe', 'gankogui'),
  CM: P('Nkem', 'notable et conseiller de la chefferie', 'bamiléké', 'bamileke', 'tam-tam'), GA: MBOM(), GQ: MBOM(),
  CG: NZONZI(), CD: P('Nkoko', 'ancien et sage', 'lingala', 'kongo', 'likembe'), AO: P('Sekulu', 'ancien et sage', 'umbundu (ovimbundu)', 'ovimbundu', 'bâton'), CF: P('Mbakoro', 'ancien et sage', 'sango', 'kongo', 'likembe'),
  KE: MSHAURI(), TZ: MSHAURI(), UG: P('Omuwabuzi', 'conseiller', 'ganda', 'ganda', 'endongo'), SS: P('Beny', 'chef et sage', 'dinka', 'dinka', 'bâton'),
  RW: P('Umujyanama', 'conseiller', 'rwandaise', 'swahili', 'inanga'),
  BI: P('Umujanama', 'conseiller', 'burundaise', 'swahili', 'inanga'),
  ET: P('Hayyuu', 'sage et juriste du système gadaa', 'oromo', 'horn', 'masenqo'),
  ER: P('Shimagle', 'ancien médiateur', 'tigrigna', 'horn', 'krar'),
  SO: P('Gabayaa', 'poète', 'somali', 'somali', 'kaban'), DJ: P('Gabayaa', 'poète', 'somali', 'somali', 'kaban'),
  ZA: P('Imbongi', 'poète de louanges', 'zoulou', 'southern', 'bâton et bouclier'), SZ: P('Imbongi', 'poète de louanges', 'swazi', 'southern', 'bâton et bouclier'),
  LS: P('Seroki', 'poète de louanges (dithoko)', 'sotho', 'southern', 'bâton'), BW: P('Mmoki', 'poète de louanges', 'tswana', 'southern', 'bâton'),
  ZW: P('Nyanduri', 'poète de louanges', 'shona', 'southern', 'mbira'),
  MW: P('Phungu', 'conseiller', 'chewa', 'southern', 'bâton'), ZM: P('Shikulu', 'ancien et sage', 'bemba', 'southern', 'bâton'),
  MZ: P('Mwene', 'chef et sage', 'makhuwa', 'makhuwa', 'bâton'), NA: P('Omukulunhu', 'ancien et sage', 'ovambo', 'ovambo', 'bâton'),
  MG: P('Mpikabary', 'orateur du kabary', 'malgache', 'malagasy', 'valiha'),
  MU: RAKONTER, SC: RAKONTER, CV: P('Kontador', 'conteur', 'créole cap-verdien', 'creole', 'tambour'), ST: P('Kontador', 'conteur', 'créole santoméen', 'creole', 'tambour'),
  KM: P('Fundi', 'maître et conseiller', 'comorienne', 'creole', 'gambusi'),
};
export const persona = (country?: string): Persona => PERSONAS[country ?? 'CI'] ?? DJELI;
/** Nom affiché dans la langue de l'écran (écriture arabe pour les pages en arabe). */
export const personaName = (country: string | undefined, lang: string): string => { const p = persona(country); return lang === 'ar' && p.nameAr ? `${p.name} · ${p.nameAr}` : p.name; };
/** Libellé affiché partout : « <nom local> IA » (ex. « Djeli IA », « Rawi IA »). Quand l'assistant se présente, il dit seulement son nom. */
/** « <nom> IA » ; « AI » only when the interface is in English. */
export const aiLabel = (country?: string): string => `${persona(country).name} ${currentAppLang() === 'en' ? 'AI' : 'IA'}`;

/** Nom employé dans une phrase : écriture arabe seule dans un texte arabe (« أنا الراوي »), sinon le nom local. */
export const personaSpoken = (country: string | undefined, lang: string): string => { const p = persona(country); return lang === 'ar' && p.nameAr ? p.nameAr : p.name; };
/** Remplace « Djeli » par le nom de l'IA du pays dans un texte déjà traduit. */
export const withAiName = (text: string, country: string | undefined): string => text.replace(/Djeli/g, persona(country).name);
/** Rôle employé hors des pays mandingues, dans la langue du texte (« griot » n'y a pas de sens). */
const ROLE: Record<string, string> = { fr: 'conseiller', en: 'adviser', es: 'consejero', pt: 'conselheiro' };
/** Remplace « Djeli » / « griot » par le nom et le rôle locaux dans des textes d'interface écrits en `lang`. */
export const localizePersona = <T,>(obj: T, country: string | undefined, name: string, lang = 'fr'): T => {
  const mande = persona(country).image === 'mande';
  const role = ROLE[lang];
  const fix = (v: unknown): unknown => typeof v === 'string'
    ? v.replace(/Djeli|دجيلي/g, name).replace(/(^|[^\p{L}])(griot|griô)(?!\p{L})/giu, (all, pre: string, w: string) => mande || !role ? all : pre + (w[0] === w[0]!.toUpperCase() ? role[0]!.toUpperCase() + role.slice(1) : role))
    : Array.isArray(v) ? v.map(fix) : v;
  if (!obj || typeof obj !== 'object') return obj;
  return Object.fromEntries(Object.entries(obj as Record<string, unknown>).map(([k, v]) => [k, fix(v)])) as T;
};
