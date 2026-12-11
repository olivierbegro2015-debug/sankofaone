import type { UiLang } from './i18n';
import catalogue from './tutorialCatalogue.json';

export type TutorialTranslation = { id: string; steps: string[]; condition: string };
const loaders = {
  en: () => import('./tutorialTranslations/en.json'),
  pt: () => import('./tutorialTranslations/pt.json'),
  es: () => import('./tutorialTranslations/es.json'),
  ar: () => import('./tutorialTranslations/ar.json'),
};
export async function loadTutorialText(lang: UiLang): Promise<TutorialTranslation[]> {
  if (lang === 'fr') return catalogue.items.map(({ id, steps, condition }) => ({ id, steps, condition }));
  return (await loaders[lang]()).default;
}
/** One continuous film, with a short introduction and a chapter for every service. */
export const TUTORIAL_INTRO_SECONDS = 8;
export const TUTORIAL_CHAPTER_SECONDS = 9.5;
export const tutorialChapterStart = (id: string) => {
  const index = catalogue.items.findIndex(item => item.id === id);
  return index < 0 ? 0 : TUTORIAL_INTRO_SECONDS + index * TUTORIAL_CHAPTER_SECONDS;
};