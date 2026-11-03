import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { useServerFn } from '@tanstack/react-start';
import { Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { askAssistant, djeliSpeak } from './assistant.functions';
import { LANGUAGES } from './simulator';
import '@/one/simulator.css';

type Msg = { role: 'user' | 'assistant'; content: string };
export function DjeliChat() {
  const ask = useServerFn(askAssistant);
  const speak = useServerFn(djeliSpeak);
  const [voice, setVoice] = useState(true);
  const [listening, setListening] = useState(false);
  const rec = useRef<{ stop: () => void } | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  async function say(t: string) {
    if (!voice) return;
    try { const r = await speak({ data: { text: t.slice(0, 3000) } }); if (r.ok) { player.current?.pause(); player.current = new Audio(r.audio); await player.current.play(); } } catch { /* voix indisponible : le texte reste affiché */ }
  }
  function listen() {
    if (listening) { rec.current?.stop(); return; }
    const W = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!SR) { setMsgs(m => [...m, { role: 'assistant', content: 'La dictée vocale n’est pas disponible sur ce navigateur. Essayez Chrome, ou écrivez votre question.' }]); return; }
    const r = new SR(); r.lang = ({ en: 'en-US', pt: 'pt-PT', es: 'es-ES', ar: 'ar-SA', sw: 'sw-KE', am: 'am-ET', zu: 'zu-ZA', yo: 'yo-NG', ha: 'ha-NG' } as Record<string, string>)[lang] ?? 'fr-FR'; r.interimResults = false;
    r.onresult = (e: any) => { const said = String(e.results[0][0].transcript ?? ''); void send(said); };
    r.onend = () => setListening(false); r.onerror = () => setListening(false);
    rec.current = r; setListening(true); r.start();
  }
  const [lang, setLang] = useState('fr');
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: 'Bonjour, je suis **Djeli**. Posez-moi vos questions sur la création, la gestion, la sécurisation et le développement de votre entreprise, ou sur l’utilisation de Sankofa One, dans votre langue.' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { { const box = end.current?.parentElement; if (box) box.scrollTop = box.scrollHeight; } if (!busy) input.current?.focus({ preventScroll: true }); }, [msgs, busy]);
  async function send(spoken?: string) {
    const t = (spoken ?? text).trim(); if (!t || busy) return;
    const next = [...msgs, { role: 'user' as const, content: t }];
    setMsgs(next); setText(''); setBusy(true);
    try { const r = await ask({ data: { lang, messages: next.slice(1).slice(-30) } }); setMsgs(m => [...m, { role: 'assistant', content: r.text }]); if (r.ok) void say(r.text); }
    catch { setMsgs(m => [...m, { role: 'assistant', content: 'Connectez-vous à votre espace Sankofa One pour discuter avec Djeli.' }]); }
    finally { setBusy(false); }
  }
  return <section className="sim-card sim-chat" aria-label="Assistante Djeli">
    <div className="sim-chat-head"><div style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}><span className="sim-avatar" aria-hidden>D</span><div><b>Djeli</b><div className="sim-note">IA vocale et guide SANKOFA ONE</div></div></div>
      <div style={{ display: 'flex', gap: '.25rem', alignItems: 'center' }}><Button type="button" size="icon" variant="ghost" aria-label={voice ? 'Couper la voix de Djeli' : 'Activer la voix de Djeli'} onClick={() => { setVoice(v => !v); player.current?.pause(); }}>{voice ? <Volume2 /> : <VolumeX />}</Button><select aria-label="Langue" value={lang} onChange={e => setLang(e.target.value)}><optgroup label="Langues internationales">{LANGUAGES.slice(0, 5).map(([c, l]) => <option key={c} value={c}>{l}</option>)}</optgroup><optgroup label="Langues traditionnelles africaines">{[...LANGUAGES.slice(5)].sort((a, b) => a[1].localeCompare(b[1], 'fr')).map(([c, l]) => <option key={c} value={c}>{l}</option>)}</optgroup></select></div></div>
    <div className="sim-msgs">{msgs.map((m, i) => <div key={i} className={`sim-msg ${m.role}`}>{m.role === 'assistant' ? <ReactMarkdown>{m.content}</ReactMarkdown> : m.content}</div>)}{busy && <div className="sim-msg assistant sim-note">Djeli écrit…</div>}<div ref={end} /></div>
    <form className="sim-compose" onSubmit={e => { e.preventDefault(); void send(); }}><textarea ref={input} rows={2} value={text} maxLength={4000} placeholder={listening ? 'Djeli vous écoute…' : 'Écrivez ou appuyez sur le micro…'} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} /><Button type="button" size="icon" variant={listening ? 'default' : 'outline'} aria-label={listening ? 'Arrêter l’écoute' : 'Parler à Djeli'} disabled={busy} onClick={listen}>{listening ? <MicOff /> : <Mic />}</Button><Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label="Envoyer"><Send /></Button></form>
    <p className="sim-note">Les langues traditionnelles sont en cours de validation par des locuteurs natifs. Ne partagez pas de pièce d’identité ici.</p>
  </section>;
}

