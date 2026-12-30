import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, normalizeState, type BotState } from '@/one/whatsappBot';
import { transactionTurn, readTransaction, waFeatureAccess } from '@/one/whatsappTransaction';
import { waReplyPayload } from '@/one/whatsappSimple';
import { WEB_WHY, bannerToSend, offersDetail, paymentsText, readChoiceId, waScreenKey } from '@/one/whatsappPremium';
import { applyStart, carnetAnswer, carnetInput, carnetPhotoAnswer, prompt, startCarnetData } from '@/one/whatsappCarnet';
import { bilanText } from '@/one/whatsappCarnet.server';
import { WA_FEATURES } from '@/one/whatsappTransactionCatalog';
import { readWaDraft, WA_DRAFT_KEY, type WaNativeContext } from '@/one/whatsappNative';

// Cahier « SANKOFA ONE sur WhatsApp » V1.0 du 30 décembre 2026.
const context: WaNativeContext = { userId: 'fixture', draftId: '11111111-1111-4111-8111-111111111111', businesses: [{ id: '22222222-2222-4222-8222-222222222222', name: 'Boutique fictive', country: 'CI', legalForm: 'SARL', city: 'Abidjan', activity: 'Commerce' }] };
const start: BotState = { ...INITIAL_STATE, country: 'CI', answers: {} };
const say = (state: BotState, input: string, opts: Parameters<typeof transactionTurn>[3] = { native: context }) => transactionTurn(normalizeState(state), input, 'https://sankofaone.com', opts);
const text = (t: { replies: string[] }) => t.replies.join('\n');

describe('cahier WhatsApp : accueil et reprise', () => {
  it('accepte le mot comme le numéro et garde les sept accès', () => {
    expect(readTransaction(say(start, 'Créer').state).section).toBe('formalization');
    expect(say(start, 'simuler').state.step).toBe('q_intent');
    expect(text(say(start, 'menu')).split('\n').filter(l => /^[1-7] ·/.test(l))).toHaveLength(7);
  });
  it('un bonjour propose de reprendre ; en mode privé ni prénom ni type de démarche', () => {
    const draft = say(start, 'wa:feature:activity-book');
    const hello = say(draft.state, 'Bonjour', { native: context, firstName: 'Awa' });
    expect(text(hello)).toContain('1 · Reprendre');
    expect(text(hello)).not.toContain('Awa');
    expect(text(hello)).not.toContain('Livre privé');
    const resumed = say(hello.state, '1');
    expect(readWaDraft(resumed.state.answers)?.paused).toBe(false);
    const open = say(say(draft.state, 'PRIVÉ').state, 'Bonjour', { native: context, firstName: 'Awa' });
    expect(text(open)).toContain('Bonjour Awa');
    expect(text(open)).toContain('Livre privé');
  });
  it('MENU ne supprime jamais la démarche en cours', () => {
    const draft = say(start, 'wa:feature:activity-book');
    const menu = say(draft.state, 'MENU');
    expect(readWaDraft(menu.state.answers)?.paused).toBe(true);
    expect(text(menu)).toContain('CONTINUER');
  });
  it('R04 : un brouillon expiré est nommé au lieu d’échouer en silence', () => {
    const draft = say(start, 'wa:feature:activity-book');
    const d = JSON.parse(draft.state.answers[WA_DRAFT_KEY]!) as { expiresAt: number };
    const old = { ...draft.state, answers: { ...draft.state.answers, [WA_DRAFT_KEY]: JSON.stringify({ ...d, expiresAt: Date.now() - 1 }) } };
    const next = say(old, 'CONTINUER');
    expect(text(next)).toMatch(/Livre privé d’activité » a expiré : rien n’a été envoyé/);
    expect(next.action).toBe('none');
  });
  it('après deux incompréhensions : recommencer, menu ou conseiller', () => {
    const once = say(start, 'blabla');
    const twice = say(once.state, 'blabla');
    expect(text(twice)).toContain('3 · Parler à un conseiller');
    expect(say(twice.state, '3').action).toBe('handoff');
  });
  it('SOS mène tout de suite à une personne, sans Djeli', () => {
    expect(say(start, 'SOS').action).toBe('handoff');
  });
  it('R11 : en mode léger, le menu est court et aucune image ne part', () => {
    const light = say(start, 'LÉGER');
    const menu = say(light.state, 'MENU');
    expect(text(menu)).not.toContain('Raccourcis');
    expect(bannerToSend(menu.banner ?? null, 'fr', readTransaction(menu.state).light === true, '')).toBeNull();
  });
  it('une bannière accompagne un module la première fois seulement', () => {
    const module = say(start, '4');
    expect(module.banner).toBe('business');
    const first = bannerToSend(module.banner!, 'fr', false, '');
    expect(first?.path).toBe('/wa/gerer.jpg');
    expect(bannerToSend(module.banner!, 'fr', false, first!.seen)).toBeNull();
  });
});

