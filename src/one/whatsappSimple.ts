// Presentation only: the same numeric answer reaches the same deterministic rules and PIN gates.
import { keyedChoiceId, waScreenKey } from './whatsappPremium';
const COMMANDS = /\b(?:CAISSE|BILAN|SOS|OFFRES|PROMO|VENTE|MENU|RETOUR|BACK|VOLTAR|VOLVER|ANNULER|CANCEL|CANCELAR|CONTINUER|CONTINUE|CONTINUAR|REPRENDRE|RESUME|LANGUE|LANGUAGE|IDIOMA|PAYS|COUNTRY|PAIS|CARNET|DEVIS|FACTURE|FACTURES|QUOTE|INVOICE|FONCTIONS|FEATURES|FUNCOES|FUNCIONES|RECHERCHE|SEARCH|PESQUISA|BUSCAR|OUVRIR|OPEN|ABRIR|COMPTE|ACCOUNT|CONTA|CUENTA|DJELI|STOP|START|LIER|LINK)\b/g;
/** Do not rewrite links, identifiers, the brand, currency codes or legal acronyms. */
export function simpleWaText(body: string): string {
  return body.split(/(https?:\/\/[^\s]+)/).map((part,i) => i%2 ? part : part.replace(COMMANDS, word => word.toLowerCase())).join('');
}
type Choice = { id: string; label: string };
/** Meta limits: 20 characters on a reply button, 24 on a list row, 72 on its description, 10 rows. */
const BUTTON = 20, ROW = 24, DESC = 72, ROWS = 10;
/** A short title cut between words, never inside one: the full label then goes in the description. */
export function waChoiceTitle(label: string, max: number): string {
  if (label.length <= max) return label;
  const head = label.split(/ [—·:] | \(/)[0]!.trim();
  if (head && head.length <= max) return head;
  let title = '';
  for (const word of head.split(' ')) {
    const next = title ? `${title} ${word}` : word;
    if (next.length > max - 1) break;
    title = next;
  }
  if (!title) for (const char of head) { if (title.length + char.length > max - 1) break; title += char; }
  // Never end on a comma or a lone connector word (« Trésorerie et… »).
  return `${title.replace(/(?:[\s,;]+(?:et|de|des|and|of|y|e))?[\s,;]*$/i, '')}…`;
}
/** Language choices are typed commands; in the picker they send the same command. */
const LANGUAGE_LINE = /^(?:langue|language|idioma) ([1-9]) · (.+)$/;
const LANGUAGES: Choice[] = [{ id: 'langue fr', label: 'Français' }, { id: 'language en', label: 'English' }, { id: 'idioma pt', label: 'Português' }, { id: 'idioma es', label: 'Español' }, { id: 'langue ar', label: 'العربية' }];
function choicesOf(body: string): Choice[] {
  const lines = body.split('\n').map(line => line.trim());
  if (lines.includes('langue FR · language EN · idioma PT · idioma ES · langue AR')) {
    return [...LANGUAGES, ...lines.flatMap(line => { const m = LANGUAGE_LINE.exec(line); return m ? [{ id: `langue ${m[1]}`, label: m[2]!.trim() }] : []; })];
  }
  return lines.flatMap(line => {
    const m = /^([0-9]{1,2}) · (.+)$/.exec(line);
    if (!m) return [];
    const label = m[2]!.replace(/\*/g, '').trim();
    // « 0 · Retour · annuler · menu » is one choice followed by typed commands.
    return [{ id: m[1]!, label: m[1] === '0' ? label.split(' · ')[0]! : label }];
  });
}
/** The text as it leaves: the key carried by its buttons is computed on exactly this. */
export const waSentText = (text: string) => simpleWaText(text).slice(0, 4000);
/** Only an unambiguous, unique numbered list becomes a picker. Typed answers keep working too.
 *  `keyed`: each numbered button carries the message's key, so a tap on an older screen is recognised. */
export function waReplyPayload(to: string, text: string, keyed = false, screen = '') {
  const body = waSentText(text);
  const key = keyed ? waScreenKey(screen ? `${screen}\n${body}` : body) : '';
  const id = (c: string) => (keyed ? keyedChoiceId(key, c) : c);
  const choices = choicesOf(body);
  // Duplicate numbers mean multiple menus in one answer: keep text rather than send a misleading button.
  if (!choices.length || choices.length > ROWS || new Set(choices.map(c => c.id)).size !== choices.length || body.length > 1024) return { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: false, body } };
  // Buttons only when every choice can be read in full; otherwise a list, which shows the whole label.
  if (choices.length <= 3 && choices.every(c => c.label.length <= BUTTON) && new Set(choices.map(c => c.label)).size === choices.length) return { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'interactive', interactive: { type: 'button', body: { text: body }, action: { buttons: choices.map(c => ({ type: 'reply', reply: { id: id(c.id), title: c.label } })) } } };
  const short = choices.map(c => waChoiceTitle(c.label, ROW));
  // Titles that read the same once shortened keep their number, the one written in the message.
  const rows = choices.map((c, i) => { const twin = short.filter(t => t === short[i]).length > 1; const title = twin ? `${c.id} · ${waChoiceTitle(c.label, ROW - c.id.length - 3)}` : short[i]!; return { id: id(c.id), title, ...(title === c.label ? {} : { description: waChoiceTitle(c.label, DESC) }) }; });
  return { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'interactive', interactive: { type: 'list', body: { text: body }, action: { button: (body.match(/[\u0600-\u06FF]/g)?.length ?? 0) > (body.match(/[a-z]/gi)?.length ?? 0) ? '👇 اختر' : '👇 Options', sections: [{ rows }] } } };
}
