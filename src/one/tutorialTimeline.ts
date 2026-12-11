import type { UiLang } from './i18n';
import catalogue from './tutorialCatalogue.json';
import { tutorialChapterStart } from './tutorialText';

/** The narrated French overview groups services; other films have individual service chapters. */
export function tutorialStart(id: string, lang: UiLang): number {
  if (lang !== 'fr') return tutorialChapterStart(id);
  if (id === 'account-start' || id === 'security' || id === 'privacy') return 32.3;
  if (id === 'djeli') return 181.3;
  if (id === 'whatsapp' || id === 'connections' || id === 'notifications') return 206.3;
  if (id === 'offers' || id === 'payments' || id === 'businesses') return 32.3;
  const group = catalogue.items.find(item => item.id === id)?.group;
  switch (group) {
    case 'simulator': case 'formalization': return 60.3;
    case 'business': return 110.3;
    case 'legal': return 137.3;
    case 'funding': return 159.3;
    case 'help': return 206.3;
    case 'team': return 206.3;
    default: return 0;
  }
}