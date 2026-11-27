// Prepared USSD menu (NOT active: no route, no operator short code yet). Pure state machine over the
// operator's "1*2*…" input; it never reads data itself — dossier lookup is returned as an action for later wiring.
import { COMPANY } from './legal';

export type UssdReply =
  | { kind: 'CON' | 'END'; text: string }
  | { kind: 'LOOKUP_DOSSIER'; reference: string };

export const USSD_ENABLED = false;

const MAIN = 'Sankofa One\n1. Suivre mon dossier\n2. Les étapes de création\n3. Nous contacter';
const STEPS = 'Étapes :\n1. Dossier enregistré\n2. Vérification Legalis Africa\n3. Dépôt\n4. Preuve officielle';
const REF = /^[A-Z0-9-]{4,24}$/;

export function ussdMenu(input: string): UssdReply {
  const parts = input.trim() === '' ? [] : input.split('*').map(p => p.trim());
  if (!parts.length) return { kind: 'CON', text: MAIN };
  const [choice, ...rest] = parts;
  if (choice === '1') {
    if (!rest.length) return { kind: 'CON', text: 'Entre la référence de ton dossier :' };
    const ref = (rest[0] ?? '').toUpperCase();
    return REF.test(ref) ? { kind: 'LOOKUP_DOSSIER', reference: ref } : { kind: 'END', text: 'Référence invalide. Réessaie.' };
  }
  if (choice === '2') return { kind: 'END', text: STEPS };
  if (choice === '3') return { kind: 'END', text: `WhatsApp : ${COMPANY.whatsappNumber}` };
  return { kind: 'END', text: 'Choix invalide.' };
}
