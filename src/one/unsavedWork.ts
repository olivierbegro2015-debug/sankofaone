// Travail en cours non enregistré (formulaires du parcours de création) : le changement de pays demande confirmation.
// Module sans dépendance navigateur ; aucune donnée n'est stockée, seulement les noms des formulaires ouverts.
const open = new Set<string>();
export const UNSAVED_PROMPT = 'Tes changements ne sont pas encore enregistrés. Tu quittes quand même ?';
export function setUnsaved(key: string, unsaved: boolean) { if (unsaved) open.add(key); else open.delete(key); }
export const hasUnsavedWork = () => open.size > 0;
/** true si on peut quitter : rien en cours, ou la personne confirme. */
export function confirmLeave(ask: (message: string) => boolean, message = UNSAVED_PROMPT): boolean { return !hasUnsavedWork() || ask(message); }
