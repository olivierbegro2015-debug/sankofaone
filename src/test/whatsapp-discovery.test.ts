import { leavesCarnet } from '@/one/whatsappCarnet';
import { leavesSales } from '@/one/whatsappSales';
import { toOfficial } from '@/one/whatsappOfficial';
import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, normalizeState } from '@/one/whatsappBot';
import { readTransaction, transactionMenu, transactionTurn, waFeatureAccess } from '@/one/whatsappTransaction';
import { availableWaFeatures, searchWaFeatures, sectionFeatures, WA_LANGS, WA_MENU_PAGE_SIZE, WA_SECTIONS, waFeatureUrl } from '@/one/whatsappTransactionCatalog';
import { resolveWaIntent } from '@/one/whatsappIntent';
import { PNRI_KEY, readPnri } from '@/one/whatsappPnri';
import { readWaDraft } from '@/one/whatsappNative';

const base = 'https://www.sankofaone.com';
const initial = { ...INITIAL_STATE, country: 'CI', answers: {} };
describe('Accès à toutes les fonctions WhatsApp existantes', () => {
  it('ouvre stock depuis PNRI sans enregistrer la commande comme prénom et permet de reprendre', () => {
    const started = transactionTurn(initial, 'PNRI', base).state;
    const opened = transactionTurn(started, 'OUVRIR stock', base);
    expect(opened.replies.join('\n')).toContain('/outils-gestion?country=CI&wa_lang=fr#stock');
    expect(readPnri(opened.state.answers[PNRI_KEY])?.paused).toBe(true);
    expect(readPnri(opened.state.answers[PNRI_KEY])).toEqual({ ...readPnri(started.answers[PNRI_KEY]), paused: true });
    const resumed = transactionTurn(opened.state, 'CONTINUER', base);
    expect(readPnri(resumed.state.answers[PNRI_KEY])?.paused).toBe(false);
  });
  it('change de module pendant PNRI puis annule sans conserver une saisie active', () => {
    const started = transactionTurn(initial, 'PNRI', base).state;
    const module = transactionTurn(started, 'GERER', base);
    expect(readTransaction(module.state).section).toBe('business');
    expect(readPnri(module.state.answers[PNRI_KEY])?.paused).toBe(true);
    const cancelled = transactionTurn(module.state, 'ANNULER', base);
    expect(cancelled.state.answers[PNRI_KEY]).toBeUndefined();
    expect(readTransaction(cancelled.state).section).toBeNull();
  });
  it('change de module pendant une saisie sans remplacer une réponse ni lancer une écriture', () => {
    const native = { userId: 'fiction', draftId: '11111111-1111-4111-8111-111111111111', businesses: [{ id: '22222222-2222-4222-8222-222222222222', name: 'Fiction', country: 'CI', legalForm: 'EI', activity: 'Commerce', city: 'Abidjan' }] };
    const started = transactionTurn(initial, 'OUVRIR financing', base, { native }).state;
    const before = readWaDraft(started.answers);
    expect(before).not.toBeNull();
    const module = transactionTurn(started, 'GERER', base, { native });
    expect(module.action).toBe('none');
    expect(readTransaction(module.state).section).toBe('business');
    expect(readWaDraft(module.state.answers)).toEqual({ ...before, paused: true });
    const resumed = transactionTurn(module.state, 'CONTINUER', base, { native });
    expect(readWaDraft(resumed.state.answers)?.paused).toBe(false);
  });
  it('nomme la démarche en pause quand on choisit une autre fonction, et la reprise annonce laquelle', () => {
    const native = { userId: 'fiction', draftId: '11111111-1111-4111-8111-111111111111', businesses: [{ id: '22222222-2222-4222-8222-222222222222', name: 'Fiction', country: 'CI', legalForm: 'EI', activity: 'Commerce', city: 'Abidjan' }] };
    let state = transactionTurn(initial, 'OUVRIR financing', base, { native }).state;
    state = transactionTurn(state, 'SECURISER', base, { native }).state;
    const blocked = transactionTurn(state, '1', base, { native });
    const text = blocked.replies.join('\n');
    expect(text).toMatch(/Tu avais commencé « [^»]*[Ff]inancement/);
    expect(text).toContain('ANNULER');
    expect(readWaDraft(blocked.state.answers)?.feature).toBe('financing');
    const resumed = transactionTurn(blocked.state, 'CONTINUER', base, { native });
    expect(resumed.replies[0]).toMatch(/^▶️ .*[Ff]inancement/);
  });
  it('reprend PNRI à la question en attente sans perdre les réponses déjà saisies', () => {
    let state = transactionTurn(initial, 'PNRI', base).state;
    for (const answer of ['Awa', 'Couture', 'Abidjan', '25000']) state = transactionTurn(state, answer, base).state;
    const before = readPnri(state.answers[PNRI_KEY]);
    expect(before?.nums).toEqual([25000]);
    state = transactionTurn(state, 'OUVRIR stock', base).state;
    const resumed = transactionTurn(state, 'CONTINUER', base);
    expect(readPnri(resumed.state.answers[PNRI_KEY])).toEqual({ ...before, paused: false });
    const result = transactionTurn(resumed.state, '10000', base);
    expect(readPnri(result.state.answers[PNRI_KEY])?.done).toContain(1);
    expect(result.replies.join('\n')).toContain('15 000 FCFA');
  });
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
    expect(transactionTurn(initial, 'OUVRIR financing', base).state.answers['_waDraft']).toBeUndefined();
    expect(transactionTurn(initial, 'OUVRIR financing', base).action).toBe('none');
    const accountLink = new URL(transactionTurn(initial, 'OUVRIR financing', base).replies.at(-1) ?? '');
    expect(accountLink.pathname).toBe('/pays/ci');
    expect(accountLink.searchParams.get('next')).toBe('/?espace=1#settings');
    expect(transactionTurn(initial, 'OUVRIR delete-all', base).action).toBe('none');
    const invoice = availableWaFeatures('CI').find(f => f.id === 'invoices');
    if (!invoice) throw new Error('Missing invoice');
    expect(waFeatureAccess(invoice, 'fr')).toBe('chat');
    const pnri = availableWaFeatures('CI').find(f => f.id === 'pnri-followup');
    if (!pnri) throw new Error('Missing PNRI');
    expect(waFeatureAccess(pnri, 'fr')).toBe('web');
    expect(transactionTurn(initial, 'SUIVI PNRI', base).replies.join('\n')).toContain('/suivi-pnri?country=CI');
  });
});

