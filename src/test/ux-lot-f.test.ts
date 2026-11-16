import { describe, expect, it } from 'vitest';
import { GESTURE_WINDOW_MS, keyboardLikely, opensKeyboard } from '@/one/typingField';
import { L, setAppLang } from '@/one/appI18n';
import '@/one/uxLotFTerms';

describe('Lot F — phone keyboard hides the bottom bar only for typing fields', () => {
  it('text, e-mail, number and search fields open the keyboard', () => {
    for (const type of ['text', 'email', 'tel', 'number', 'search', 'password', 'date']) expect(opensKeyboard({ tagName: 'INPUT', type })).toBe(true);
    expect(opensKeyboard({ tagName: 'TEXTAREA' })).toBe(true);
    expect(opensKeyboard({ tagName: 'DIV', isContentEditable: true })).toBe(true);
  });
  it('buttons, boxes, files and read-only fields do not', () => {
    for (const type of ['checkbox', 'radio', 'button', 'submit', 'file']) expect(opensKeyboard({ tagName: 'INPUT', type })).toBe(false);
    expect(opensKeyboard({ tagName: 'INPUT', type: 'text', readOnly: true })).toBe(false);
    expect(opensKeyboard({ tagName: 'BUTTON' })).toBe(false);
    expect(opensKeyboard({ tagName: 'SELECT' })).toBe(false);
    expect(opensKeyboard(null)).toBe(false);
  });
});

describe('Lot F — the referral link field has a translated name', () => {
  it('reads in Arabic and Portuguese', () => {
    setAppLang('ar'); expect(L('Ton lien de parrainage')).toBe('رابط الإحالة الخاص بك');
    setAppLang('pt'); expect(L('Ton lien de parrainage')).toBe('O teu link de convite');
    setAppLang('fr');
  });
});

describe('Lot F — phrases that stayed in French', () => {
  it('« Aucun abonnement en cours » and the dossier counter are translated', () => {
    setAppLang('en'); expect(L('Aucun abonnement en cours')).toBe('No current subscription'); expect(L('dossiers')).toBe('files');
    setAppLang('es'); expect(L('dossier')).toBe('expediente');
    setAppLang('fr'); expect(L('dossiers')).toBe('dossiers');
  });
});

describe('Lot F — the bar stays when the page itself puts the cursor in a field', () => {
  const box = { tagName: 'TEXTAREA' };
  it('hidden right after a tap or key', () => { expect(keyboardLikely(box, 200, false)).toBe(true); expect(keyboardLikely(box, GESTURE_WINDOW_MS, false)).toBe(true); });
  it('kept when the focus came from the page alone', () => { expect(keyboardLikely(box, 60_000, false)).toBe(false); });
  it('hidden when the screen shrank for the keyboard', () => { expect(keyboardLikely(box, 60_000, true)).toBe(true); });
  it('never for a button', () => { expect(keyboardLikely({ tagName: 'BUTTON' }, 0, true)).toBe(false); });
});

import { installState } from '@/one/installApp';
describe('Omnicanal lot 1 — « Installer l’appli »', () => {
  it('already installed wins, then the browser offer, then iPhone steps, then menu steps', () => {
    expect(installState({ standalone: true, hasPrompt: true, ios: false })).toBe('installed');
    expect(installState({ standalone: false, hasPrompt: true, ios: false })).toBe('prompt');
    expect(installState({ standalone: false, hasPrompt: false, ios: true })).toBe('ios');
    expect(installState({ standalone: false, hasPrompt: false, ios: false })).toBe('manual');
  });
});
