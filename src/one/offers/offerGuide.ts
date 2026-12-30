// « Aide-moi à choisir » : quatre questions facultatives, résultat calculé dans le navigateur (aucune IA,
// aucun compte, aucun paiement). Cahier « Offres et Wave », page 8.
import { QUOTAS_2027 } from '../pricing2027';

export const GUIDE_QUESTIONS = [
  { id: 'stage', q: 'Où en es-tu ?', a: [['IDEA', 'Une idée'], ['INFORMAL', 'Une activité sans enregistrement'], ['REGISTERED', 'Une entreprise enregistrée'], ['GROUP', 'Plusieurs sociétés']] },
  { id: 'need', q: 'Quel est ton besoin principal ?', a: [['CREATE', 'Créer mon entreprise'], ['CREATE_OSC', 'Créer une association ou une ONG'], ['INVOICE', 'Facturer'], ['CASH', 'Suivre mon argent'], ['CONTRACTS', 'Protéger mes contrats'], ['FUNDING', 'Préparer un financement']] },
  { id: 'team', q: 'Quelle est la taille de ton équipe ?', a: [['1', 'Moi seul'], ['5', '2 à 5'], ['10', '6 à 10'], ['11', 'Plus de 10']] },
  { id: 'help', q: 'Quelle aide souhaites-tu ?', a: [['SELF', 'En autonomie'], ['ONCE', 'Un accompagnement ponctuel'], ['PRIORITY', 'Un suivi prioritaire']] },
] as const;
export type GuideAnswers = Partial<Record<(typeof GUIDE_QUESTIONS)[number]['id'], string>>;

export type GuideResult = {
  kind: 'CREATE' | 'OSC' | 'GROUP' | 'PRO' | 'TPE' | 'PME' | 'COMPARE';
  informalPath: boolean;
  alsoService: boolean;
  checkAccess: boolean;
};

export function recommendOffer(a: GuideAnswers): GuideResult {
  const base = { informalPath: false, alsoService: a.help === 'ONCE', checkAccess: false };
  if (a.need === 'CREATE_OSC') return { ...base, kind: 'OSC' };
  if (a.need === 'CREATE') return { ...base, kind: 'CREATE', informalPath: a.stage === 'INFORMAL' };
  if (a.stage === 'GROUP') return { ...base, kind: 'GROUP' };
  if (a.help === 'PRIORITY') return { ...base, kind: 'PRO' };
  const kind = a.need === 'INVOICE' || a.need === 'CASH' ? 'TPE' : a.need === 'CONTRACTS' || a.need === 'FUNDING' ? 'PME' : 'COMPARE';
  const team = Number(a.team ?? '1');
  // Vérifier séparément les accès : le nombre d'utilisateurs prévu par la formule ne suffit pas à cette équipe.
  return { ...base, kind, checkAccess: kind !== 'COMPARE' && team > QUOTAS_2027[kind].users };
}
