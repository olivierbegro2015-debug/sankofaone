// Simulateur en langue traditionnelle : choix de la langue, textes sous chaque question, écoute et réponse à voix haute.
// Sans IA : texte et voix validés par un locuteur (bibliothèque des voix natives, comptes connectés).
// Avec IA : traduction pilote affichée comme telle ; voix seulement par un moteur autorisé ; dictée du navigateur quand elle existe.
// Le choix final se fait toujours en touchant la réponse : la voix ne valide jamais seule.
import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Languages, Mic, MicOff, Play } from 'lucide-react';
import { L } from './appI18n';
import { languageName } from './simulator';
import { matchSpoken, simTradLangs, validatedFor } from './simulatorTrad';
import { translateSimulatorTrad } from './simulatorTrad.functions';
import { nativeTranscribe, nativeVoiceCatalog, nativeVoiceClip } from './nativeVoice.functions';
import { browserAsrLocale, isNativeLang } from './nativeVoice';
import { djeliSpeak } from './assistant.functions';
import { personaName } from './djeliPersona';
import './simTradTerms';

type Phrase = { id: string; translationFr: string; transcription: string };
type Catalog = { caps: { asr: boolean; tts: boolean; clips: number }; phrases: Phrase[] };
export type SimTrad = {
  lang: string;
  /** Text in the traditional language: validated first, else the pilot AI translation, else null. */
  text: (fr: string) => { text: string; validated: boolean; phraseId?: string } | null;
  status: 'loading' | 'ready' | 'failed';
  catalog: Catalog | null;
};

/** Voice on (Olivier, 24/11/2026 18:38): plays only speaker-validated clips or an engine with verified rights; never a generic synthetic voice. */
export const SIM_TRAD_VOICE_ENABLED = true as boolean;

const STORE = 'sankofa.simTradLang';
const memo = new Map<string, Record<string, string>>();

