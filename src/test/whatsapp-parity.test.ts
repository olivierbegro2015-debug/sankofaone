import { describe, expect, it } from 'vitest';
import { INITIAL_STATE } from '../one/whatsappBot';
import { transactionTurn, transactionNeedsNative, readTransaction } from '../one/whatsappTransaction';
import { resolveWaIntent } from '../one/whatsappIntent';
import { readWaDraft, nativeFields, nativePayload, startNative, type WaNativeContext } from '../one/whatsappNative';
import { parityError, WA_READ_VIEWS } from '../one/whatsappParity';
const base = 'https://www.sankofaone.com';
const context: WaNativeContext = { userId: 'fixture', draftId: '11111111-1111-4111-8111-111111111111', businesses: [{ id: '22222222-2222-4222-8222-222222222222', name: 'Entreprise fictive', country: 'SN', legalForm: 'SARL', activity: 'Commerce', city: 'Dakar' }] };
const initial = { ...INITIAL_STATE, country: 'SN', answers: {} };
const run = (command: string) => transactionTurn(initial, command, base, { native: context });
describe('Prompt maître : commandes et parité protégée', () => {
  it('une vente de 25 000 préremplit la recette sans écrire ni redemander le pays', () => {
    expect(resolveWaIntent("J’ai vendu pour 25 000 aujourd’hui")).toEqual({ feature: 'activity-book', values: { nature: 'RESOURCE', amount: 25000 } });
    const t = run("J’ai vendu pour 25 000 aujourd’hui"); expect(t.action).toBe('none'); expect(t.state.country).toBe('SN'); expect(readWaDraft(t.state.answers)?.phase).toBe('business'); expect(readWaDraft(t.state.answers)?.values['amount']).toBe(25000);
    expect(transactionNeedsNative(initial, "J’ai vendu pour 25 000 aujourd’hui")).toBe(true);
  });
  it('une dépense de 5 000 est reconnue, les montants ambigus ne le sont pas', () => {
    expect(resolveWaIntent("J’ai dépensé 5 000 pour acheter mes marchandises")?.values).toMatchObject({ nature: 'USE', amount: 5000 });
    for (const input of ['VENTE 12,50', 'VENTE 1.500', 'DEPENSE 0', 'VENTE 1000000000001', 'VENTE 25 00']) expect(resolveWaIntent(input)).toBeNull();
  });
  it('les réponses déjà comprises ne sont pas redemandées mais restent au récapitulatif', () => {
    let t = run("J’ai dépensé 5 000 pour les marchandises");
    for (const answer of ['1', new Date().toISOString().slice(0, 10), 'Vendeur fictif', 'CASH']) t = transactionTurn(t.state, answer, base, { native: context });
    const d = readWaDraft(t.state.answers); expect(d?.phase).toBe('review'); expect(d?.values['amount']).toBe(5000); expect(d?.values['nature']).toBe('USE');
    const ready = transactionTurn(t.state, 'CONFIRMER', base, { native: context }); expect(readWaDraft(ready.state.answers)?.phase).toBe('ready'); expect(ready.action).toBe('none'); expect(ready.replies.join('')).toContain('next=');
  });
  it('REPRENDRE restaure la démarche après MENU sans perdre le pays ou le montant', () => {
    const t = run('VENTE 25000'); const paused = transactionTurn(t.state, 'MENU', base, { native: context });
    expect(readWaDraft(paused.state.answers)?.paused).toBe(true);
    const back = transactionTurn(paused.state, 'REPRENDRE', base, { native: context }); expect(readWaDraft(back.state.answers)?.paused).toBe(false); expect(readWaDraft(back.state.answers)?.values['amount']).toBe(25000); expect(back.state.country).toBe('SN');
  });
  it('une nouvelle intention ne devient pas une réponse de formulaire et ne détruit pas la saisie', () => {
    const t = run('VENTE 25000'); const next = transactionTurn(t.state, 'FACTURE', base, { native: context }); expect(readWaDraft(next.state.answers)?.feature).toBe('activity-book'); expect(readWaDraft(next.state.answers)?.values['amount']).toBe(25000); expect(next.action).toBe('sales');
  });
  it('SOLDE et IMPOTS préparent des consultations privées, pas une réponse contenant les données', () => {
    const balance = run('SOLDE'); expect(readWaDraft(balance.state.answers)?.values).toEqual({ readGroup: 'ACTIVITY', readView: 'CASH' }); expect(balance.action).toBe('none');
    const fiscal = run('IMPÔTS'); expect(readWaDraft(fiscal.state.answers)?.values['readView']).toBe('FISCAL'); expect(fiscal.state.country).toBe('SN');
    const guest = transactionTurn(initial, 'SOLDE', base); expect(guest.state.answers['_waDraft']).toBeUndefined(); expect(guest.action).toBe('none');
  });
  it('les sous-menus paginent sans perdre les fonctions ni dépasser dix choix', () => {
    const manage = run('GERER'); const page = transactionTurn(manage.state, '10', base, { native: context }); expect(readTransaction(page.state).page).toBe(1);
    const product = transactionTurn(page.state, '1', base, { native: context }); expect(readWaDraft(product.state.answers)?.feature).toBe('products'); // SN: no CI portal; the cash book opens page 1, so products starts page 2.
    const back = transactionTurn(page.state, 'RETOUR', base, { native: context }); expect(readTransaction(back.state).page).toBe(0);
    for (const t of [manage, page]) expect(t.replies.join('\n').split('\n').filter(line => /^\d+ ·/.test(line)).length).toBeLessThanOrEqual(10);
  });
  it('les lectures sont une liste fixe de fonctions existantes', () => {
    expect(Object.values(WA_READ_VIEWS).flatMap(v => Object.keys(v))).toHaveLength(20);
    expect(Object.values(WA_READ_VIEWS).flatMap(v => Object.keys(v))).not.toContain('PAYROLL');
  });
  it('les créneaux exigent un fuseau et respectent le validateur partagé', () => {
    const d = startNative('experts', 'SN', context, Date.now()); if (!d) throw new Error('Missing draft');
    const future = new Date(Date.now() + 86400000).toISOString();
    const values = { appointmentAction: 'REQUEST', profession: 'avocat', topic: 'Besoin fictif juridique', mode: 'visio', slotCount: '1', slot0: future };
    expect(parityError({ ...d, values }, Date.now())).toBeNull(); expect(parityError({ ...d, values: { ...values, slot0: future.replace(/\.\d{3}Z$/, '') } }, Date.now())).not.toBeNull();
  });
  it('le registre reprend les organes et ne rend pas obligatoires les détails facultatifs', () => {
    const d = startNative('registry', 'SN', context, Date.now()); if (!d) throw new Error('Missing draft');
    const fields = nativeFields({ ...d, values: { entryType: 'DECISION' } }); expect(fields.find(f => f.key === 'decisionType')?.choices?.map(c => c.value)).toEqual(['AGO', 'AGE', 'GERANCE', 'ASSOCIE_UNIQUE']);
    expect(nativePayload({ ...d, values: { title: 'Associé fictif', entryType: 'ASSOCIATE', name: 'Associé fictif', shares: 10, contribution: '', role: '' } }).data).toEqual({ entryType: 'ASSOCIATE', name: 'Associé fictif', shares: 10 });
  });
});