import type { Intent } from './intake';

export type SimulatorStage = 'unsure' | 'intent' | 'since' | 'partial' | 'registered' | 'questions';
export type HomeIntention = 'creer' | 'enregistree' | 'exerce';
const INTENT_PARAM: Record<HomeIntention, Intent> = { exerce: 'ALREADY_OPERATING', creer: 'NEW_ACTIVITY', enregistree: 'ALREADY_REGISTERED' };

export function stageForIntent(intent: Intent): SimulatorStage {
  return intent === 'ALREADY_OPERATING' ? 'since' : intent === 'ALREADY_REGISTERED' ? 'registered' : 'questions';
}

// The address determines the first screen identically during SSR and hydration.
export function simulatorEntry(search: string): { stage: SimulatorStage; intent?: Intent } {
  const value = new URLSearchParams(search).get('intention');
  if (value !== 'creer' && value !== 'enregistree' && value !== 'exerce') return { stage: 'intent' };
  const intent = INTENT_PARAM[value];
  return { intent, stage: stageForIntent(intent) };
}