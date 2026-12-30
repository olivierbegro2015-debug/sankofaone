import { PRIMARY_PUBLIC_URL } from '@/one/publicUrl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { INITIAL_STATE, type BotState } from './whatsappBot';
import { readTransaction, transactionChoices, transactionTurn } from './whatsappTransaction';
import { sectionFeatures, WA_MENU_PAGE_SIZE, waLabel, type WaLang } from './whatsappTransactionCatalog';
import { defaultCompanyForm } from './countryForms';
import { localTariff } from './countryPresentation';
import { offersDetail } from './whatsappPremium';

/** Local preview of the production state machine: no account, API, model, storage or send. */
export function WhatsAppMenuPreview({ country, lang }: { country: string; lang: WaLang }) {
  const [state, setState] = useState<BotState>(() => transactionTurn({ ...INITIAL_STATE, country, answers: {} }, `LANGUE ${lang}`, null).state);
  const [reply, setReply] = useState(() => transactionTurn(state, 'MENU', null).replies.join('\n\n'));
  const [input, setInput] = useState('');
  const [fictitious, setFictitious] = useState(false);
  const tx = readTransaction(state);
  const send = (command: string) => {
    const turn = transactionTurn(state, command, PRIMARY_PUBLIC_URL, fictitious ? { native: { userId: 'preview-fiction', draftId: crypto.randomUUID(), businesses: [{ id: 'preview-business', name: 'Boutique Démo (fictive)', country, legalForm: defaultCompanyForm(country), activity: 'Commerce fictif', city: 'Ville démo' }] } } : {});
    setState(turn.state);
    const lang = readTransaction(turn.state).lang;
    setReply(turn.action === 'ai'
      ? 'Demande Djeli IA reconnue — cet aperçu ne génère aucune réponse IA et n’envoie aucun message.'
      : turn.action === 'handoff' ? 'Demande de conseiller reconnue — aucun conseiller contacté dans cet aperçu.'
      : turn.action === 'offers' ? offersDetail(turn.offer ?? 1, lang, country, n => localTariff(country, n, lang, null))
      : turn.action === 'carnet' || turn.action === 'sales' || turn.action === 'paystatus' || turn.action === 'promo' ? waLabel(['Cette demande répond avec ton compte dans WhatsApp : rien n’est lu ni écrit dans cet aperçu.', 'In WhatsApp this answers from your account: nothing is read or written in this preview.', 'No WhatsApp responde com a tua conta: nada é lido nem escrito nesta pré-visualização.', 'En WhatsApp responde con tu cuenta: en esta vista no se lee ni escribe nada.', 'في واتساب تأتي الإجابة من حسابك: لا يُقرأ أو يُكتب شيء في هذه المعاينة.'], lang)
      : turn.replies.join('\n\n'));
    setInput('');
  };
  return <section className="c5-chat" aria-label="Essai local des menus WhatsApp" onPointerDown={e => { if (e.target instanceof Element && e.target.closest('button')) e.preventDefault(); }}>
    <span className="c5-badge warm">Aperçu local — aucun envoi</span>
    <Button type="button" variant="outline" aria-pressed={fictitious} onClick={() => { setFictitious(!fictitious); const reset = transactionTurn({ ...INITIAL_STATE, country, answers: {} }, `LANGUE ${lang}`, null); setState(reset.state); setReply(transactionTurn(reset.state, 'MENU', null).replies.join('\n\n')); setInput(''); }}>{fictitious ? 'Compte fictif activé' : 'Tester avec un compte fictif'}</Button>
    <output aria-label="Pays et langue de la conversation">{state.country ?? '—'} · {tx.lang.toUpperCase()} · {tx.mode === 'djeli' ? 'Djeli IA demandé' : 'Sans IA'}</output>
    <div className="c5-bubble whitespace-pre-wrap break-words" role="log" aria-live="polite">{reply.split(/(https:\/\/[^\s]+)/g).map((part, index) => part.startsWith('https://') ? <a key={index} className="underline text-primary" href={part}>{part}</a> : part)}</div>
    <div className="flex flex-wrap gap-2" role="group" aria-label={waLabel(['Choix WhatsApp', 'WhatsApp choices', 'Escolhas WhatsApp', 'Opciones WhatsApp', 'خيارات واتساب'], tx.lang)}>
      {transactionChoices(state).map(choice => <Button key={choice.command} type="button" variant="outline" onClick={() => send(choice.command)}>{choice.command} · {choice.label}</Button>)}
      {tx.section && (tx.page + 1) * WA_MENU_PAGE_SIZE < sectionFeatures(tx.section, state.country).length && <Button type="button" variant="outline" onClick={() => send('SUITE')}>{waLabel(['Suite', 'Next', 'Seguinte', 'Siguiente', 'التالي'], tx.lang)} →</Button>}
      <Button type="button" variant="outline" onClick={() => send('RETOUR')}>← {waLabel(['Retour', 'Back', 'Voltar', 'Volver', 'رجوع'], tx.lang)}</Button>
      <Button type="button" variant="outline" onClick={() => send('FONCTIONS')}>{waLabel(['Toutes les fonctions', 'All features', 'Todas as funções', 'Todas las funciones', 'كل الوظائف'], tx.lang)}</Button>
    </div>
    <form onSubmit={e => { e.preventDefault(); if (input.trim()) send(input); }} className="flex flex-wrap gap-2">
      <input className="c5-input min-w-0 flex-1" aria-label="Message de test WhatsApp" value={input} onChange={e => setInput(e.target.value)} maxLength={500} />
      <Button type="submit" disabled={!input.trim()}>Tester</Button>
    </form>
  </section>;
}