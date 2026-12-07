// Côte d'Ivoire: the entreprenant declares directly on e-Entreprenant. Sankofa One only sends there and answers questions.
import './entreprenantTerms';
import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ArrowRight, ExternalLink, MessageCircle, Send } from 'lucide-react';
import { L, currentAppLang } from './appI18n';
import { COMPANY } from './legal';
import { aiLabel } from './djeliPersona';
import { E_ENTREPRENANT, GUIDE_LIMITS, GUIDE_QUESTIONS } from './eEntreprenant';
import { askEEntreprenantGuide } from './eEntreprenantGuide.functions';

type Msg = { role: 'user' | 'assistant'; content: string };

export function EEntreprenantLink({ small }: { small?: boolean }) {
  return <a className={`c5-btn${small ? ' small' : ''}`} href={E_ENTREPRENANT.url} target="_blank" rel="noopener noreferrer">
    {L('Aller sur e-Entreprenant')} <ExternalLink size={16} />
  </a>;
}

export function EEntreprenantGuide({ onOtherForm }: { onOtherForm?: () => void }) {
  const ask = useServerFn(askEEntreprenantGuide);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const name = aiLabel('CI');
  const full = messages.length >= GUIDE_LIMITS.messages - 1;

  const send = async (q: string) => {
    const question = q.trim().slice(0, GUIDE_LIMITS.chars);
    if (!question || busy || full) return;
    const next = [...messages, { role: 'user' as const, content: question }];
    setMessages(next); setText(''); setBusy(true);
    try {
      const res = await ask({ data: { lang: currentAppLang(), messages: next } });
      setMessages([...next, { role: 'assistant', content: res.ok ? res.text : L(res.text) }]);
    } catch (e) { setMessages([...next, { role: 'assistant', content: /Unauthorized|authorization/i.test(String(e)) ? L('Connecte-toi pour poser ta question au guide. Tu peux aussi aller directement sur e-Entreprenant.') : L('Le guide est momentanément indisponible. Tu peux aller directement sur e-Entreprenant.') }]); }
    finally { setBusy(false); }
  };

  return <section className="c5-panel eent min-w-0 grid-cols-1 [&>*]:min-w-0 [&>*]:break-words">
    <p className="c5-eyebrow">{L('Statut d’entreprenant')} · Côte d’Ivoire</p>
    <h2 className="c5-panel-title">{L('Déclare ton activité sur e-Entreprenant')}</h2>
    <p className="eent-lead">{L('La déclaration est gratuite. Tu t’inscris toi-même sur pde.ci, la plateforme des entreprenants de Côte d’Ivoire, et tu reçois ta carte d’entreprenant.')}</p>
    <div className="c5-actions"><EEntreprenantLink /><span className="eent-site">{E_ENTREPRENANT.site}</span>
      {onOtherForm && <button type="button" className="c5-btn secondary" onClick={onOtherForm}>{L('Choisir une autre forme')}</button>}
    </div>

    <div className="eent-chat min-w-0 grid-cols-1" aria-live="polite">
      <p className="ent-h">{L('Une question avant d’y aller ?')} {name} {L('te répond.')}</p>
      {messages.length === 0 && <div className="eent-chips">{GUIDE_QUESTIONS.map(q => <button key={q} type="button" className="c5-check max-w-full whitespace-normal" disabled={busy} onClick={() => send(L(q))}>{L(q)}</button>)}</div>}
      {messages.map((m, i) => <div key={i} className={`eent-msg ${m.role}`}>
        <span className="eent-who">{m.role === 'user' ? L('Toi') : name}</span>
        <p>{m.content}</p>
        {m.role === 'assistant' && i === messages.length - 1 && <a className="c5-link-inline" href={E_ENTREPRENANT.url} target="_blank" rel="noopener noreferrer">{L('Aller sur e-Entreprenant')} <ArrowRight size={14} /></a>}
      </div>)}
      {busy && <p className="eent-msg assistant eent-typing">{name} {L('écrit…')}</p>}
      {!full ? <form className="eent-form" onSubmit={e => { e.preventDefault(); void send(text); }}>
        <input className="min-w-0" value={text} maxLength={GUIDE_LIMITS.chars} onChange={e => setText(e.target.value)} placeholder={L('Pose ta question (sans donner tes informations personnelles)')} aria-label={L('Ta question')} />
        <button type="submit" className="c5-btn" disabled={busy || !text.trim()} aria-label={L('Envoyer')}><Send size={16} /></button>
      </form> : <p className="eent-lead">{L('Pour la suite, va sur e-Entreprenant ou parle à un conseiller.')}</p>}
      <a className="c5-btn secondary small" href={COMPANY.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} />{L('Parler à un conseiller')}</a>
    </div>
  </section>;
}
