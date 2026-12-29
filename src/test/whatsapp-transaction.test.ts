import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, normalizeState } from '@/one/whatsappBot';
import { readTransaction, transactionTurn, TX_AI_TTL_MS } from '@/one/whatsappTransaction';
import { sectionFeatures, WA_FEATURES, WA_SECTIONS, waFeatureUrl } from '@/one/whatsappTransactionCatalog';
import { COUNTRIES } from '@/one/countries';

const base = 'https://www.sankofaone.com';
const initial = { ...INITIAL_STATE, country: 'SN', answers: {} };
const turn = (input: string) => transactionTurn(initial, input, base, { now: 1000, workflowId: 'wamid.1' });
describe('WhatsApp transactionnel — cahier 29 novembre', () => {
  it('reste sans IA par défaut même pour une question libre', () => {
    expect(turn('Comment créer ma société ?').action).toBe('none');
    expect(readTransaction(turn('Bonjour').state, 1000).mode).toBe('transaction');
  });
  it('limite les entrées aux quatre modules, simulateur, assistance et Djeli', () => {
    expect(WA_SECTIONS).toEqual(['simulator', 'formalization', 'legal', 'business', 'funding', 'help', 'djeli']);
    for (const section of WA_SECTIONS) {
      const t = turn(`wa:module:${section}`);
      expect(t.action).not.toBe('ai');
      if (section === 'djeli') {
        expect(readTransaction(t.state, 1000).mode).toBe('djeli');
        expect(transactionTurn(t.state, 'Ma question', base, { now: 1001 }).action).toBe('ai');
      } else {
        expect(readTransaction(t.state, 1000).section).toBe(section);
        expect(readTransaction(t.state, 1000).mode).toBe('transaction');
        expect(sectionFeatures(section, 'SN').length).toBeGreaterThan(0);
      }
    }
  });
  it('le choix 7 demande Djeli, les six autres restent sans IA', () => {
    for (let n = 1; n <= 6; n++) {
      const t = turn(String(n));
      expect(readTransaction(t.state, 1000).mode).toBe('transaction');
      expect(t.action).toBe('none');
    }
    const on = turn('7');
    expect(on.action).toBe('none');
    expect(readTransaction(on.state, 1000).mode).toBe('djeli');
    const off = transactionTurn(on.state, 'STOP IA', base, { now: 1001 });
    expect(transactionTurn(off.state, 'Question', base, { now: 1002 }).action).toBe('none');
  });
  it('commence par le simulateur au choix 1, sans appel IA ni lien Web en français', () => {
    const diagnostic = turn('1');
    expect(diagnostic.state.step).toBe('q_intent');
    expect(diagnostic.state.country).toBe('SN');
    expect(diagnostic.action).toBe('none');
    expect(readTransaction(diagnostic.state, 1000).mode).toBe('transaction');
    expect(diagnostic.replies.join('')).not.toContain('https://');
    expect(turn('SIMULATEUR').state.step).toBe('q_intent');
  });
  it('termine le diagnostic puis ouvre Créer au choix 2 sans rester dans le sous-menu simulateur', () => {
    let result = turn('1');
    for (const answer of ['2', 'SN', '1', '1', '1', '1']) {
      result = transactionTurn(normalizeState(result.state), answer, base, { now: 1001 });
      expect(result.action).toBe('none');
    }
    expect(result.state.step).toBe('menu');
    expect(result.state.country).toBe('SN');
    expect(readTransaction(result.state, 1001).section).toBeNull();
    const create = transactionTurn(result.state, '2', base, { now: 1002 });
    expect(readTransaction(create.state, 1002).section).toBe('formalization');
    expect(readTransaction(create.state, 1002).mode).toBe('transaction');
  });
  it('conserve les anciennes conversations et toutes les fonctions regroupées', () => {
    const expected: Record<string, string> = { tax: 'business', partners: 'funding', files: 'formalization', account: 'help' };
    for (const [old, section] of Object.entries(expected)) {
      const state = { ...initial, answers: { _tx: JSON.stringify({ version: 1, lang: 'fr', section: old }) } };
      expect(readTransaction(state, 1000).section).toBe(section);
      expect(readTransaction(turn(`wa:module:${old}`).state, 1000).section).toBe(section);
    }
    for (const feature of WA_FEATURES) expect(WA_SECTIONS).toContain(feature.section);
    expect(sectionFeatures('business', 'SN').map(f => f.id)).toContain('statements');
    expect(sectionFeatures('funding', 'SN').map(f => f.id)).toContain('partner');
    expect(sectionFeatures('legal', 'SN').map(f => f.id)).toContain('documents');
    expect(sectionFeatures('help', 'SN').map(f => f.id)).toContain('payments');
  });
  it('Créer conserve la création, l’ajout, OSC, e-Entreprenant et les dossiers', () => {
    expect(sectionFeatures('formalization', 'CI').map(f => f.id)).toEqual(['create', 'registered', 'osc', 'entreprenant', 'dossiers', 'registration', 'transition', 'pnri-followup']);
  });
  it('Sécuriser conserve les contrats, modifications, registre, autorisations et documents', () => {
    expect(sectionFeatures('legal', 'CI').map(f => f.id)).toEqual(['contracts', 'changes', 'registry', 'permits', 'documents', 'record-action']);
  });
  it('Gérer conserve la gestion, les voyages, la comptabilité et la fiscalité', () => {
    expect(sectionFeatures('business', 'CI').map(f => f.id)).toEqual(['carnet', 'invoices', 'treasury', 'activity-book', 'travel', 'ledger', 'tax-profile', 'statements', 'fne', 'tax-portals', 'products', 'overview', 'business-tools', 'bank-reconciliation', 'payroll', 'stock', 'purchases', 'leave', 'client-followups']);
  });
  it('Développer conserve le financement, les opportunités, partenaires et parrainage', () => {
    expect(sectionFeatures('funding', 'CI').map(f => f.id)).toEqual(['financing', 'opportunities', 'partner', 'profile', 'compare-funding']);
  });
  it('garde les accès transversaux sous Assistance et les deux outils de simulation', () => {
    expect(sectionFeatures('help', 'CI').map(f => f.id)).toEqual(['experts', 'connections', 'payments', 'businesses', 'security', 'privacy', 'tutorials', 'support', 'offers']);
    expect(sectionFeatures('simulator', 'CI').map(f => f.id)).toEqual(['diagnostic', 'compass']);
    expect(new Set(WA_FEATURES.map(f => f.id)).size).toBe(49);
  });
  it('exige DJELI explicitement et STOP IA ne désabonne pas des démarches', () => {
    const on = turn('DJELI Comment créer ?');
    expect(on.action).toBe('ai');
    const off = transactionTurn(on.state, 'STOP IA', base, { now: 1001 });
    expect(readTransaction(off.state, 1001).mode).toBe('transaction');
    expect(off.action).toBe('none');
    expect(transactionTurn(off.state, 'Comment créer ?', base, { now: 1002 }).action).toBe('none');
  });
  it('STOP AI désactive aussi Djeli et un identifiant inconnu ne modifie pas le diagnostic', () => {
    const off = transactionTurn(turn('DJELI').state, 'STOP AI', base, { now: 1001 });
    expect(readTransaction(off.state, 1001).mode).toBe('transaction');
    let state = turn('wa:feature:diagnostic').state;
    state = transactionTurn(state, '1', base).state;
    const result = transactionTurn(state, 'wa:country:CI:delete', base);
    expect(result.state.country).toBe('SN');
    expect(result.state.step).toBe('q_country');
    expect(result.action).toBe('none');
  });
  it('expire l’autorisation IA sans perdre le pays ni la langue', () => {
    const on = turn('DJELI');
    const next = transactionTurn(on.state, 'question', base, { now: 1000 + TX_AI_TTL_MS });
    expect(next.action).toBe('none');
    expect(next.state.country).toBe('SN');
  });
  it('LANGUE EN garde le Sénégal, seule la commande PAYS modifie le pays', () => {
    const language = turn('LANGUE EN');
    expect(language.state.country).toBe('SN');
    expect(readTransaction(normalizeState(language.state), 1000).lang).toBe('en');
    expect(transactionTurn(language.state, 'Je veux la Côte d’Ivoire', base).state.country).toBe('SN');
    expect(transactionTurn(language.state, 'PAYS CI', base).state.country).toBe('CI');
  });
  it('reprend le simulateur interrompu sans dupliquer les réponses', () => {
    let state = turn('wa:feature:diagnostic').state;
    state = transactionTurn(state, '1', base).state;
    state = transactionTurn(state, 'SN', base).state;
    state = transactionTurn(state, '1', base).state;
    expect(state.step).toBe('q_team');
    const saved = transactionTurn(state, 'MENU', base).state;
    const resumed = transactionTurn(normalizeState(saved), 'CONTINUER', base).state;
    expect(resumed.step).toBe('q_team');
    expect(resumed.answers['activity']).toBe(state.answers['activity']);
    expect(resumed.country).toBe('SN');
    expect(transactionTurn(resumed, 'RETOUR', base).state.step).toBe('q_activity');
  });
  it('n’expose ni données privées ni session dans les raccourcis métier', () => {
    for (const command of ['DOSSIERS', 'FACTURE', 'PAIEMENT']) {
      const t = turn(command);
      // Quotes and invoices are a conversation of their own: the server asks an unlinked number to link first.
      expect(t.action).toBe(command === 'FACTURE' ? 'sales' : 'none');
      const text = t.replies.join('');
      if (command !== 'FACTURE') expect(text).toContain('relie d’abord ton numéro');
      expect(t.state.answers['_waDraft']).toBeUndefined();
      expect(text).not.toContain('token=');
    }
  });
  it('ne propose pas OSC/e-Entreprenant ivoiriens dans les 53 autres pays', () => {
    expect(COUNTRIES).toHaveLength(54);
    for (const country of COUNTRIES.filter(c => c.code !== 'CI')) {
      expect(sectionFeatures('formalization', country.code).map(f => f.id)).not.toContain('osc');
      expect(transactionTurn({ ...initial, country: country.code }, 'wa:feature:entreprenant', base).replies.join('')).not.toContain('/entreprenant');
    }
  });
  it('garde les IDs inconnus hors de l’IA même en mode DJELI', () => {
    expect(transactionTurn(turn('DJELI').state, 'wa:feature:delete-all', base, { now: 1001 }).action).toBe('none');
  });
  it('refuse des bases non HTTPS ou contenant des secrets', () => {
    const feature = WA_FEATURES.find(f => f.id === 'invoices');
    if (!feature) throw new Error('Missing invoice feature');
    expect(waFeatureUrl(feature, 'http://www.sankofaone.com', 'SN', 'en')).toBeNull();
    expect(waFeatureUrl(feature, 'https://secret@example.com', 'SN', 'en')).toBeNull();
  });
});