export function useSimTrad(country: string): { trad: SimTrad | null; lang: string | null; setLang: (l: string | null) => void; langs: string[] } {
  const langs = simTradLangs(country);
  const [lang, setLangState] = useState<string | null>(null);
  const [rows, setRows] = useState<Record<string, string> | null>(null);
  const [status, setStatus] = useState<SimTrad['status']>('loading');
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const translate = useServerFn(translateSimulatorTrad);
  const loadCatalog = useServerFn(nativeVoiceCatalog);
  useEffect(() => { try { const l = sessionStorage.getItem(STORE); if (l && langs.includes(l)) setLangState(l); } catch { /* ignore */ } }, [country]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (lang && !langs.includes(lang)) setLangState(null); }, [country]); // eslint-disable-line react-hooks/exhaustive-deps
  const setLang = (l: string | null) => { setLangState(l); try { if (l) sessionStorage.setItem(STORE, l); else sessionStorage.removeItem(STORE); } catch { /* ignore */ } };
  useEffect(() => {
    setRows(null); setCatalog(null);
    if (!lang) return;
    let live = true;
    const key = `sankofa.simTrad.v1.${lang}`;
    const cached = memo.get(lang) ?? (() => { try { const c = localStorage.getItem(key); return c ? JSON.parse(c) as Record<string, string> : null; } catch { return null; } })();
    if (cached) { setRows(cached); setStatus('ready'); }
    else {
      setStatus('loading');
      void translate({ data: { lang } }).then(r => {
        if (!live) return;
        if (r.ok) { memo.set(lang, r.rows); try { localStorage.setItem(key, JSON.stringify(r.rows)); } catch { /* ignore */ } setRows(r.rows); setStatus('ready'); }
        else setStatus('failed');
      }).catch(() => { if (live) setStatus('failed'); });
    }
    // Phrases validées : lues seulement avec un compte connecté (règle de la bibliothèque des voix).
    if (isNativeLang(lang)) void import('@/integrations/supabase/client').then(({ supabase }) => supabase.auth.getSession()).then(({ data }) => {
      if (!live || !data.session) return;
      return loadCatalog({ data: { lang } }).then(c => { if (live) setCatalog(c as Catalog); });
    }).catch(() => {});
    return () => { live = false; };
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const trad: SimTrad | null = lang ? {
    lang, status, catalog,
    text: fr => {
      const v = catalog ? validatedFor(catalog.phrases, fr) : undefined;
      if (v) return { text: v.transcription, validated: true, phraseId: v.id };
      const t = rows?.[fr];
      return t ? { text: t, validated: false } : null;
    },
  } : null;
  return { trad, lang, setLang, langs };
}

/** « Dans ma langue » : the country's traditional languages, with what each way can do. */
export function SimTradPicker({ country, langs, lang, setLang, trad }: { country: string; langs: string[]; lang: string | null; setLang: (l: string | null) => void; trad: SimTrad | null }) {
  if (!langs.length) return null;
  const ai = personaName(country, 'fr');
  return <section className="c5-panel sim-trad" aria-label={L('Dans ma langue')}>
    <p className="sim-trad-title"><Languages size={16} aria-hidden />{L('Fais le test dans ta langue')}</p>
    <div className="c5-chips-row" role="group" aria-label={L('Dans ma langue')}>
      {langs.map(l => <button key={l} type="button" className="c5-opt c5-opt-sm" aria-pressed={lang === l} onClick={() => setLang(lang === l ? null : l)}>{languageName(l)}</button>)}
    </div>
    {trad && <p className="sim-small" role="status">
      {trad.status === 'loading' ? L('Traduction en préparation…') : trad.status === 'failed' && !trad.catalog?.phrases.length ? L('Traduction indisponible pour le moment. Tu peux parler à l’assistant dans cette langue.') : trad.catalog?.phrases.length ? L('Textes validés par un locuteur quand ils existent, sinon traduction IA pilote, pas encore relue.') : L('Traduction IA pilote, pas encore relue. Le résultat du test ne change pas.')}
      {' '}<a href={`/djeli?country=${country}&lang=${trad.lang}`}>{L('Parler à')} {ai} {L('dans cette langue')} →</a>
    </p>}
  </section>;
}

/** Traditional-language line under a modern text, with a listen button when a real voice exists. */
export function TradLine({ trad, fr, as = 'span' }: { trad: SimTrad | null; fr: string; as?: 'span' | 'p' }) {
  const t = trad?.text(fr);
  if (!trad || !t) return null;
  const Tag = as;
  return <Tag className="sim-trad-line" lang={trad.lang}>{t.text}{t.validated && <small className="sim-trad-ok"> · {L('validé')}</small>}<Listen trad={trad} fr={fr} /></Tag>;
}

function Listen({ trad, fr }: { trad: SimTrad; fr: string }) {
  const clipFor = useServerFn(nativeVoiceClip);
  const speak = useServerFn(djeliSpeak);
  const [failed, setFailed] = useState(false);
  const t = trad.text(fr);
  // Voix : enregistrement validé, sinon moteur autorisé pour cette langue ; jamais une voix de synthèse générale.
  const can = SIM_TRAD_VOICE_ENABLED && (Boolean(t?.phraseId) || Boolean(trad.catalog?.caps.tts && t));
  if (!can || failed) return null;
  const play = async (e: React.MouseEvent) => {
    e.stopPropagation(); e.preventDefault();
    try {
      const url = t?.phraseId ? (await clipFor({ data: { phraseId: t.phraseId } })).url : (await speak({ data: { text: t!.text.slice(0, 3000), lang: trad.lang } })).audio;
      if (!url) { setFailed(true); return; }
      await new Audio(url).play();
    } catch { setFailed(true); }
  };
  return <span role="button" tabIndex={0} className="sim-trad-listen" aria-label={`${L('Écouter')} : ${t?.text ?? ''}`} onClick={e => void play(e)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') void play(e as unknown as React.MouseEvent); }}><Play size={13} aria-hidden /></span>;
}

/** « Je réponds à voix haute » : dictation (browser or authorized engine), then the matching answer is highlighted to be touched. */
export function SpeakAnswer({ trad, options, onHeard }: { trad: SimTrad | null; options: { code: string; texts: string[] }[]; onHeard: (code: string | null) => void }) {
  const transcribe = useServerFn(nativeTranscribe);
  const [state, setState] = useState<'idle' | 'listening' | 'busy'>('idle');
  const [said, setSaid] = useState('');
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopRef.current?.(), []);
  if (!trad || !SIM_TRAD_VOICE_ENABLED) return null;
  const locale = browserAsrLocale(trad.lang);
  const engine = Boolean(trad.catalog?.caps.asr);
  if (!locale && !engine) return null;
  const done = (text: string) => { setSaid(text); onHeard(matchSpoken(text, options)); setState('idle'); };
  const start = async () => {
    if (state === 'listening') { stopRef.current?.(); return; }
    setSaid(''); onHeard(null);
    if (locale) {
      const W = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
      const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
      if (!SR) { setSaid(L('La dictée n’est pas disponible sur ce navigateur. Touche ta réponse.')); return; }
      const r = new SR(); r.lang = locale; r.interimResults = false;
      r.onresult = (e: any) => done(String(e.results?.[0]?.[0]?.transcript ?? ''));
      r.onerror = () => setState('idle'); r.onend = () => setState(s => (s === 'listening' ? 'idle' : s));
      stopRef.current = () => r.stop();
      try { r.start(); setState('listening'); } catch { setState('idle'); }
      return;
    }
    try {
      const { startRecording, toBase64 } = await import('./voiceRecorder');
      const rec = await startRecording(15_000);
      setState('listening');
      stopRef.current = () => { stopRef.current = null; setState('busy'); void rec.stop().then(async ({ bytes }) => { const t = await transcribe({ data: { lang: trad.lang, mime: 'audio/wav', audioBase64: toBase64(bytes) } }); done(t.ok ? t.text : ''); }).catch(() => setState('idle')); };
    } catch (e) { setSaid((e as Error).message); setState('idle'); }
  };
  return <div className="sim-trad-speak">
    <button type="button" className="c5-btn secondary small" onClick={() => void start()} disabled={state === 'busy'}>{state === 'listening' ? <MicOff size={15} /> : <Mic size={15} />}{state === 'listening' ? L('J’écoute… touche pour arrêter') : L('Je réponds à voix haute')}</button>
    {said && <p className="sim-small" role="status">{L('Tu as dit :')} « {said} »</p>}
  </div>;
}
