import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { useServerFn } from '@tanstack/react-start';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { askAssistant } from './assistant.functions';
import { LANGUAGES } from './simulator';
import '@/one/simulator.css';

type Msg = { role: 'user' | 'assistant'; content: string };
export function DjeliChat() {
  const ask = useServerFn(askAssistant);
  const [lang, setLang] = useState('fr');
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: 'Bonjour, je suis **Djeli**. Posez-moi vos questions sur la création de votre entreprise, dans votre langue.' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { { const box = end.current?.parentElement; if (box) box.scrollTop = box.scrollHeight; } if (!busy) input.current?.focus({ preventScroll: true }); }, [msgs, busy]);
  async function send() {
    const t = text.trim(); if (!t || busy) return;
    const next = [...msgs, { role: 'user' as const, content: t }];
    setMsgs(next); setText(''); setBusy(true);
    try { const r = await ask({ data: { lang, messages: next.slice(1).slice(-30) } }); setMsgs(m => [...m, { role: 'assistant', content: r.text }]); }
    catch { setMsgs(m => [...m, { role: 'assistant', content: 'Connectez-vous à votre espace Sankofa One pour discuter avec Djeli.' }]); }
    finally { setBusy(false); }
  }
  return <section className="sim-card sim-chat" aria-label="Assistante Djeli">
    <div className="sim-chat-head"><div style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}><span className="sim-avatar" aria-hidden>D</span><div><b>Djeli</b><div className="sim-note">Assistante Sankofa · information générale</div></div></div>
      <select aria-label="Langue" value={lang} onChange={e => setLang(e.target.value)}>{LANGUAGES.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select></div>
    <div className="sim-msgs">{msgs.map((m, i) => <div key={i} className={`sim-msg ${m.role}`}>{m.role === 'assistant' ? <ReactMarkdown>{m.content}</ReactMarkdown> : m.content}</div>)}{busy && <div className="sim-msg assistant sim-note">Djeli écrit…</div>}<div ref={end} /></div>
    <form className="sim-compose" onSubmit={e => { e.preventDefault(); void send(); }}><textarea ref={input} rows={2} value={text} maxLength={4000} placeholder="Écrivez votre question…" onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} /><Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label="Envoyer"><Send /></Button></form>
    <p className="sim-note">Les langues locales sont en cours de validation par des locuteurs natifs. Ne partagez pas de pièce d’identité ici.</p>
  </section>;
}

