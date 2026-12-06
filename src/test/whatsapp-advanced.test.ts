import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, normalizeState, type BotState } from '../one/whatsappBot';
import { nativeFields, nativeMediaAnswer, readWaDraft, startNative, type WaDraft, type WaNativeContext } from '../one/whatsappNative';
import { transactionTurn, transactionMenu, readTransaction } from '../one/whatsappTransaction';
import { advancedBody, advancedError, changeFields } from '../one/whatsappAdvanced';

const now = Date.now();
const today = new Date(now).toISOString().slice(0, 10);
const context: WaNativeContext = { userId: 'fixture', draftId: '11111111-1111-4111-8111-111111111111', businesses: [{ id: '22222222-2222-4222-8222-222222222222', country: 'CI', name: 'Fictive', legalForm: 'SARL', city: 'Abidjan', activity: 'Commerce' }] };
function draft(feature: string, values: WaDraft['values'] = {}) {
  const d = startNative(feature, 'CI', context, now); if (!d) throw new Error('Missing draft');
  return { ...d, businessLegalForm: 'SARL', values };
}
function run(feature: string, answers: string[]) {
  let state: BotState = { ...INITIAL_STATE, country: 'CI', answers: {} };
  for (const input of [`wa:feature:${feature}`, ...answers]) {
    const turn = transactionTurn(state, input, null, { now, native: context });
    expect(turn.action).toBe('none'); state = normalizeState(turn.state);
  }
  return { state, draft: readWaDraft(state.answers, now) };
}
describe('Démarches WhatsApp avancées sans IA', () => {
  it('le paiement confirmé dans WhatsApp demande l’ouverture du paiement sécurisé, sans montant saisi', () => {
    let state: BotState = { ...INITIAL_STATE, country: 'CI', answers: {} };
    let action = 'none';
    for (const input of ['wa:feature:payments', '1', '2', 'CONFIRMER']) { const turn = transactionTurn(state, input, null, { now, native: context }); action = turn.action; state = normalizeState(turn.state); }
    expect(action).toBe('pay');
    const d = readWaDraft(state.answers, now);
    expect(d?.values['product']).toBe('TPE'); expect(d?.values).not.toHaveProperty('amount'); expect(d?.businessId).toBe(context.businesses[0]?.id);
  });
  it('garde le simulateur comme premier choix', () => { expect(transactionMenu('fr').split('\n')[1]).toMatch(/^1 · .*Simulateur/); });
  it.each([
    ['dossiers', ['1', 'NEW', 'Entreprise fictive', 'Commerce', 'Abidjan quartier fictif', 'Abidjan', 'Dirigeant fictif', 'fixture@example.invalid', '1000000']],
    ['activity-book', ['1', today, '1', 'Client fictif', '4500', '1', 'Vente fictive']],
    ['travel', ['1', 'Abidjan', 'Dakar', today, '2', '1', 'Voyageur fictif', '1', '2', 'Mission commerciale fictive']],
    ['ledger', ['1', 'Vente fictive', today, '2', '571', 'Caisse', '1', '4500', '701', 'Ventes', '2', '4500']],
    ['tax-profile', ['1', 'FISCAL-FICTIF', '-', '-', '-']],
    ['statements', ['1', String(new Date(now).getUTCFullYear()), '1', '3000000', '2']],
    ['fne', ['1', 'SEND', 'Facture fictive']],
    ['documents', ['1', '2', 'Projet fictif.pdf']],
    ['changes', ['1', 'NOM', 'CI-FICTIF-123456', 'Ancien nom fictif', 'Nouveau nom fictif', '-', '2', today]],
  ] as [string, string[]][])('prépare %s sans exécution ni IA', (feature, answers) => {
    const result = run(feature, [...answers, 'CONFIRMER']);
    expect(result.draft?.phase).toBe('ready');
    expect(readTransaction(result.state, now).mode).toBe('transaction');
    expect(result.draft?.values).not.toHaveProperty('consent');
    expect(result.draft?.values).not.toHaveProperty('paid');
  });
  it('conserve les neuf types de modification ivoiriens', () => {
    expect(changeFields(draft('changes'))[0]?.choices?.map(c => c.value)).toEqual(['SIEGE', 'GERANT', 'CAPITAL', 'CESSION', 'NOM', 'ACTIVITE', 'REDUCTION', 'DISSOLUTION', 'CLOTURE']);
  });
  it('dissolution : Non aux dettes bloque avant les questions suivantes', () => {
    const result = run('changes', ['1', 'DISSOLUTION', 'CI-FICTIF-123456', 'STOPPED', '2']);
    expect(result.draft?.phase).toBe('fields'); expect(result.draft?.values['canPayDebts']).toBeUndefined();
  });
  it('reprend un livre en anglais sans changer la Côte d’Ivoire ni son montant', () => {
    const result = run('activity-book', ['1', today, '1', 'Client fictif', '4500', 'MENU', 'LANGUE EN', 'CONTINUER']);
    expect(result.draft?.values['amount']).toBe(4500); expect(result.state.country).toBe('CI');
    expect(readTransaction(result.state, now).lang).toBe('en');
  });
  it('refuse un journal déséquilibré', () => {
    const result = run('ledger', ['1', 'Vente', today, '2', '571', 'Caisse', '1', '4500', '701', 'Ventes', '2', '4000', 'CONFIRMER']);
    expect(result.draft?.phase).toBe('fields');
  });
  it('prépare les lignes comptables sans inventer de compte ni de montant', () => {
    const d = draft('ledger', { label: 'Vente', date: today, lineCount: 2, line0Account: '571', line0Label: 'Caisse', line0Side: 'DEBIT', line0Amount: 4500, line1Account: '701', line1Label: 'Ventes', line1Side: 'CREDIT', line1Amount: 4500 });
    expect(advancedBody(d)['lines']).toEqual([{ account: '571', label: 'Caisse', debit: 4500, credit: 0 }, { account: '701', label: 'Ventes', debit: 0, credit: 4500 }]);
  });
  it('ne transpose pas les états financiers ivoiriens au Sénégal', () => { expect(advancedError({ ...draft('statements', { fiscalYear: 2026, sector: 'NEGOCE', turnoverHT: 1000, optionNormal: false }), country: 'SN' }, today)).not.toBeNull(); });
  it('la pièce doit venir d’un vrai message média, pas d’un identifiant tapé', () => {
    const result = run('documents', ['1', '1', 'CNI fictive', 'identifiant-invente', 'CONFIRMER']);
    expect(result.draft?.phase).toBe('fields'); expect(result.draft?.values['mediaMessageId']).toBeUndefined();
    if (!result.draft) throw new Error('Missing draft');
    const media = nativeMediaAnswer(result.draft, 'verified-message', { kind: 'image', mediaId: 'fixture', mime: 'image/jpeg', filename: null, caption: null }, 'fr', context);
    expect(media.draft.values['mediaMessageId']).toBe('verified-message'); expect(media.draft.phase).toBe('review');
  });
  it('rejette un fichier exécutable et un média reçu après changement de compte', () => {
    const d = { ...draft('documents', { documentAction: 'UPLOAD', name: 'Pièce' }), phase: 'fields' as const, index: 2 };
    expect(nativeMediaAnswer(d, 'message', { kind: 'document', mediaId: 'fixture', mime: 'application/x-executable', filename: null, caption: null }, 'fr', context).draft).toBe(d);
    expect(nativeMediaAnswer(d, 'message', { kind: 'image', mediaId: 'fixture', mime: 'image/jpeg', filename: null, caption: null }, 'fr', { ...context, userId: 'other' }).draft).toBe(d);
  });
  it('ne tronque pas un journal de 100 lignes à 40 questions', () => {
    const d = { ...draft('ledger', { lineCount: 100 }), index: 402 };
    expect(nativeFields(d)).toHaveLength(403);
    expect(readWaDraft({ _waDraft: JSON.stringify(d) }, now)?.index).toBe(402);
  });
});