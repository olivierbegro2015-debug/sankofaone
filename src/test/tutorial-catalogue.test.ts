import { describe, expect, it } from 'vitest';
import catalogue from '@/one/tutorialCatalogue.json';
import { WA_FEATURES } from '@/one/whatsappTransactionCatalog';
describe('catalogue des tutoriels par fonctionnalité', () => {
  it('couvre tous les services du catalogue partagé sans doublon', () => {
    const ids = catalogue.items.map(item => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(WA_FEATURES.filter(f => f.id !== 'tutorials').filter(f => !ids.includes(f.id))).toEqual([]);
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
});