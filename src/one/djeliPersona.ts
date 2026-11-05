/**
 * Nom et personnage de l'assistant IA selon le pays (module browser-safe).
 * Règle : « Djeli » (griot malinké / dioula / bambara) là où vivent des populations mandingues ;
 * ailleurs, le terme traditionnel du conseiller, orateur ou griot de la plus grande ethnie / langue la plus parlée.
 * `review: true` = choix par défaut à faire valider par un locuteur ou un spécialiste du pays.
 */
export type PersonaImage = 'mande' | 'arab' | 'hausa' | 'akan' | 'fonEwe' | 'fang' | 'kongo' | 'swahili' | 'horn' | 'somali' | 'southern' | 'malagasy' | 'creole';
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
  TD: P('Rawi', 'conteur (al-rāwī)', 'arabe tchadien (langue véhiculaire)', 'arab', 'oud', true),
  NE: MAROKI, NG: MAROKI,
  GH: P('Okyeame', 'porte-parole et conseiller du chef', 'akan', 'akan', 'canne d’okyeame'),
  BJ: P('Hanjitɔ', 'chanteur-poète', 'fon', 'fonEwe', 'gankogui', true),
  TG: P('Hesino', 'chanteur-poète', 'éwé', 'fonEwe', 'gankogui', true),
  CM: MBOM(true), GA: MBOM(), GQ: MBOM(),
  CG: NZONZI(), CD: NZONZI(true), AO: NZONZI(true), CF: NZONZI(true),
  KE: MSHAURI(), TZ: MSHAURI(), UG: MSHAURI('swahili (langue nationale)', true), SS: MSHAURI('langue véhiculaire', true),
  RW: P('Umujyanama', 'conseiller', 'rwandaise', 'swahili', 'inanga'),
  BI: P('Umujanama', 'conseiller', 'burundaise', 'swahili', 'inanga'),
  ET: P('Hayyuu', 'sage et juriste du système gadaa', 'oromo', 'horn', 'masenqo'),
  ER: P('Shimagile', 'ancien médiateur', 'tigrigna', 'horn', 'krar', true),
  SO: P('Gabayaa', 'poète', 'somali', 'somali', 'kaban'), DJ: P('Gabayaa', 'poète', 'somali', 'somali', 'kaban'),
  ZA: P('Imbongi', 'poète de louanges', 'zoulou', 'southern', 'bâton et bouclier'), SZ: P('Imbongi', 'poète de louanges', 'swazi', 'southern', 'bâton et bouclier'),
  LS: P('Seroki', 'poète de louanges', 'sotho', 'southern', 'bâton', true), BW: P('Mmoki', 'poète', 'tswana', 'southern', 'bâton', true),
  ZW: P('Nyanduri', 'poète de louanges', 'shona', 'southern', 'mbira', true),
  MW: P('Phungu', 'conseiller', 'chewa', 'southern', 'bâton', true), ZM: P('Phungu', 'conseiller', 'nyanja (langue véhiculaire)', 'southern', 'bâton', true),
  MZ: P('Phungu', 'conseiller', 'langue véhiculaire', 'southern', 'bâton', true), NA: P('Imbongi', 'poète de louanges', 'langue véhiculaire', 'southern', 'bâton', true),
  MG: P('Mpikabary', 'orateur du kabary', 'malgache', 'malagasy', 'valiha'),
  MU: RAKONTER, SC: RAKONTER, CV: P('Kontador', 'conteur', 'créole cap-verdien', 'creole', 'tambour', true), ST: P('Kontador', 'conteur', 'créole santoméen', 'creole', 'tambour', true),
  KM: P('Fundi', 'maître et conseiller', 'comorienne', 'creole', 'gambusi', true),
};
export const persona = (country?: string): Persona => PERSONAS[country ?? 'CI'] ?? DJELI;
/** Nom affiché dans la langue de l'écran (écriture arabe pour les pages en arabe). */
export const personaName = (country: string | undefined, lang: string): string => { const p = persona(country); return lang === 'ar' && p.nameAr ? p.nameAr : p.name; };
