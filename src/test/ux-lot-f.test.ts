import { describe, expect, it } from 'vitest';
import { opensKeyboard } from '@/one/typingField';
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
