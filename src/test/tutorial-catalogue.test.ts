import { describe, expect, it } from 'vitest';
import catalogue from '@/one/tutorialCatalogue.json';
import { WA_FEATURES } from '@/one/whatsappTransactionCatalog';
import { loadTutorialText, tutorialChapterStart } from '@/one/tutorialText';
import { tutorialGuides, tutorialVideos } from '@/one/tutorialAssets';
describe('catalogue des tutoriels par fonctionnalité', () => {
  it('couvre tous les services du catalogue partagé sans doublon', () => {
    const ids = catalogue.items.map(item => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Carnet par WhatsApp (29 déc.) : pas encore de chapitre vidéo ; à retirer de cette liste quand il sera enregistré (roadmap.md).
    const withoutVideoYet = ['carnet'];
    expect(WA_FEATURES.filter(f => f.id !== 'tutorials' && !withoutVideoYet.includes(f.id)).filter(f => !ids.includes(f.id))).toEqual([]);
  });
  it('chaque famille commence à zéro et ses chapitres sont contigus', () => {
    for (const group of catalogue.groups) {
      const items = catalogue.items.filter(item => item.group === group.id);
      expect(items.length).toBeGreaterThan(0);
      expect(items[0]?.start).toBe(0);
      items.forEach((item, i) => {
        expect(item.end).toBeGreaterThan(item.start);
        if (i > 0) expect(item.start).toBe(items[i - 1]?.end);
      });
    }
  });
  it('les chapitres de la vidéo complète ne redémarrent pas après une famille', () => {
    expect(tutorialChapterStart('diagnostic')).toBe(8);
    expect(tutorialChapterStart('create')).toBe(27);
    expect(tutorialChapterStart('stock')).toBeGreaterThan(tutorialChapterStart('create'));
    expect(tutorialChapterStart('unknown')).toBe(0);
  });
  it('les cinq langues couvrent les 61 fonctions sans fallback français', async () => {
    for (const lang of ['fr', 'en', 'pt', 'es', 'ar'] as const) {
      const rows = await loadTutorialText(lang);
      expect(rows.map(item => item.id)).toEqual(catalogue.items.map(item => item.id));
      expect(rows.every(item => item.steps.length === 3 && item.condition.length > 0)).toBe(true);
      expect(tutorialVideos[lang].url).toContain(lang === 'fr' ? 'officiel-fr-v6' : `complet-${lang}`);
      expect(tutorialGuides[lang].url).toContain(lang === 'fr' || lang === 'en' ? `manuel-officiel-${lang}-logo-2026-12` : `detaille-${lang}`);
    }
  });
});