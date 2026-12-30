import { describe, expect, it } from 'vitest';
import { transactionTurn } from '@/one/whatsappTransaction';
import { leavesCarnet } from '@/one/whatsappCarnet';
import { waReplyPayload } from '@/one/whatsappSimple';
import { normalizeWaCommand } from '@/one/whatsappIntent';

const state = { step: 'menu' as const, country: 'CI', answers: {} as Record<string, string> };

describe('WhatsApp : reprise, langues et anciens boutons', () => {
  it('une salutation avec une saisie en pause propose de reprendre, CONTINUER la reprend', () => {
    expect(transactionTurn(state as never, 'Bonjour', null, { pendingWork: 'carnet' }).replies.join('\n')).toMatch(/1 · Reprendre/);
    expect(transactionTurn(state as never, 'CONTINUER', null, { pendingWork: 'carnet' }).action).toBe('resume-work');
    expect(transactionTurn(state as never, 'ANNULER', null, { pendingWork: 'carnet' }).action).toBe('drop-work');
  });
  it('les saluts et préférences des autres langues ne sont pas pris pour un nom', () => {
    for (const word of ['HI', 'HOLA', 'OLÁ', 'BONSOIR', 'LIGHT', 'PRIVACY', 'IMAGENES', 'خفيف']) expect(leavesCarnet(word, { step: 'customer' })).toBe(true);
    expect(leavesCarnet('Koné', { step: 'customer' })).toBe(false);
  });
  it('les mots arabes du menu ouvrent comme leur chiffre', () => {
    for (const [word, number] of [['إنشاء', '2'], ['إدارة', '4']] as const) {
      const ar = { ...state, answers: { ...transactionTurn(state as never, 'LANGUE AR', null).state.answers } };
      expect(transactionTurn(ar as never, word, null).replies.join()).toBe(transactionTurn(ar as never, number, null).replies.join());
    }
    expect(normalizeWaCommand('إنشاء')).toBe('إنشاء');
  });
  it('deux messages identiques d’opérations différentes ont des boutons différents', () => {
    const body = 'Combien as-tu reçu ?\n1 · Tout en espèces\n2 · Rien';
    const first = JSON.stringify(waReplyPayload('225', body, true, 'message-1'));
    expect(first).not.toBe(JSON.stringify(waReplyPayload('225', body, true, 'message-2')));
    expect(first).toBe(JSON.stringify(waReplyPayload('225', body, true, 'message-1')));
  });
});

describe('WhatsApp : « Djeli IA »', () => {
  it('le menu et l’activation disent « Djeli IA », et « Djeli IA » suivi d’une question est compris', () => {
    const menu = transactionTurn(state as never, 'MENU', null).replies.join('\n');
    expect(menu).toContain('Djeli IA');
    expect(menu).not.toMatch(/DJELI|Djeli(?! IA)/);
    const asked = transactionTurn(state as never, 'Djeli IA comment créer une SARL ?', null);
    expect(asked.action).toBe('ai');
    expect(asked.replies[0]).toBe('comment créer une SARL ?');
    expect(transactionTurn(state as never, 'Djeli ai-je le droit ?', null).replies[0]).toBe('ai-je le droit ?');
  });
});
