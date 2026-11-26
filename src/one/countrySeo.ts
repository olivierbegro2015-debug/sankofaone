// Browser-safe title and description of each /pays/<code> page, written in the country's official language
// (the language the page itself opens in). Country names come from Intl in that language.
import { officialLang } from './simulator';

const COPY: Record<string, { tagline: string; desc: (name: string) => string }> = {
  fr: { tagline: 'Créer son entreprise', desc: n => `Sankofa One ${n} : créer, gérer et développer ton entreprise avec le guichet numérique de l’entrepreneur africain.` },
  en: { tagline: 'Start your business', desc: n => `Sankofa One ${n}: start, manage and grow your business with the African entrepreneur’s digital desk.` },
  pt: { tagline: 'Criar a tua empresa', desc: n => `Sankofa One ${n}: cria, gere e desenvolve a tua empresa com o balcão digital do empreendedor africano.` },
  es: { tagline: 'Crear tu empresa', desc: n => `Sankofa One ${n}: crea, gestiona y desarrolla tu empresa con la ventanilla digital del emprendedor africano.` },
  ar: { tagline: 'أنشئ شركتك', desc: n => `Sankofa One ${n}: أنشئ شركتك وأدرها وطوّرها مع الشباك الرقمي لرائد الأعمال الأفريقي.` },
};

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
  return { lang, title: `Sankofa One ${name} — ${copy.tagline}`, description: copy.desc(name) };
}