describe('cahier WhatsApp : boutons et carnet', () => {
  it('R02 : un bouton d’un ancien message se reconnaît et ne vaut ni montant ni validation', () => {
    const body = 'Comment ?\n1 · Espèces\n2 · Mobile Money';
    const ids = waReplyPayload('2250700000000', body, true).interactive!.action.buttons!.map(b => b.reply.id);
    expect(readChoiceId(ids[1]!)).toEqual({ key: waScreenKey(body), choice: '2' });
    const other = waReplyPayload('2250700000000', `${body}\nautre`, true).interactive!.action.buttons![1]!.reply.id;
    expect(readChoiceId(other)?.key).not.toBe(waScreenKey(body));
    expect(readChoiceId('2')).toBeNull();
  });
  it('R05 : vente 85 000, 60 000 reçus, 25 000 à recevoir, une seule référence', () => {
    const turn = say(start, 'VENTE 85 000');
    expect(turn.action).toBe('carnet');
    let d = applyStart(startCarnetData('u', 'ref-fixe', '2026-12-30', 0, [{ id: 'b', name: 'Boutique', currency: 'XOF', cashier: false }]), turn.carnetStart);
    expect(prompt(d, 'fr')).toContain('85 000 FCFA');
    for (const answer of ['3', '60000', '0', 'Client fictif', '3']) d = carnetAnswer(d, answer, 'fr', [], 0, 'x').data!;
    expect(d.step).toBe('code');
    const op = carnetInput(d);
    expect(op).toMatchObject({ kind: 'SALE', amount: 85_000, received: { CASH: 60_000, MOBILE: 0, BANK: 0 }, clientRef: 'wa-ref-fixe' });
  });
  it('une photo de reçu s’ajoute au brouillon avant le code, sans rien enregistrer', () => {
    const d = applyStart(startCarnetData('u', 'i', '2026-12-30', 0, [{ id: 'b', name: 'Boutique', currency: 'XOF', cashier: false }]), { op: 'EXPENSE', amount: 5_000 });
    const early = carnetPhotoAnswer(d, { kind: 'image', mediaId: 'm', mime: 'image/jpeg' }, 'fr', 0);
    expect(early.data?.receipt).toBeUndefined();
    const code = carnetAnswer(d, '1', 'fr', [], 0, 'x').data!;
    expect(code.step).toBe('code');
    const added = carnetPhotoAnswer(code, { kind: 'image', mediaId: 'media-1', mime: 'image/jpeg' }, 'fr', 0);
    expect(added.data?.receipt).toBe('media-1');
    expect(added.pin).toBeUndefined();
  });
  it('le bilan dit reçu, versé et différence, sans parler de bénéfice comme d’un fait', () => {
    const d = startCarnetData('u', 'i', '2026-12-30', 0, [{ id: 'b', name: 'Boutique', currency: 'XOF', cashier: false }]);
    const base = { seq: 1, label: '', customer: '', account: 'CASH' as const, toAccount: null, allocations: [], cancelsId: null, reason: '', received: {}, expected: null, dueDate: null };
    const ops = [
      { ...base, id: '1', kind: 'SALE' as const, opDate: '2026-12-29', amount: 185_000, received: { CASH: 185_000 } },
      { ...base, id: '2', kind: 'EXPENSE' as const, opDate: '2026-12-29', amount: 62_000 },
    ];
    const out = bilanText(d, { ops } as never, 'fr');
    expect(out).toContain('Reçu : 185 000 FCFA');
    expect(out).toContain('Versé : 62 000 FCFA');
    expect(out).toContain('Différence : +123 000 FCFA');
    expect(out).toContain('ni ton bénéfice ni le solde');
    expect(out).toContain('Aucune opération enregistrée.');
  });
});

describe('cahier WhatsApp : offres, paiements, sorties vers le site', () => {
  it('les prix viennent des grilles officielles', () => {
    const money = (n: number) => `${n} XOF`;
    expect(offersDetail(1, 'fr', 'CI', money)).toContain('Entreprise individuelle : 20000 XOF');
    expect(offersDetail(1, 'fr', 'CI', money)).toContain('dès 200000 XOF');
    expect(offersDetail(2, 'fr', 'CI', money)).toContain('50000 XOF pour 360 jours');
    expect(offersDetail(3, 'fr', 'SN', money)).not.toContain('Domiciliation');
    expect(say(start, 'OFFRES').action).toBe('none');
    const offers = say(say(start, 'OFFRES').state, '2');
    expect(offers).toMatchObject({ action: 'offers', offer: 2 });
  });
  it('un paiement en attente ne montre aucun montant et demande de ne pas payer deux fois', () => {
    const out = paymentsText('fr', [{ product: 'TPE', status: 'PENDING', date: '30/12/2026', ref: 'ABC123' }]);
    expect(out).toContain('Ne paie pas une seconde fois');
    expect(out).not.toMatch(/FCFA|XOF/);
    expect(say(start, 'WAVE').action).toBe('paystatus');
    expect(say(start, 'PROMO').action).toBe('promo');
  });
  it('chaque fonction qui ouvre le site dit d’abord pourquoi', () => {
    const web = WA_FEATURES.filter(f => waFeatureAccess(f, 'fr') === 'web' && f.id !== 'tax-portals').map(f => f.id);
    expect(web.filter(id => !WEB_WHY[id])).toEqual([]);
  });
});
