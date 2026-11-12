import { describe, expect, it } from 'vitest';
import { E_ENTREPRENANT, GUIDE_LIMITS, redirectOnlyEntreprenant } from './eEntreprenant';
import { AI_DAILY_LIMITS } from './aiBudget.server';

describe('entreprenant Côte d’Ivoire = redirection vers e-Entreprenant, aucun dossier Sankofa', () => {
  it('la Côte d’Ivoire passe uniquement par e-Entreprenant', () => {
    expect(redirectOnlyEntreprenant('CI')).toBe(true);
    expect(E_ENTREPRENANT.operator).toBe('Côte d’Ivoire PME');
  });
  it('les autres pays ne sont pas redirigés vers la plateforme ivoirienne', () => {
    expect(redirectOnlyEntreprenant('SN')).toBe(false);
    expect(redirectOnlyEntreprenant(undefined)).toBe(false);
  });
  it('le guide IA public est plafonné par visiteur et pour toute la plateforme', () => {
    expect(AI_DAILY_LIMITS.eentreprenant_guide_ip).toBe(20);
    expect(AI_DAILY_LIMITS.eentreprenant_guide).toBe(3000);
    expect(GUIDE_LIMITS.messages).toBe(12);
  });
});
