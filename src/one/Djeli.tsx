import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { loginHref } from './loginLink';
import { trackUx } from './funnelTrack';
import ReactMarkdown from 'react-markdown';
import { useServerFn } from '@tanstack/react-start';
import { Mic, MicOff, Play, Send, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { askAssistant, djeliSpeak, translateDjeliUi, type DjeliUi } from './assistant.functions';
import { DJELI_COMPOSE, DJELI_EXTRA_FR, djeliActionLabel, djeliChat, djeliCompose } from './djeliCopy';
import { COUNTRY_LANGUAGES, INTERNATIONAL_LANGS, languageName, officialLang } from './simulator';
import { DJELI_ACTIONS, parseDjeliActions, parseDjeliFills } from './djeliActions';
import { savePendingFill } from './djeliFill';
import { localizePersona, personaName, personaSpoken } from './djeliPersona';
import { isModern } from './djeliMessages';
import { nativeTranscribe, nativeVoiceCatalog, nativeVoiceClip } from './nativeVoice.functions';
import { browserAsrLocale, isNativeLang } from './nativeVoice';
import { L } from './appI18n';
import { plainTerms } from './legalGlossary';
import './djeliGuardTerms';
import { COMPANY } from './legal';
import './v5/homeSectionsTerms';
import { isConnectionCut } from './userError';
import { speechText } from './djeliStyle';
import './uxLotETerms';
import '@/one/simulator.css';

const GREETING: Record<string, string> = {
  fr: 'Bonjour, je suis **Djeli**, ton griot IA. Parlons de ton entreprise. Quel est ton projet aujourd’hui ?',
  en: 'Hello, I am **Djeli**, your AI griot. Let’s talk about your business. What is your project today?',
  pt: 'Olá, sou o **Djeli**, o teu griô IA. Vamos falar da tua empresa. Qual é o teu projeto hoje?',
  es: 'Hola, soy **Djeli**, tu griot IA. Hablemos de tu empresa. ¿Cuál es tu proyecto hoy?',
  ar: 'مرحبًا، أنا **دجيلي**، مساعدك الذكي. لنتحدث عن مشروعك. ما هو مشروعك اليوم؟',
};
const greet = (l: string): string => GREETING[l] ?? GREETING['fr'] ?? '';
// Traductions de l'interface en langue traditionnelle : une seule requête par langue, mémorisée sur l'appareil.
const tradCache = new Map<string, Promise<DjeliUi | null>>();
export function useDjeliTradUi(lang: string | undefined): DjeliUi | null {
  const translate = useServerFn(translateDjeliUi);
  const [ui, setUi] = useState<Record<string, DjeliUi>>({});
  useEffect(() => {
    if (!lang || DJELI_COMPOSE[lang] || ui[lang]) return;
    const key = `sankofa.djeliUi.v2.${lang}`;
    try { const c = localStorage.getItem(key); if (c) { setUi(t => ({ ...t, [lang]: JSON.parse(c) as DjeliUi })); return; } } catch { /* stockage indisponible */ }
    let live = true;
    if (!tradCache.has(lang)) tradCache.set(lang, translate({ data: { lang } }).catch(() => null).then(r => { if (!r) tradCache.delete(lang); else try { localStorage.setItem(key, JSON.stringify(r)); } catch { /* ignore */ } return r; }));
    void tradCache.get(lang)?.then(r => { if (r && live) setUi(t => ({ ...t, [lang]: r })); });
    return () => { live = false; };
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  return lang ? ui[lang] ?? null : null;
}
type MsgSource = { id: string; title: string; authority: string; url: string; checkedOn: string; status: 'VERIFIED' | 'TO_CONFIRM' };
type NativeClip = { phraseId: string; intent: string; transcription: string; translationFr: string; dialect: string; url: string; preview?: boolean };
type CatalogPhrase = { id: string; intent: string; role: 'DJELI' | 'USER'; dialect: string; transcription: string; translationFr: string; preview?: boolean };
type Msg = { role: 'user' | 'assistant'; content: string; sources?: MsgSource[]; notice?: string | null; nativeVoice?: NativeClip | null };
export type DjeliChatHandle = { startTopic: (topic: string, mode: 'text' | 'voice') => void; begin: (lang: string, mode: 'text' | 'voice') => void };
export function DjeliChat({ ref, preferredLang, country, businessId, embedded }: { ref?: Ref<DjeliChatHandle>; preferredLang?: string; country?: string; /** Entreprise ouverte : Djeli lit son dossier avec les droits de l'utilisateur (le serveur vérifie). */ businessId?: string | undefined; /** Language is picked by the surrounding panel: hide the duplicate selector. */ embedded?: boolean } = {}) {
  const ask = useServerFn(askAssistant);
  const speak = useServerFn(djeliSpeak);
  const loadCatalog = useServerFn(nativeVoiceCatalog);
  const clipFor = useServerFn(nativeVoiceClip);
  const transcribe = useServerFn(nativeTranscribe);
  const [catalog, setCatalog] = useState<{ lang: string; caps: { asr: boolean; tts: boolean; clips: number }; phrases: CatalogPhrase[] } | null>(null);
  const recorder = useRef<{ stop: () => Promise<{ bytes: Uint8Array; durationMs: number }> } | null>(null);
  const [voice, setVoice] = useState(true);
  const [listening, setListening] = useState(false);
  // Hands-free voice conversation: after a spoken answer, the microphone reopens by itself until the person stops it.
  const loop = useRef(false);
  const listenRef = useRef<() => void>(() => {});
  const rec = useRef<{ stop: () => void } | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const spokenCache = useRef(new Map<string, string>());
  // Voix indisponible ou lecture bloquée : un seul message visible par conversation, le texte reste affiché.
  const voiceWarned = useRef(false);
  function voiceFailure() {
    if (voiceWarned.current) return;
    voiceWarned.current = true;
    setMsgs(m => [...m, { role: 'assistant', content: L('La voix n’a pas pu être lue. Tu peux lire la réponse ci-dessus.') }]);
  }
  function play(url: string) { player.current?.pause(); try { player.current = new Audio(url); void player.current.play().catch(voiceFailure); } catch { voiceFailure(); } }
  async function playPhrase(id: string) { try { const r = await clipFor({ data: { phraseId: id } }); if (r.ok) play(r.url); else voiceFailure(); } catch { voiceFailure(); } }
  async function say(t: string, nv?: NativeClip | null) {
    if (!voice) return;
    // Langue nationale : seulement une vraie voix enregistrée et validée, ou un moteur autorisé ; jamais une imitation.
    if (isNativeLang(lang)) { if (nv?.url) { play(nv.url); return; } if (!catalog?.caps.tts) return; }
    const spoken = speechText(t);
    if (!spoken) return;
    try {
      // Même texte déjà lu dans cette conversation : on rejoue l'audio gardé, sans nouvel appel payant (lot 2).
      const key = `${lang}|${spoken.slice(0, 3000)}`;
      let audio = spokenCache.current.get(key);
      if (!audio) {
        const r = await speak({ data: { text: spoken.slice(0, 3000), lang, ...(businessId ? { businessId } : {}) } });
        if (!r.ok) { voiceFailure(); return; }
        audio = r.audio; spokenCache.current.set(key, audio);
        if (spokenCache.current.size > 8) { const oldest = spokenCache.current.keys().next().value; if (oldest !== undefined) spokenCache.current.delete(oldest); }
      }
      player.current?.pause(); player.current = new Audio(audio);
      // Answer finished: listen again for the next spoken question (browser dictation only).
      player.current.onended = () => { if (loop.current && browserAsrLocale(lang)) listenRef.current(); };
      await player.current.play();
    } catch { voiceFailure(); }
  }
  function listen(topic?: string, l: string = lang, manual = false) {
    if (listening) { if (recorder.current) { void nativeListen(topic, l); return; } if (manual) loop.current = false; rec.current?.stop(); return; }
    // Speaking over the answer stops it at once.
    player.current?.pause();
    if (manual) loop.current = true;
    const locale = browserAsrLocale(l);
    if (!locale) { void nativeListen(topic, l); return; }
    const W = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!SR) { if (topic) setText(c.topicDraft(topic)); setMsgs(m => [...m, { role: 'assistant', content: noDictation }]); input.current?.focus({ preventScroll: true }); return; }
    const r = new SR(); r.lang = locale; r.interimResults = true;
    let sent = false;
    // Words appear in the box while the person speaks; the question leaves as soon as the sentence is complete.
    r.onresult = (e: any) => {
      let said = '', final = false;
      for (let i = 0; i < e.results.length; i++) { said += String(e.results[i][0].transcript ?? ''); if (e.results[i].isFinal) final = true; }
      if (final && !sent && said.trim()) { sent = true; setText(''); void send(topic ? c.spokenTopic(topic, said) : said, l, true); }
      else if (!final) setText(said);
    };
    r.onend = () => setListening(false);
    r.onerror = (e: any) => {
      setListening(false);
      // Silence after a spoken answer simply ends the hands-free conversation, without an error message.
      if (e?.error === 'no-speech' || e?.error === 'aborted') { loop.current = false; return; }
      loop.current = false; if (topic) setText(c.topicDraft(topic)); setMsgs(m => [...m, { role: 'assistant', content: micError }]);
    };
    rec.current = r;
    try { r.start(); setListening(true); } catch { setListening(false); setText(topic ? c.topicDraft(topic) : ''); }
  }
  /** Langue sans dictée du navigateur : moteur autorisé s'il existe, sinon phrases validées ou écrit — jamais la dictée française. */
  async function nativeListen(topic: string | undefined, l: string) {
    if (recorder.current) {
      const r = recorder.current; recorder.current = null; setListening(false); setBusy(true);
      try {
        const { bytes } = await r.stop();
        const { toBase64 } = await import('./voiceRecorder');
        const t = await transcribe({ data: { lang: l, mime: 'audio/wav', audioBase64: toBase64(bytes), ...(businessId ? { businessId } : {}) } });
        setBusy(false);
        if (t.ok && t.text.trim()) { void send(topic ? c.spokenTopic(topic, t.text) : t.text, l, true); return; }
      } catch { /* moteur indisponible */ }
      setBusy(false);
      setMsgs(m => [...m, { role: 'assistant', content: c.noTranscribe(languageName(l)) }]);
      return;
    }
    if (catalog?.lang === l && catalog.caps.asr) {
      try { const { startRecording } = await import('./voiceRecorder'); recorder.current = await startRecording(30_000); setListening(true); return; }
      catch (e) { setMsgs(m => [...m, { role: 'assistant', content: (e as Error).message }]); return; }
    }
    if (topic) setText(c.topicDraft(topic));
    const phrases = catalog?.lang === l && catalog.phrases.some(p => p.role === 'USER');
    setMsgs(m => [...m, { role: 'assistant', content: c.noAsr(languageName(l), Boolean(phrases)) }]);
    input.current?.focus({ preventScroll: true });
  }
  const official = officialLang(country ?? 'CI');
  const tradLangs = COUNTRY_LANGUAGES[country ?? 'CI'] ?? [];
  const [lang, setLang] = useState(preferredLang ?? official);
  useEffect(() => { setLang(preferredLang ?? official); }, [preferredLang, official]);
  const tu = useDjeliTradUi(lang);
  useEffect(() => {
    if (!isNativeLang(lang)) { setCatalog(null); return; }
    let live = true;
    loadCatalog({ data: { lang } }).then(r => { if (live) setCatalog({ lang, ...r }); }).catch(() => { if (live) setCatalog(null); });
    return () => { live = false; };
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const uiRtl = (DJELI_COMPOSE[lang] ? lang : tu ? '' : official) === 'ar';
  const errors: Record<string, { micError: string; noDictation: string }> = {
    fr: DJELI_EXTRA_FR,
    en: { micError: 'The microphone stopped. Try again or type your question.', noDictation: 'Voice input is unavailable in this browser. You can type your question.' },
    pt: { micError: 'O microfone parou. Tenta novamente ou escreve a tua pergunta.', noDictation: 'A entrada por voz não está disponível neste navegador. Podes escrever a tua pergunta.' },
    es: { micError: 'El micrófono se detuvo. Inténtalo otra vez o escribe tu pregunta.', noDictation: 'La entrada de voz no está disponible en este navegador. Puedes escribir tu pregunta.' },
    ar: { micError: 'توقف الميكروفون. حاول مجددًا أو اكتب سؤالك.', noDictation: 'الإدخال الصوتي غير متاح في هذا المتصفح. يمكنك كتابة سؤالك.' },
  };
  const micError = tu?.micError ?? errors[lang]?.micError ?? errors[official]?.micError ?? DJELI_EXTRA_FR.micError, noDictation = tu?.noDictation ?? errors[lang]?.noDictation ?? errors[official]?.noDictation ?? DJELI_EXTRA_FR.noDictation;
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: greet(official) }]);
  // Accueil : langue officielle, puis langue traditionnelle choisie dès que sa traduction est prête.
  // Langue des textes de l'interface : langue moderne choisie, sinon langue officielle du pays (langue traditionnelle : traduction dédiée).
  const textLang = DJELI_COMPOSE[lang] ? lang : official;
  const c = djeliChat(textLang, official);
  const pilotWord = c.pilot, otherModern = c.otherModern;
  const actLabel = (id: keyof typeof DJELI_ACTIONS) => djeliActionLabel(id, textLang, DJELI_ACTIONS[id].label);
  // Le simulateur s'ouvre sur le pays de l'IA, jamais sur la Côte d'Ivoire par défaut.
  const actHref = (id: keyof typeof DJELI_ACTIONS) => id === 'simulator' && country ? `${DJELI_ACTIONS[id].href}?country=${country}` : DJELI_ACTIONS[id].href;
  const aiName = personaName(country, textLang);
  const aiSpoken = personaSpoken(country, textLang);
  const ui = localizePersona(DJELI_COMPOSE[lang] ?? tu ?? djeliCompose(official), country, aiSpoken, tu && !DJELI_COMPOSE[lang] ? lang : textLang);
  const welcome = localizePersona({ w: tu?.greeting ?? greet(textLang) }, country, aiSpoken, tu ? lang : textLang).w;
  useEffect(() => { setMsgs(m => m.length === 1 ? [{ role: 'assistant', content: welcome }] : m); }, [welcome]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  listenRef.current = () => { if (!busy) listen(); };
  const panel = useRef<HTMLElement>(null);
  useEffect(() => () => { loop.current = false; rec.current?.stop(); player.current?.pause(); recorder.current?.stop().catch(() => {}); }, []);
  useEffect(() => { { const box = end.current?.parentElement; if (box) box.scrollTop = box.scrollHeight; } if (!busy) input.current?.focus({ preventScroll: true }); }, [msgs, busy]);
  async function send(spoken?: string, langOverride?: string, viaVoice = false) {
    const t = (spoken ?? text).trim(); if (!t || busy) return;
    // A typed question ends the hands-free voice conversation.
    if (!viaVoice) loop.current = false;
    const next = [...msgs, { role: 'user' as const, content: t }];
    setMsgs(next); setText(''); setBusy(true);
    if (next.filter(m => m.role === 'user').length === 1) trackUx('ux_support_requested', country ? { country } : {});
    try { const r = await ask({ data: { lang: langOverride ?? lang, ...(country ? { country } : {}), ...(businessId ? { businessId } : {}), mode: viaVoice && voice ? 'voice' as const : 'text' as const, messages: next.slice(1).slice(-30).map(({ role, content }) => ({ role, content })) } }); setMsgs(m => [...m, { role: 'assistant', content: r.text, sources: r.sources as MsgSource[], notice: r.notice, nativeVoice: r.nativeVoice ?? null }]); if (r.ok) void say(parseDjeliActions(parseDjeliFills(r.text).text).text, r.nativeVoice ?? null); }
    catch (e) {
      // Réseau coupé : on le dit, et la question reste dans la zone de saisie pour la renvoyer.
      if (isConnectionCut(e)) { setText(t); setMsgs(m => [...m, { role: 'assistant', content: L('La connexion a coupé. Vérifie ton réseau puis renvoie ta question.') }]); return; }
      setMsgs(m => [...m, { role: 'assistant', content: `${c.signIn(aiSpoken)}\n\n[${c.signInCta}](${loginHref(country, 'signin')})` }]);
    }
    finally { setBusy(false); }
  }
  useImperativeHandle(ref, () => ({ startTopic(topic, mode) {
    panel.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
    if (busy || listening) return;
    if (mode === 'voice') { setVoice(true); listen(topic, lang, true); }
    else { void send(c.topicSend(topic)); }
  }, begin(l, mode) {
    setLang(l);
    panel.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
    if (busy || listening) return;
    if (mode === 'voice') { setVoice(true); listen(undefined, l, true); }
    else { setVoice(false); const bc = djeliChat(isModern(l) ? l : official, official); void send(`${bc.beginWrite(personaSpoken(country, isModern(l) ? l : official))}${isModern(l) ? '' : ` (${languageName(l)})`}`, l); }
  } }));
  return <section ref={panel} className={`sim-card sim-chat${embedded ? ' sim-chat-embedded' : ''}`} aria-label={c.conversation(aiName)}>
    <div className="sim-chat-head"><div className="flex items-center gap-2"><span className="sim-avatar" aria-hidden>{aiName.charAt(0)}</span><div><b>{aiName} {L('IA')}</b></div></div>
      <div className="flex min-w-0 items-center gap-1"><Button type="button" size="icon" variant="ghost" aria-label={voice ? c.voiceOff(aiName) : c.voiceOn(aiName)} onClick={() => { setVoice(v => !v); loop.current = false; player.current?.pause(); }}>{voice ? <Volume2 /> : <VolumeX />}</Button>{voice && !isNativeLang(lang) && <small className="djeli-synth">{L('voix de synthèse')}</small>}{!embedded && <select aria-label={c.language} value={lang} onChange={e => setLang(e.target.value)}><option value={official}>{languageName(official)}</option>{tradLangs.map(c => <option key={c} value={c}>{languageName(c)} · {pilotWord}</option>)}<optgroup label={otherModern}>{INTERNATIONAL_LANGS.filter(c => c !== official).map(c => <option key={c} value={c}>{languageName(c)}</option>)}</optgroup></select>}</div></div>
    <div className="sim-msgs" role="log" aria-live="polite" aria-label={c.messages}>{msgs.map((m, i) => <div key={i} className={`sim-msg ${m.role}`}>{m.role === 'assistant' ? (() => { const f = parseDjeliFills(m.content); const p = parseDjeliActions(f.text); return <><ReactMarkdown>{p.text}</ReactMarkdown>{f.fills.length > 0 && <div className="djeli-actions">{f.fills.map((fl, j) => <Button key={j} type="button" size="sm" onClick={() => { const list = Object.entries(fl.values).map(([k, v]) => `• ${k} : ${v}`).join('\n'); if (confirm(c.prefillConfirm(aiSpoken, actLabel(fl.target), list))) { savePendingFill(fl.values); location.assign(actHref(fl.target)); } }}>✎ {c.prefill} : {actLabel(fl.target)}</Button>)}</div>}{(m.sources?.length || m.notice) ? <div className="djeli-sources">{m.sources?.length ? <><b>{c.sources}</b><ol>{m.sources.map(s => <li key={s.id}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> · {s.authority} · {c.checkedOn} {s.checkedOn}{s.status === 'TO_CONFIRM' ? ` · ${c.toConfirm}` : ''}</li>)}</ol></> : null}{m.notice && <small>{m.notice}</small>}{m.notice && <a className="djeli-advisor" href={`${COMPANY.whatsapp}?text=${encodeURIComponent(L('Bonjour, je souhaite parler à un conseiller SANKOFA ONE.'))}`} target="_blank" rel="noopener noreferrer">{L('Parler à un conseiller')}</a>}</div> : null}{(() => { const g = plainTerms(p.text); return g.length ? <details className="djeli-glossary"><summary>{L('Mots expliqués simplement')}</summary><ul>{g.map(t => <li key={t.term}><b>{L(t.term)}</b> : {L(t.plain)}</li>)}</ul></details> : null; })()}{m.nativeVoice && <div className="djeli-native"><Button type="button" size="sm" variant="outline" aria-label={`${c.listenNative} : ${m.nativeVoice.transcription}`} onClick={() => play(m.nativeVoice!.url)}><Play size={14} />{c.nativeVoice}</Button><span><b>{m.nativeVoice.transcription}</b> — « {m.nativeVoice.translationFr} »{m.nativeVoice.preview && <small className="djeli-preview"> · {c.teamPreview}</small>}</span></div>}{p.actions.length > 0 && <div className="djeli-actions">{p.actions.map(a => <Button key={a} type="button" size="sm" variant="outline" onClick={() => { if (confirm(c.confirmAction(actLabel(a)))) location.assign(actHref(a)); }}>✓ {actLabel(a)}</Button>)}</div>}</>; })() : m.content}</div>)}{busy && <div className="sim-msg assistant sim-note">{ui.typing}</div>}<div ref={end} /></div>
    {catalog?.lang === lang && catalog.phrases.some(p => p.role === 'USER') && <div className="djeli-phrases" aria-label={c.recorded(languageName(lang))}><b>{languageName(lang)}</b>{catalog.phrases.filter(p => p.role === 'USER').slice(0, 12).map(p => <span key={p.id} className="djeli-phrase"><Button type="button" size="icon" variant="ghost" aria-label={c.listen(p.transcription)} onClick={() => void playPhrase(p.id)}><Play size={14} /></Button><button type="button" disabled={busy} onClick={() => void send(`${p.transcription} (« ${p.translationFr} »)`)}>{p.transcription}<small>{p.translationFr}{p.preview ? ` · ${c.teamPreview}` : ''}</small></button></span>)}</div>}
    <Button type="button" className="my-3 min-h-14 w-full whitespace-normal" aria-label={listening ? ui.stop : ui.speak} disabled={busy} onClick={() => listen(undefined, lang, true)}>{listening ? <MicOff size={24} /> : <Mic size={24} />}{listening ? ui.listening : ui.speak}</Button>
    <form className="sim-compose" onSubmit={e => { e.preventDefault(); void send(); }}><textarea ref={input} aria-label={ui.label} dir={uiRtl ? 'rtl' : undefined} rows={2} value={text} maxLength={4000} placeholder={listening ? ui.listening : ui.placeholder} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} /><Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label={ui.send}><Send /></Button></form>
  </section>;
}

