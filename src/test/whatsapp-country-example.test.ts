import { describe, expect, it } from 'vitest';
import { botTurn, parseCountry } from '@/one/whatsappBot';

describe('WhatsApp : le pays se donne par son nom ou son code, Côte d’Ivoire en exemple', () => {
  it('comprend le nom écrit avec ou sans accents et le code CI', () => {
    for (const written of ['Côte d’Ivoire', "Côte d'Ivoire", "cote d'ivoire", 'CI', 'ci', 'Ivory Coast', 'Costa do Marfim']) expect(parseCountry(written), written).toBe('CI');
  });
  it('la question du pays cite la Côte d’Ivoire et CI', () => {
    const turn = botTurn({ step: 'q_country', country: null, answers: {} }, 'zzzz');
    expect(turn.replies.join('\n')).toContain('(ex. Côte d’Ivoire) ou son code (ex. CI)');
  });
});
