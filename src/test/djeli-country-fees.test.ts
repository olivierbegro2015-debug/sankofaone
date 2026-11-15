import { describe, expect, it } from 'vitest';
import { buildAssistantSystemPrompt } from '../one/assistant.functions';

describe('V6.2 : Djeli ne cite les frais ivoiriens qu’en Côte d’Ivoire', () => {
  it('Côte d’Ivoire : les frais CEPICI sont donnés', () => {
    expect(buildAssistantSystemPrompt('fr', 'CI')).toContain('Frais CEPICI de base : EI 10 000 FCFA');
  });
  it.each(['SN', 'CM', 'MA'])('%s : aucun frais CEPICI, seulement les tarifs Sankofa', cc => {
    const p = buildAssistantSystemPrompt('fr', cc);
    expect(p).not.toContain('Frais CEPICI de base');
    expect(p).not.toContain('code import-export 30 000');
    expect(p).toContain('ne reproduis PAS le parcours ivoirien');
    expect(p).toContain('TPE 5 000 FCFA/mois');
  });
});
