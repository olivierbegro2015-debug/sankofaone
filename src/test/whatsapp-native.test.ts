import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, normalizeState } from '../one/whatsappBot';
import { transactionTurn, readTransaction } from '../one/whatsappTransaction';
import { WA_DRAFT_KEY, WA_DRAFT_TTL, readWaDraft, nativePayload, nativeFields, startNative, type WaNativeContext } from '../one/whatsappNative';
const now = 1000;
const context: WaNativeContext = { userId: 'client-test', draftId: '11111111-1111-4111-8111-111111111111', businesses: [{ id: '22222222-2222-4222-8222-222222222222', name: 'Entreprise fictive', country: 'SN', legalForm: 'SARL', activity: 'Conseil', city: 'Dakar' }] };
const base = 'https://www.sankofaone.com';
const initial = { ...INITIAL_STATE, country: 'SN', answers: {} };
// « FACTURE » opens the quotes and invoices conversation; a guided invoice still waiting keeps working, started here directly.
function run(commands: string[], native: WaNativeContext | undefined = context) {
  let result = transactionTurn(initial, 'MENU', base, { now, ...(native ? { native } : {}) });
  if (commands[0] === 'FACTURE') {
    commands = commands.slice(1);
    const draft = startNative('invoices', 'SN', context, now);
    result = { ...result, state: { ...result.state, answers: { ...result.state.answers, [WA_DRAFT_KEY]: JSON.stringify(draft) } } };
  }
  for (const input of commands) { result = transactionTurn(normalizeState(result.state), input, base, { now, ...(native ? { native } : {}) }); expect(result.action).toBe('none'); }
  return result;
}
describe('Démarches WhatsApp sans IA', () => {
  it('un numéro non lié ne peut pas commencer à saisir une facture privée', () => {
    const t = transactionTurn(initial, 'FACTURE', base, { now });
    expect(t.state.answers[WA_DRAFT_KEY]).toBeUndefined();
    expect(t.action).toBe('sales');
  });
  it('termine une facture 3 × 1500 sans IA ni montant calculé par le client', () => {
    const t = run(['FACTURE', '1', 'Facture fictive', 'Client fictif', 'Marchandises fictives', '3', '1500', 'CONFIRMER']);
    const draft = readWaDraft(t.state.answers, now);
    if (!draft) throw new Error('Draft missing');
    expect(draft.phase).toBe('ready');
    expect(nativePayload(draft)).toEqual({ title: 'Facture fictive', data: { client: 'Client fictif', description: 'Marchandises fictives', quantity: 3, unitPrice: 1500 } });
    expect(readTransaction(t.state, now).mode).toBe('transaction');
  });
  it.each(['0', '-1', '1.5', '1000000000001', 'Infinity'])('refuse la quantité %s sans avancer', value => {
    const d = readWaDraft(run(['FACTURE', '1', 'Test', 'Client test', 'Test', value]).state.answers, now);
    expect(d?.index).toBe(3); expect(d?.values['quantity']).toBeUndefined();
  });
  it('reprend les réponses après MENU puis CONTINUER et corrige la dernière réponse', () => {
    const d = readWaDraft(run(['FACTURE', '1', 'Test', 'Client test', 'Articles', '2', 'MENU', 'CONTINUER', 'RETOUR', '5', '2000']).state.answers, now);
    expect(d?.phase).toBe('review'); expect(d?.values['quantity']).toBe(5); expect(d?.values['unitPrice']).toBe(2000);
  });
  it('ANNULER efface les réponses en attente', () => { expect(run(['FACTURE', '1', 'Test', 'ANNULER']).state.answers[WA_DRAFT_KEY]).toBeUndefined(); });
  it('les réponses de liste utilisent leur identifiant sans interpréter le titre', () => {
    const t = run(['FACTURE', 'wa:answer:1', 'Test', 'Client test', 'Articles', 'wa:answer:3', '1500', 'wa:back', '2000']);
    expect(readWaDraft(t.state.answers, now)?.values['unitPrice']).toBe(2000);
  });
  it('Djeli demandé pendant la saisie la met en pause et STOP IA permet de la reprendre', () => {
    const t = run(['FACTURE', '1', 'Test']);
    const on = transactionTurn(t.state, 'DJELI', base, { now, native: context });
    expect(readWaDraft(on.state.answers, now)?.paused).toBe(true);
    expect(transactionTurn(on.state, 'Question explicite', base, { now, native: context }).action).toBe('ai');
    const off = transactionTurn(on.state, 'STOP IA', base, { now, native: context });
    const back = transactionTurn(off.state, 'CONTINUER', base, { now, native: context });
    expect(readWaDraft(back.state.answers, now)?.values['title']).toBe('Test'); expect(back.action).toBe('none');
  });
  it('LANGUE EN ne change ni le Sénégal ni les réponses saisies', () => {
    const t = run(['FACTURE', '1', 'Test', 'LANGUE EN']);
    expect(t.state.country).toBe('SN'); expect(readWaDraft(t.state.answers, now)?.values['title']).toBe('Test'); expect(readTransaction(t.state, now).lang).toBe('en');
  });
  it('ne remplace pas une démarche quand une autre fonction est choisie', () => {
    const t = run(['FACTURE', '1', 'Test', 'MENU', 'wa:feature:financing']);
    expect(readWaDraft(t.state.answers, now)?.feature).toBe('invoices');
  });
  it('une liaison à un autre compte ne récupère pas les réponses de l’ancien compte', () => {
    const t = run(['FACTURE', '1', 'Test']);
    const other = transactionTurn(t.state, 'CONTINUER', base, { now, native: { ...context, userId: 'other' } });
    expect(other.state.answers[WA_DRAFT_KEY]).toBeUndefined();
  });
  it('expire une saisie après 24 heures', () => { const t = run(['FACTURE']); expect(readWaDraft(t.state.answers, now + WA_DRAFT_TTL)).toBeNull(); });
  it('le choix de société ne permet pas de prendre une société d’un autre pays', () => {
    const d = startNative('invoices', 'CI', context, now); expect(d).toBeNull();
  });
  it.each([
    ['create', ['Entreprise fictive', '3', 'Commerce', 'Dakar']],
    ['registered', ['Entreprise fictive', '3', 'Commerce', 'Dakar']],
    ['financing', ['1', 'Financement fictif', '300000', 'Équipement']],
    ['opportunities', ['1', 'Opportunité fictive', 'Client fictif', '25000', 'Notes fictives']],
    ['support', ['1', 'Demande fictive', 'Accompagnement', 'Question fictive']],
    ['permits', ['1', 'Autorisation fictive', 'Commerce', 'Autorité à vérifier', 'Source à vérifier', 'Notes']],
    ['treasury', ['1', 'Échéance fictive', '2026-12-31', 'Responsable fictif', 'Contrat fictif']],
    ['registry', ['1', 'Associé fictif', '1', 'Personne fictive', '10', '0', 'Associé']],
    ['contracts', ['1', 'Contrat fictif', 'NDA', 'Partie fictive', 'Projet fictif', '12']],
  ] as [string, string[]][])('prépare %s sans consentement/signature/paiement présumé', (feature, answers) => {
    const t = run([`wa:feature:${feature}`, ...answers, 'CONFIRMER']);
    const d = readWaDraft(t.state.answers, now); if (!d) throw new Error('Draft missing');
    expect(d.phase).toBe('ready'); expect(nativePayload(d).data).not.toHaveProperty('consent'); expect(nativePayload(d).data).not.toHaveProperty('paidAt');
  });
  it('hors OHADA le bail OHADA est absent et SARLU n’est pas proposé', () => {
    const d = startNative('create', 'GH', context, now); if (!d) throw new Error('Draft missing');
    expect(nativeFields(d).find(f => f.key === 'legalForm')?.choices?.map(c => c.value)).not.toContain('SARLU');
    const c = { ...d, feature: 'contracts', values: {} };
    expect(nativeFields(c).find(f => f.key === 'template')?.choices?.map(c => c.value)).not.toContain('LEASE');
  });
  it('refuse une date inexistante', () => {
    const t = run(['wa:feature:treasury', '1', 'Test', '2026-02-30']); expect(readWaDraft(t.state.answers, now)?.index).toBe(1);
  });
});