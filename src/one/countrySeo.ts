// Browser-safe title, description and headline of each /pays/<code> page, written in the country's official language
// (the language the page itself opens in). Country names come from Intl in that language.
import { officialLang } from './simulator';

// French preposition before a country name: masculine « au », plural « aux », islands/cities « à », otherwise « en ».
const FR_AU = new Set(['SN', 'ML', 'NE', 'BJ', 'BF', 'CM', 'CG', 'TD', 'TG', 'MA', 'KE', 'NG', 'GH', 'RW', 'BI', 'BW', 'CV', 'LR', 'MW', 'MZ', 'SD', 'SS', 'ZW', 'LS', 'GA']);
const FR_AUX = new Set(['KM', 'SC']);
const FR_A = new Set(['MG', 'MU', 'ST', 'DJ']);

export function frenchIn(code: string, name: string): string {
  const c = code.toUpperCase();
  if (FR_AU.has(c)) return `au ${name}`;
  if (FR_AUX.has(c)) return `aux ${name}`;
  if (FR_A.has(c)) return `à ${name}`;
  return `en ${name}`;
}

/** "in <country>" in the page language. */
export function inCountry(code: string, name: string, lang: string): string {
  if (lang === 'en') return `in ${name}`;
  if (lang === 'pt') return `em ${name}`;
  if (lang === 'es') return `en ${name}`;
  if (lang === 'ar') return `في ${name}`;
  return frenchIn(code, name);
}

const COPY: Record<string, { title: string; desc: (where: string) => string }> = {
  fr: { title: 'Créer une entreprise', desc: w => `Crée ton entreprise ${w} : simulateur gratuit, préparation du dossier et suivi des démarches avec Sankofa One.` },
  en: { title: 'Start a business', desc: w => `Start your business ${w}: free simulator, file preparation and step-by-step follow-up with Sankofa One.` },
  pt: { title: 'Criar uma empresa', desc: w => `Cria a tua empresa ${w}: simulador gratuito, preparação do processo e acompanhamento dos passos com a Sankofa One.` },
  es: { title: 'Crear una empresa', desc: w => `Crea tu empresa ${w}: simulador gratuito, preparación del expediente y seguimiento de los trámites con Sankofa One.` },
  ar: { title: 'إنشاء شركة', desc: w => `أنشئ شركتك ${w}: محاكي مجاني، وإعداد الملف، ومتابعة الإجراءات مع Sankofa One.` },
};

/** First line of the page headline, e.g. « Crée ton entreprise en Côte d’Ivoire ». */
export function countryHeadline(code: string, name: string, lang: string): string {
  const where = inCountry(code, name, lang);
  const verb = ({ fr: 'Crée ton entreprise', en: 'Start your business', pt: 'Cria a tua empresa', es: 'Crea tu empresa', ar: 'أنشئ شركتك' } as Record<string, string>)[lang] ?? 'Crée ton entreprise';
  return `${verb} ${where}`;
}

export function countryPageMeta(code: string, frenchName: string): { lang: string; title: string; description: string } {
  if (code.toUpperCase() === 'CI') return {
    lang: 'fr',
    title: 'Créer une entreprise en Côte d’Ivoire | Sankofa One',
    description: 'Crée ton entreprise en Côte d’Ivoire : simulateur gratuit, préparation du dossier, statuts et suivi des démarches auprès du CEPICI avec Legalis Africa.',
  };
  const lang = officialLang(code);
  const copy = COPY[lang] ?? COPY['fr'];
  if (!copy) return { lang, title: `Sankofa One ${frenchName}`, description: `Sankofa One par Legalis Africa — ${frenchName}.` };
  let name = frenchName;
  if (lang !== 'fr') { try { name = new Intl.DisplayNames([lang], { type: 'region' }).of(code) ?? frenchName; } catch { /* keep French name */ } }
  const where = inCountry(code, name, lang);
  return { lang, title: `${copy.title} ${where} | Sankofa One`, description: copy.desc(where) };
}
