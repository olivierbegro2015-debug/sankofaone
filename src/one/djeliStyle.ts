// Conversation style of the assistant (written and spoken) and the cleaning of an answer before it is read aloud.
// Browser-safe and pure: shared by the server prompt and the chat.
export type DjeliMode = 'text' | 'voice';

const COMMON = `Style de conversation : parle comme une personne bienveillante qui connaît bien le sujet. Va droit au but : réponds d'abord à la question en une phrase simple, puis donne au plus 2 ou 3 points utiles. Une seule question à la fois pour avancer, à la fin, quand il manque une information. Pas de jargon : si un mot juridique est nécessaire, explique-le en quelques mots. Ne répète pas ce que tu as déjà dit dans la conversation et ne redemande jamais une information que l'utilisateur a déjà donnée (pays, forme, activité, nom…) : reprends-la de l'historique, ne recommence pas par une salutation après le premier message, ne t'excuse pas inutilement. Si la demande est floue, propose 2 ou 3 choix concrets au lieu d'une longue explication.`;
const TEXT = `Mode écrit : 2 à 4 phrases courtes ; une petite liste à puces seulement si elle aide (3 éléments maximum) ; pas de titres ni de tableaux.`;
const VOICE = `Mode vocal : ta réponse est lue à voix haute. 1 à 3 phrases courtes, à l'oral, sans liste, sans titre, sans lien, sans symbole, sans abréviation ; écris les montants en toutes lettres ou simplement (« vingt mille francs CFA ») ; termine par une question courte seulement s'il manque une information pour avancer. Les balises [[…]] et les renvois [S1] restent permis à la fin, ils ne sont pas lus.`;

export function conversationStyle(mode: DjeliMode = 'text'): string {
  return `\n${COMMON}\n${mode === 'voice' ? VOICE : TEXT}`;
}

/** Text actually spoken: no markdown, links, source markers, action tags or emojis. */
export function speechText(text: string): string {
  return text
    .replace(/\[\[[^\]]*\]\]/g, ' ')
    .replace(/\[S\d+\]/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/`+/g, '')
    .replace(/(\*\*|__|\*|_|~~)(?=\S)([^*_~]+?)\1/g, '$2')
    .replace(/^\s{0,3}(#{1,6}|>|[-*•]|\d+[.)])\s+/gm, '')
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '')
    .replace(/\s*\n+\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}
