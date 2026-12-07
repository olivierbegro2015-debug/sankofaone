import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, normalizeState } from '@/one/whatsappBot';
import { readTransaction, transactionTurn, waFeatureAccess } from '@/one/whatsappTransaction';
import { availableWaFeatures, searchWaFeatures, sectionFeatures, WA_LANGS, WA_MENU_PAGE_SIZE, WA_SECTIONS, waFeatureUrl } from '@/one/whatsappTransactionCatalog';
import { resolveWaIntent } from '@/one/whatsappIntent';

const base = 'https://www.sankofaone.com';
const initial = { ...INITIAL_STATE, country: 'CI', answers: {} };
describe('Accès à toutes les fonctions WhatsApp existantes', () => {
  it('permet de choisir chaque fonction sur toutes les pages de chaque module dans les cinq langues', () => {
    for (const lang of WA_LANGS) {
      const language = transactionTurn(initial, `LANGUE ${lang}`, base).state;
      for (const section of WA_SECTIONS.filter(s => s !== 'djeli')) {
        let page = transactionTurn(language, `wa:module:${section}`, base).state;
        const features = sectionFeatures(section, 'CI');
        for (let offset = 0; offset < features.length; offset += WA_MENU_PAGE_SIZE) {
          expect(readTransaction(page).page).toBe(offset / WA_MENU_PAGE_SIZE);
          for (const [index, feature] of features.slice(offset, offset + WA_MENU_PAGE_SIZE).entries()) {
            const chosen = transactionTurn(normalizeState(page), String(index + 1), base);
            const direct = transactionTurn(language, `wa:feature:${feature.id}`, base);
            expect(chosen.action).toBe(direct.action);
            expect(chosen.state.step).toBe(direct.state.step);
            expect(chosen.replies).toEqual(direct.replies);
          }
          if (offset + WA_MENU_PAGE_SIZE < features.length) page = transactionTurn(page, '10', base).state;
        }
        if (readTransaction(page).page > 0) expect(readTransaction(transactionTurn(page, 'RETOUR', base).state).page).toBe(readTransaction(page).page - 1);
      }
    }
  });
  it('retrouve les nouveaux outils et ouvre la bonne section du site', () => {
    for (const [command, id, anchor] of [['PAIE', 'payroll', 'paie'], ['STOCK', 'stock', 'stock'], ['ACHATS', 'purchases', 'achats'], ['CONGES', 'leave', 'conges'], ['CLIENTS', 'client-followups', 'clients'], ['RAPPROCHEMENT', 'bank-reconciliation', 'rapprochement']] as const) {
      expect(resolveWaIntent(command)?.feature).toBe(id);
      expect(searchWaFeatures(id, 'CI').map(f => f.id)).toContain(id);
      const feature = availableWaFeatures('CI').find(f => f.id === id);
      if (!feature) throw new Error(`Missing ${id}`);
      const url = waFeatureUrl(feature, base, 'CI', 'fr');
      if (!url) throw new Error('Missing URL');
      expect(new URL(url).pathname).toBe('/outils-gestion');
      expect(new URL(url).searchParams.get('country')).toBe('CI');
      expect(new URL(url).hash).toBe(`#${anchor}`);
      expect(waFeatureAccess(feature, 'fr')).toBe('web');
      expect(transactionTurn(initial, command, base).replies.join('\n')).toContain(url);
    }
  });
  it('ne propose ni paie ivoirienne, ni congés ivoiriens, ni suivi PNRI hors CI, même par commande directe', () => {
    const sn = { ...initial, country: 'SN' };
    for (const id of ['payroll', 'leave', 'pnri-followup']) {
      expect(availableWaFeatures('SN').some(f => f.id === id)).toBe(false);
      expect(searchWaFeatures(id, 'SN')).toEqual([]);
      expect(transactionTurn(sn, `OUVRIR ${id}`, base).replies.join('\n')).not.toContain('/outils-gestion');
      expect(transactionTurn(sn, `OUVRIR ${id}`, base).replies.join('\n')).not.toContain('/suivi-pnri');
    }
  });
  it('la recherche désactive Djeli et conserve le pays sans écriture métier', () => {
    const on = transactionTurn(initial, 'DJELI', base).state;
    for (const command of ['RECHERCHE stock', 'SEARCH stock', 'PESQUISA stock', 'BUSCAR stock', 'بحث المخزون', 'FONCTIONS']) {
      const result = transactionTurn(on, command, base);
      expect(result.action).toBe('none');
      expect(result.state.country).toBe('CI');
      expect(readTransaction(result.state).mode).toBe('transaction');
      expect(result.state.answers['_waDraft']).toBeUndefined();
    }
  });
  it('OUVRIR conserve la liaison obligatoire pour une saisie et ne donne pas de privilège', () => {
    expect(transactionTurn(initial, 'OUVRIR invoices', base).state.answers['_waDraft']).toBeUndefined();
    expect(transactionTurn(initial, 'OUVRIR invoices', base).action).toBe('none');
    expect(transactionTurn(initial, 'OUVRIR delete-all', base).action).toBe('none');
    const invoice = availableWaFeatures('CI').find(f => f.id === 'invoices');
    if (!invoice) throw new Error('Missing invoice');
    expect(waFeatureAccess(invoice, 'fr')).toBe('guided');
    const pnri = availableWaFeatures('CI').find(f => f.id === 'pnri-followup');
    if (!pnri) throw new Error('Missing PNRI');
    expect(waFeatureAccess(pnri, 'fr')).toBe('web');
    expect(transactionTurn(initial, 'SUIVI PNRI', base).replies.join('\n')).toContain('/suivi-pnri?country=CI');
  });
});