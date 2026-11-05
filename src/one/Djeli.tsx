import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import ReactMarkdown from 'react-markdown';
import { useServerFn } from '@tanstack/react-start';
import { Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { askAssistant, djeliSpeak, translateDjeliUi, type DjeliUi } from './assistant.functions';
import { DJELI_COMPOSE, djeliCompose } from './djeliCopy';
import { COUNTRY_LANGUAGES, INTERNATIONAL_LANGS, languageName, officialLang } from './simulator';
import { DJELI_ACTIONS, parseDjeliActions, parseDjeliFills } from './djeliActions';
import { savePendingFill } from './djeliFill';
import '@/one/simulator.css';

const GREETING: Record<string, string> = {
  fr: 'Bonjour, je suis **Djeli**, ton griot IA. Parlons de ton entreprise. Quel est ton projet aujourd’hui ?',
  en: 'Hello, I am **Djeli**, your AI griot. Let’s talk about your business. What is your project today?',
  pt: 'Olá, sou o **Djeli**, o teu griô IA. Vamos falar da tua empresa. Qual é o teu projeto hoje?',
  es: 'Hola, soy **Djeli**, tu griot IA. Hablemos de tu empresa. ¿Cuál es tu proyecto hoy?',
  ar: 'مرحبًا، أنا **دجيلي**، الراوي الذكي الخاص بك. لنتحدث عن مشروعك. ما هو مشروعك اليوم؟',
};
const greet = (l: string): string => GREETING[l] ?? GREETING['fr'] ?? '';
type Msg = { role: 'user' | 'assistant'; content: string };
export type DjeliChatHandle = { startTopic: (topic: string, mode: 'text' | 'voice') => void; begin: (lang: string, mode: 'text' | 'voice') => void };
export function DjeliChat({ ref, preferredLang, country }: { ref?: Ref<DjeliChatHandle>; preferredLang?: string; country?: string } = {}) {
  const ask = useServerFn(askAssistant);
  const speak = useServerFn(djeliSpeak);
  const translateUi = useServerFn(translateDjeliUi);
  const [voice, setVoice] = useState(true);
  const [listening, setListening] = useState(false);
  const rec = useRef<{ stop: () => void } | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  async function say(t: string) {
    if (!voice) return;
    try { const r = await speak({ data: { text: t.slice(0, 3000), lang } }); if (r.ok) { player.current?.pause(); player.current = new Audio(r.audio); await player.current.play(); } } catch { /* voix indisponible : le texte reste affiché */ }
  }
  function listen(topic?: string, l: string = lang) {
    if (listening) { rec.current?.stop(); return; }
    const W = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!SR) { if (topic) setText(`Je souhaite parler de : ${topic}. `); setMsgs(m => [...m, { role: 'assistant', content: 'La dictée vocale n’est pas disponible sur ce navigateur. Tu peux écrire ta question ci-dessous.' }]); input.current?.focus({ preventScroll: true }); return; }
    const r = new SR(); r.lang = ({ en: 'en-US', pt: 'pt-PT', es: 'es-ES', ar: 'ar-SA', sw: 'sw-KE', am: 'am-ET', zu: 'zu-ZA', yo: 'yo-NG', ha: 'ha-NG' } as Record<string, string>)[l] ?? 'fr-FR'; r.interimResults = false;
    r.onresult = (e: any) => { const said = String(e.results[0][0].transcript ?? ''); if (said.trim()) void send(topic ? `Sujet : ${topic}. ${said}` : said, l); };
    r.onend = () => setListening(false); r.onerror = () => { setListening(false); if (topic) setText(`Je souhaite parler de : ${topic}. `); setMsgs(m => [...m, { role: 'assistant', content: 'L’écoute a été interrompue ou le microphone est indisponible. Réessaie ou écris ta question.' }]); };
    rec.current = r;
    try { r.start(); setListening(true); } catch { setListening(false); setText(topic ? `Je souhaite parler de : ${topic}. ` : ''); }
  }
  const official = officialLang(country ?? 'CI');
  const tradLangs = COUNTRY_LANGUAGES[country ?? 'CI'] ?? [];
  const [lang, setLang] = useState(preferredLang ?? official);
  useEffect(() => { setLang(preferredLang ?? official); }, [preferredLang, official]);
  // Textes sous la conversation : langue moderne → dictionnaire ; langue traditionnelle → traduction mémorisée.
  const [tradUi, setTradUi] = useState<Record<string, DjeliUi>>({});
  useEffect(() => {
    if (DJELI_COMPOSE[lang] || tradUi[lang]) return;
    const key = `sankofa.djeliUi.v1.${lang}`;
    try { const c = localStorage.getItem(key); if (c) { setTradUi(t => ({ ...t, [lang]: JSON.parse(c) as DjeliUi })); return; } } catch { /* stockage indisponible */ }
    let live = true;
    void translateUi({ data: { lang, source: DJELI_COMPOSE['fr']! } }).then(r => { if (!r || !live) return; setTradUi(t => ({ ...t, [lang]: r })); try { localStorage.setItem(key, JSON.stringify(r)); } catch { /* ignore */ } }).catch(() => { /* non connecté : langue officielle */ });
    return () => { live = false; };
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const ui = DJELI_COMPOSE[lang] ?? tradUi[lang] ?? djeliCompose(official);
  const uiRtl = (DJELI_COMPOSE[lang] ? lang : tradUi[lang] ? '' : official) === 'ar';
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: greet(official) }]);
  useEffect(() => { setMsgs(m => m.length === 1 ? [{ role: 'assistant', content: greet(official) }] : m); }, [official]);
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
    try { const r = await ask({ data: { lang: langOverride ?? lang, ...(country ? { country } : {}), messages: next.slice(1).slice(-30) } }); setMsgs(m => [...m, { role: 'assistant', content: r.text }]); if (r.ok) void say(parseDjeliActions(parseDjeliFills(r.text).text).text); }
    catch { setMsgs(m => [...m, { role: 'assistant', content: 'Connecte-toi à ton espace Sankofa One pour discuter avec Djeli.' }]); }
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
  return <section ref={panel} className="sim-card sim-chat" aria-label="Conversation avec Djeli">
    <div className="sim-chat-head"><div className="flex items-center gap-2"><span className="sim-avatar" aria-hidden>D</span><div><b>Djeli</b><div className="sim-note">IA vocale et guide SANKOFA ONE</div></div></div>
      <div className="flex min-w-0 items-center gap-1"><Button type="button" size="icon" variant="ghost" aria-label={voice ? 'Couper la voix de Djeli' : 'Activer la voix de Djeli'} onClick={() => { setVoice(v => !v); player.current?.pause(); }}>{voice ? <Volume2 /> : <VolumeX />}</Button><select aria-label="Langue" value={lang} onChange={e => setLang(e.target.value)}><optgroup label="Langue officielle"><option value={official}>{languageName(official)}</option></optgroup><optgroup label="Autres langues modernes">{INTERNATIONAL_LANGS.filter(c => c !== official).map(c => <option key={c} value={c}>{languageName(c)}</option>)}</optgroup>{tradLangs.length > 0 && <optgroup label="Langues traditionnelles du pays">{tradLangs.map(c => <option key={c} value={c}>{languageName(c)}</option>)}</optgroup>}</select></div></div>
    <div className="sim-msgs" role="log" aria-live="polite" aria-label="Messages">{msgs.map((m, i) => <div key={i} className={`sim-msg ${m.role}`}>{m.role === 'assistant' ? (() => { const f = parseDjeliFills(m.content); const p = parseDjeliActions(f.text); return <><ReactMarkdown>{p.text}</ReactMarkdown>{f.fills.length > 0 && <div className="djeli-actions">{f.fills.map((fl, j) => <Button key={j} type="button" size="sm" onClick={() => { const list = Object.entries(fl.values).map(([k, v]) => `• ${k} : ${v}`).join('\n'); if (confirm(`Djeli va préremplir « ${DJELI_ACTIONS[fl.target].label} » :\n${list}\n\nTu vérifieras et confirmeras avant l’envoi.`)) { savePendingFill(fl.values); location.assign(DJELI_ACTIONS[fl.target].href); } }}>✎ Préremplir : {DJELI_ACTIONS[fl.target].label}</Button>)}</div>}{p.actions.length > 0 && <div className="djeli-actions">{p.actions.map(a => <Button key={a} type="button" size="sm" variant="outline" onClick={() => { if (confirm(`Confirmer : ${DJELI_ACTIONS[a].label} ?`)) location.assign(DJELI_ACTIONS[a].href); }}>✓ {DJELI_ACTIONS[a].label}</Button>)}</div>}</>; })() : m.content}</div>)}{busy && <div className="sim-msg assistant sim-note">{ui.typing}</div>}<div ref={end} /></div>
    <form className="sim-compose" onSubmit={e => { e.preventDefault(); void send(); }}><textarea ref={input} aria-label={ui.label} dir={uiRtl ? 'rtl' : undefined} rows={2} value={text} maxLength={4000} placeholder={listening ? ui.listening : ui.placeholder} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} /><Button type="button" size="icon" variant={listening ? 'default' : 'outline'} aria-label={listening ? ui.stop : ui.speak} disabled={busy} onClick={() => listen()}>{listening ? <MicOff /> : <Mic />}</Button><Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label={ui.send}><Send /></Button></form>
    <p className="sim-note" dir={uiRtl ? 'rtl' : undefined}>{ui.note}</p>
  </section>;
}

