import { describe, expect, it } from 'vitest';
import { needsWaPin, pinError, pinLockAfterFailure, PIN_MAX_FAILS } from '../one/whatsappPin';
import { INITIAL_STATE, normalizeState, type BotState } from '../one/whatsappBot';
import { startNative, WA_DRAFT_KEY, type WaNativeContext } from '../one/whatsappNative';
import { transactionTurn } from '../one/whatsappTransaction';

const now = Date.now();
const context: WaNativeContext = { userId: 'fixture', draftId: '11111111-1111-4111-8111-111111111111', businesses: [{ id: '22222222-2222-4222-8222-222222222222', country: 'CI', name: 'Fictive', legalForm: 'SARL', city: 'Abidjan', activity: 'Commerce' }] };
function ready(feature: string, values: Record<string, string>): BotState {
  const d = startNative(feature, 'CI', context, now)!;
  return { ...INITIAL_STATE, country: 'CI', answers: { [WA_DRAFT_KEY]: JSON.stringify({ ...d, phase: 'ready', values }) } };
}
describe('Code secret WhatsApp', () => {
  it('exige 6 chiffres et refuse les codes évidents', () => {
    expect(pinError('12345')).not.toBeNull(); expect(pinError('111111')).not.toBeNull(); expect(pinError('123456')).not.toBeNull(); expect(pinError('654321')).not.toBeNull();
    expect(pinError('482917')).toBeNull();
  });
  it('bloque après 5 erreurs, pas avant', () => {
    expect(pinLockAfterFailure(PIN_MAX_FAILS - 1, now)).toBeNull();
    expect(new Date(pinLockAfterFailure(PIN_MAX_FAILS, now)!).getTime()).toBe(now + 30 * 60_000);
  });
  it('seules la signature et la transmission FNE demandent le code', () => {
    expect(needsWaPin('documents', { documentAction: 'SIGN' })).toBe(true);
    expect(needsWaPin('fne', { fneAction: 'SEND' })).toBe(true);
    expect(needsWaPin('fne', { fneAction: 'CREATE' })).toBe(false);
    expect(needsWaPin('documents', { documentAction: 'UPLOAD' })).toBe(false);
  });
  it('un code envoyé sur une signature prête déclenche la vérification serveur', () => {
    const turn = transactionTurn(ready('documents', { documentAction: 'SIGN', documentName: 'Contrat.pdf' }), '482917', null, { now, native: context });
    expect(turn.action).toBe('pin'); expect(turn.pin).toBe('482917');
  });
  it('un code n’a aucun effet sur une démarche qui ne le demande pas', () => {
    const turn = transactionTurn(ready('fne', { fneAction: 'CREATE' }), '482917', null, { now, native: context });
    expect(turn.action).not.toBe('pin');
    normalizeState(turn.state);
  });
});
