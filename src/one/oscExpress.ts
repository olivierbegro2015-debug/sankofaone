// Guided OSC journey (browser-safe): splits the deterministic oscErrors checks by step. The rules themselves stay in osc.ts.
import { oscErrors, type OscInput } from './osc';

export const OSC_STEPS = ['Mon organisation', 'Mes infos', 'Mes membres', 'Mon dossier'] as const;
export type OscStep = 0 | 1 | 2 | 3;

const INFO = /^(Dénomination|Objet|Adresse|Téléphone|E-mail|Date de l’AG)/;

/** Errors blocking the given step (step 3 = all checks, before document generation). */
export function oscStepErrors(input: OscInput, step: OscStep): string[] {
  const all = oscErrors(input);
  if (step === 0) return all.filter(e => e.startsWith('Choisis la nature'));
  if (step === 1) return all.filter(e => INFO.test(e));
  if (step === 2) return all.filter(e => !INFO.test(e));
  return all;
}

/** First step that still has errors, or 3 when the questionnaire is complete. */
export function oscFirstIncomplete(input: OscInput): OscStep {
  for (const s of [0, 1, 2] as const) if (oscStepErrors(input, s).length) return s;
  return 3;
}