describe('raccourcis du menu d’accueil', () => {
  it('chaque mot annoncé à l’accueil ouvre bien le carnet ou les devis et factures, dans les cinq langues', () => {
    for (const lang of ['fr', 'en', 'pt', 'es', 'ar'] as const) {
      const line = transactionMenu(lang).split('\n').find(l => l.startsWith('🧾')) ?? '';
      const words = line.match(/\b(CARNET|DEVIS|FACTURE|QUOTE|INVOICE)\b/g) ?? [];
      expect(words).toHaveLength(3);
      expect(words.map(w => resolveWaIntent(w)?.feature)).toEqual(['carnet', 'invoices', 'invoices']);
    }
  });
});


describe('défauts trouvés à la relecture', () => {
  it('une commande du menu n’est jamais prise pour un nom de client', () => {
    for (const word of ['LANGUE EN', 'PAYS SN', 'ASSISTANCE', 'ACCUEIL', 'STOP IA', 'QUOTE']) {
      expect(leavesCarnet(word, { step: 'customer' }), word).toBe(true);
      expect(leavesSales(word, { step: 'client' }), word).toBe(true);
    }
    for (const name of ['Awa Koné', 'Boutique Aide Sociale', 'Pays Bas Services']) { expect(leavesCarnet(name, { step: 'customer' }), name).toBe(false); expect(leavesSales(name, { step: 'client' }), name).toBe(false); }
  });
  it('les phrases à valeur sont rendues dans la langue choisie, la valeur intacte', () => {
    expect(toOfficial('Statut FNE : PENDING.', 'en')).toBe('FNE status: PENDING.');
    expect(toOfficial('⚠️ La journée du 2026-12-28 est clôturée : choisis une date après, ou rouvre la clôture avec un motif.', 'es')).toContain('El día 2026-12-28 está cerrado');
  });
  it('STOP est confirmé dans la langue choisie et efface le reste', () => {
    const state = transactionTurn({ ...INITIAL_STATE, country: 'CI' }, 'LANGUE EN', null).state;
    const stopped = transactionTurn({ ...state, answers: { ...state.answers, _waDraft: 'x' } }, 'STOP', null);
    expect(stopped.action).toBe('optout');
    expect(readTransaction(stopped.state).lang).toBe('en');
    expect(Object.keys(stopped.state.answers)).toHaveLength(1);
  });
});
