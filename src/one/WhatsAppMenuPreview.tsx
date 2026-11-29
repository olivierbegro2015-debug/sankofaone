import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { INITIAL_STATE, type BotState } from './whatsappBot';
import { readTransaction, transactionTurn } from './whatsappTransaction';
import type { WaLang } from './whatsappTransactionCatalog';

/** Local preview of the production state machine: no account, API, model, storage or send. */
export function WhatsAppMenuPreview({ country, lang }: { country: string; lang: WaLang }) {
  const [state, setState] = useState<BotState>(() => transactionTurn({ ...INITIAL_STATE, country, answers: {} }, `LANGUE ${lang}`, null).state);
  const [reply, setReply] = useState(() => transactionTurn(state, 'MENU', null).replies.join('\n\n'));
  const [input, setInput] = useState('');
  const tx = readTransaction(state);
  const send = (command: string) => {
    const turn = transactionTurn(state, command, 'https://www.sankofaone.com');
    setState(turn.state);
    setReply(turn.action === 'ai'
      ? 'Demande Djeli reconnue — cet aperçu ne génère aucune réponse IA et n’envoie aucun message.'
      : turn.action === 'handoff' ? 'Demande de conseiller reconnue — aucun conseiller contacté dans cet aperçu.' : turn.replies.join('\n\n'));
    setInput('');
  };
  return <section className="c5-chat" aria-label="Essai local des menus WhatsApp">
    <span className="c5-badge warm">Aperçu local — aucun envoi</span>
    <output aria-label="Pays et langue de la conversation">{state.country ?? '—'} · {tx.lang.toUpperCase()} · {tx.mode === 'djeli' ? 'Djeli demandé' : 'Sans IA'}</output>
    <div className="c5-bubble whitespace-pre-wrap break-words" role="log" aria-live="polite">{reply}</div>
    <form onSubmit={e => { e.preventDefault(); if (input.trim()) send(input); }} className="flex flex-wrap gap-2">
      <input className="c5-input min-w-0 flex-1" aria-label="Message de test WhatsApp" value={input} onChange={e => setInput(e.target.value)} maxLength={500} />
      <Button type="submit" disabled={!input.trim()}>Tester</Button>
    </form>
  </section>;
}