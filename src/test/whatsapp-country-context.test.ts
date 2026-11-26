import { describe, expect, it } from 'vitest';
import { botTurn, countryFromWa, countryMentioned } from '@/one/whatsappBot';

describe('WhatsApp : le pays n’est plus redemandé en boucle', () => {
  it('reconnaît un pays cité dans la question', () => {
    expect(countryMentioned('Comment créer une SARL au Sénégal ?')).toBe('SN');
    expect(countryMentioned('Quels sont vos prix ?')).toBeNull();
  });
  it('déduit la Côte d’Ivoire d’un numéro +225', () => {
    expect(countryFromWa('2250701969965', { '225': 'CI', '221': 'SN' })).toBe('CI');
    expect(countryFromWa('4412345678', { '225': 'CI' })).toBeNull();
  });
  it('« bonjour » et MENU gardent le pays déjà connu', () => {
    expect(botTurn({ step: 'menu', country: 'CI', answers: {} }, 'bonjour').state.country).toBe('CI');
    expect(botTurn({ step: 'menu', country: 'CI', answers: {} }, 'MENU').state.country).toBe('CI');
  });
  it('STOP efface toujours le contexte', () => {
    expect(botTurn({ step: 'menu', country: 'CI', answers: {} }, 'STOP').state.country).toBeNull();
  });
});
