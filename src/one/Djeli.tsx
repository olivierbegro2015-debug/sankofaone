import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import ReactMarkdown from 'react-markdown';
import { useServerFn } from '@tanstack/react-start';
import { Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { askAssistant, djeliSpeak } from './assistant.functions';
import { LANGUAGES, languageName } from './simulator';
import { DJELI_ACTIONS, parseDjeliActions, parseDjeliFills } from './djeliActions';
import { savePendingFill } from './djeliFill';
import '@/one/simulator.css';

type Msg = { role: 'user' | 'assistant'; content: string };
export type DjeliChatHandle = { startTopic: (topic: string, mode: 'text' | 'voice') => void; begin: (lang: string, mode: 'text' | 'voice') => void };
export function DjeliChat({ ref, preferredLang }: { ref?: Ref<DjeliChatHandle>; preferredLang?: string } = {}) {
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
  function listen(topic?: string, l: string = lang) {
    if (listening) { rec.current?.stop(); return; }
    const W = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!SR) { if (topic) setText(`Je souhaite parler de : ${topic}. `); setMsgs(m => [...m, { role: 'assistant', content: 'La dictée vocale n’est pas disponible sur ce navigateur. Vous pouvez écrire votre question ci-dessous.' }]); input.current?.focus({ preventScroll: true }); return; }
    const r = new SR(); r.lang = ({ en: 'en-US', pt: 'pt-PT', es: 'es-ES', ar: 'ar-SA', sw: 'sw-KE', am: 'am-ET', zu: 'zu-ZA', yo: 'yo-NG', ha: 'ha-NG' } as Record<string, string>)[l] ?? 'fr-FR'; r.interimResults = false;
    r.onresult = (e: any) => { const said = String(e.results[0][0].transcript ?? ''); if (said.trim()) void send(topic ? `Sujet : ${topic}. ${said}` : said, l); };
    r.onend = () => setListening(false); r.onerror = () => { setListening(false); if (topic) setText(`Je souhaite parler de : ${topic}. `); setMsgs(m => [...m, { role: 'assistant', content: 'L’écoute a été interrompue ou le microphone est indisponible. Réessayez ou écrivez votre question.' }]); };
    rec.current = r;
    try { r.start(); setListening(true); } catch { setListening(false); setText(topic ? `Je souhaite parler de : ${topic}. ` : ''); }
  }
  const [lang, setLang] = useState('fr');
  useEffect(() => { if (preferredLang) setLang(preferredLang); }, [preferredLang]);
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: 'Bonjour, je suis **Djeli**. Posez-moi vos questions sur la création, la gestion, la sécurisation et le développement de votre entreprise, ou sur l’utilisation de Sankofa One, dans votre langue.' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => () => { rec.current?.stop(); player.current?.pause(); }, []);
  useEffect(() => { { const box = end.current?.parentElement; if (box) box.scrollTop = box.scrollHeight; } if (!busy) input.current?.focus({ preventScroll: true }); }, [msgs, busy]);
  async function send(spoken?: string, langOverride?: string) {
    const t = (spoken ?? text).trim(); if (!t || busy) return;
    const next = [...msgs, { role: 'user' as const, content: t }];
    setMsgs(next); setText(''); setBusy(true);
    try { const r = await ask({ data: { lang: langOverride ?? lang, messages: next.slice(1).slice(-30) } }); setMsgs(m => [...m, { role: 'assistant', content: r.text }]); if (r.ok) void say(parseDjeliActions(parseDjeliFills(r.text).text).text); }
    catch { setMsgs(m => [...m, { role: 'assistant', content: 'Connectez-vous à votre espace Sankofa One pour discuter avec Djeli.' }]); }
    finally { setBusy(false); }
  }
  useImperativeHandle(ref, () => ({ startTopic(topic, mode) {
    panel.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
    if (busy || listening) return;
    if (mode === 'voice') { setVoice(true); listen(topic); }
    else { void send(`Je souhaite parler de : ${topic}. Guide-moi et pose-moi une première question pour comprendre mon besoin.`); }
  }, begin(l, mode) {
    setLang(l);
    panel.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
    if (busy || listening) return;
    if (mode === 'voice') { setVoice(true); listen(undefined, l); }
    else { setVoice(false); void send(`Bonjour Djeli, je veux discuter par écrit en ${languageName(l)}. Salue-moi dans cette langue et demande-moi comment tu peux m'aider.`, l); }
  } }));
  return <section ref={panel} className="sim-card sim-chat" aria-label="Assistante Djeli">
    <div className="sim-chat-head"><div style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}><span className="sim-avatar" aria-hidden>D</span><div><b>Djeli</b><div className="sim-note">IA vocale et guide SANKOFA ONE</div></div></div>
      <div style={{ display: 'flex', gap: '.25rem', alignItems: 'center' }}><Button type="button" size="icon" variant="ghost" aria-label={voice ? 'Couper la voix de Djeli' : 'Activer la voix de Djeli'} onClick={() => { setVoice(v => !v); player.current?.pause(); }}>{voice ? <Volume2 /> : <VolumeX />}</Button><select aria-label="Langue" value={lang} onChange={e => setLang(e.target.value)}><optgroup label="Langues internationales">{LANGUAGES.slice(0, 5).map(([c, l]) => <option key={c} value={c}>{l}</option>)}</optgroup><optgroup label="Langues traditionnelles africaines">{[...LANGUAGES.slice(5)].sort((a, b) => a[1].localeCompare(b[1], 'fr')).map(([c, l]) => <option key={c} value={c}>{l}</option>)}</optgroup></select></div></div>
    <div className="sim-msgs">{msgs.map((m, i) => <div key={i} className={`sim-msg ${m.role}`}>{m.role === 'assistant' ? (() => { const f = parseDjeliFills(m.content); const p = parseDjeliActions(f.text); return <><ReactMarkdown>{p.text}</ReactMarkdown>{f.fills.length > 0 && <div className="djeli-actions">{f.fills.map((fl, j) => <Button key={j} type="button" size="sm" onClick={() => { const list = Object.entries(fl.values).map(([k, v]) => `• ${k} : ${v}`).join('\n'); if (confirm(`Djeli va préremplir « ${DJELI_ACTIONS[fl.target].label} » :\n${list}\n\nVous vérifierez et confirmerez avant l’envoi.`)) { savePendingFill(fl.values); location.assign(DJELI_ACTIONS[fl.target].href); } }}>✎ Préremplir : {DJELI_ACTIONS[fl.target].label}</Button>)}</div>}{p.actions.length > 0 && <div className="djeli-actions">{p.actions.map(a => <Button key={a} type="button" size="sm" variant="outline" onClick={() => { if (confirm(`Confirmer : ${DJELI_ACTIONS[a].label} ?`)) location.assign(DJELI_ACTIONS[a].href); }}>✓ {DJELI_ACTIONS[a].label}</Button>)}</div>}</>; })() : m.content}</div>)}{busy && <div className="sim-msg assistant sim-note">Djeli écrit…</div>}<div ref={end} /></div>
    <form className="sim-compose" onSubmit={e => { e.preventDefault(); void send(); }}><textarea ref={input} aria-label="Votre message à Djeli" rows={2} value={text} maxLength={4000} placeholder={listening ? 'Djeli vous écoute…' : 'Écrivez ou appuyez sur le micro…'} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} /><Button type="button" size="icon" variant={listening ? 'default' : 'outline'} aria-label={listening ? 'Arrêter l’écoute' : 'Parler à Djeli'} disabled={busy} onClick={() => listen()}>{listening ? <MicOff /> : <Mic />}</Button><Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label="Envoyer"><Send /></Button></form>
    <p className="sim-note">Les langues traditionnelles sont en cours de validation par des locuteurs natifs. Ne partagez pas de pièce d’identité ici.</p>
  </section>;
}

