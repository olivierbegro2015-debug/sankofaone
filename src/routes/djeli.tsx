import { SiteFooter } from '@/one/SiteFooter';
import { createFileRoute, Link } from '@tanstack/react-router';
import logoImage from '@/assets/sankofa-one-logo-bright.png';
import mande from '@/assets/djeli-griot.jpg';
import arab from '@/assets/persona-arab.jpg';
import hausa from '@/assets/persona-hausa.jpg';
import akan from '@/assets/persona-akan.jpg';
import fonEwe from '@/assets/persona-fon-ewe.jpg';
import fang from '@/assets/persona-fang.jpg';
import kongo from '@/assets/persona-kongo.jpg';
import swahili from '@/assets/persona-swahili.jpg';
import horn from '@/assets/persona-horn.jpg';
import somali from '@/assets/persona-somali.jpg';
import southern from '@/assets/persona-southern.jpg';
import malagasy from '@/assets/persona-malagasy.jpg';
import creole from '@/assets/persona-creole.jpg';
import dinka from '@/assets/persona-dinka.jpg';
import ganda from '@/assets/persona-ganda.jpg';
import ovambo from '@/assets/persona-ovambo.jpg';
import makhuwa from '@/assets/persona-makhuwa.jpg';
import ovimbundu from '@/assets/persona-ovimbundu.jpg';
import { localizePersona, persona, personaName, type PersonaImage } from '@/one/djeliPersona';
const PERSONA_IMG: Record<PersonaImage, string> = { mande, arab, hausa, akan, fonEwe, fang, kongo, swahili, horn, somali, southern, malagasy, creole, dinka, ganda, ovambo, makhuwa, ovimbundu };
import { DjeliChat, useDjeliTradUi, type DjeliChatHandle } from '@/one/Djeli';
import { useEffect, useRef, useState } from 'react';
import { djeliCopy, COUNTRY_KEY } from '@/one/djeliCopy';
import { flagBand } from '@/one/flags';
import { COUNTRY_LANGUAGES, INTERNATIONAL_LANGS, languageName, officialLang } from '@/one/simulator';
import { COUNTRIES } from '@/one/countries';
import { ArrowLeft, Mic, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import '@/one/simulator.css';
import { C5Shell, publicNav } from '@/one/v5/Shell';
import { L } from '@/one/appI18n';
import { useUiLang } from '@/one/useUiLang';

export const Route = createFileRoute('/djeli')({
  validateSearch: (s: Record<string, unknown>): { country?: string; lang?: string } => ({
    ...(typeof s['country'] === 'string' ? { country: s['country'].toUpperCase() } : {}),
    ...(typeof s['lang'] === 'string' ? { lang: s['lang'] } : {}),
  }),
  head: ({ match }) => {
    const c = match.search.country && COUNTRIES.some(x => x.code === match.search.country) ? match.search.country : undefined;
    const p = persona(c);
    const n = personaName(c, 'fr');
    const role = p.image === 'mande' ? 'le griot IA' : 'le conseiller IA';
    const pays = c ? ` (${COUNTRIES.find(x => x.code === c)?.name ?? c})` : '';
    const title = `${n}, ${role} de Sankofa One${pays}`;
    return { meta: [
      { title },
      { name: 'description', content: `${n}, l’IA vocale de Sankofa One, te guide pour créer, gérer, sécuriser et développer ton entreprise, dans ta langue.` },
      { property: 'og:title', content: title },
      { property: 'og:description', content: `Pose tes questions à ${n}, à l’écrit ou vocalement, sur toute la vie de ton entreprise.` },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
      { name: 'twitter:title', content: title },
    ] };
  },
  component: DjeliPage,
});


function DjeliPage() {
  const chat = useRef<DjeliChatHandle>(null);
  const { lang: uiLang, setLang: setUiLang } = useUiLang();
  const [country, setCountry] = useState('CI');
  const [fixedCountry, setFixedCountry] = useState(false);
  const [kind, setKind] = useState<'fr' | 'modern' | 'trad'>('fr');
  const [lang, setLang] = useState(officialLang('CI'));
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    let c = q.get('country')?.toUpperCase(); if (!c) { try { c = sessionStorage.getItem(COUNTRY_KEY) ?? undefined; } catch { /* stockage indisponible */ } } if (c && COUNTRIES.some(x => x.code === c)) { setCountry(c); setLang(officialLang(c)); setFixedCountry(true); }
    const l = q.get('lang'); if (l) { const off = officialLang(c && COUNTRIES.some(x => x.code === c) ? c : 'CI'); setLang(l); setKind(l === off ? 'fr' : INTERNATIONAL_LANGS.includes(l) ? 'modern' : 'trad'); setTimeout(() => document.getElementById('djeli-start')?.scrollIntoView({ block: 'start' }), 300); }
  }, []);
  const trad = COUNTRY_LANGUAGES[country] ?? [];
  const official = officialLang(country);
  const t = localizePersona(djeliCopy(official), country, personaName(country, official));
  const who = persona(country);
  useEffect(() => { const root = document.documentElement; root.style.setProperty('--one-kente', flagBand(country)); try { sessionStorage.setItem(COUNTRY_KEY, country); } catch { /* ignore */ } return () => { root.style.removeProperty('--one-kente'); }; }, [country]);
  const options = kind === 'fr' ? [official] : kind === 'modern' ? INTERNATIONAL_LANGS.filter(l => l !== official) : trad;
  const chosen = options.includes(lang) ? lang : options[0] ?? 'fr';
  const tu = useDjeliTradUi(kind === 'trad' ? chosen : undefined);
  const topics = tu ? [tu.topic1, tu.topic2, tu.topic3, tu.topic4, tu.topic5, tu.topic6] : t.topics;
  const writeAbout = tu?.writeAbout ?? t.writeAbout, voiceAbout = tu?.voiceAbout ?? t.voiceAbout;
  return <C5Shell active="djeli" country={country} onNav={id => publicNav(id, country)} lang={uiLang} setLang={setUiLang} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
    <section className="c5-panel c5-djeli-hero" style={{ ['--one-kente' as string]: flagBand(country) }}>
      <img src={PERSONA_IMG[who.image]} alt={`${who.name}, ${who.role} (tradition ${who.people})`} width={1024} height={1024} />
      <div lang={official} dir={official === 'ar' ? 'rtl' : undefined}>
        <p className="c5-eyebrow">{t.chip}</p>
        <h1 className="c5-headline">{t.hello} <em>{personaName(country, official)}</em>.</h1>
        <p className="c5-sub">{t.sub}</p>
      </div>
    </section>
    <section id="djeli-start" className="c5-panel" aria-labelledby="djeli-start-title">
      <h2 id="djeli-start-title" className="c5-panel-title">{t.start}</h2>
      <div className="c5-chips-row" role="group" aria-label="Langue">
        {[official, ...trad].map(l => <button key={l} type="button" className="c5-opt c5-opt-sm" aria-pressed={chosen === l} onClick={() => { setLang(l); setKind(l === official ? 'fr' : 'trad'); }}>{languageName(l)}</button>)}
      </div>
      <details className="c5-more"><summary>{t.modern}</summary><div className="c5-chips-row">{INTERNATIONAL_LANGS.filter(l => l !== official).map(l => <button key={l} type="button" className="c5-opt c5-opt-sm" aria-pressed={chosen === l} onClick={() => { setLang(l); setKind('modern'); }}>{languageName(l)}</button>)}</div></details>
      {!fixedCountry && <label className="c5-field">{t.country}<select value={country} onChange={e => { const c = e.target.value; setCountry(c); setLang(officialLang(c)); if (!(COUNTRY_LANGUAGES[c] ?? []).length && kind === 'trad') setKind('fr'); }}>{[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>}
      <div className="c5-actions">
        <button type="button" className="c5-btn c5-btn-lg" onClick={() => chat.current?.begin(chosen, 'voice')}><Mic size={22} />{tu?.speak ?? t.voice}</button>
        <button type="button" className="c5-btn secondary c5-btn-lg" onClick={() => chat.current?.begin(chosen, 'text')}><MessageCircle size={19} />{tu?.writeAbout ?? t.write}</button>
      </div>
    </section>
    <div className="c5-opts c5-topics" aria-label={t.topicsLabel} lang={tu ? chosen : undefined}>{topics.map(x => <div key={x} className="c5-opt c5-topic"><button type="button" className="c5-topic-text" onClick={() => chat.current?.startTopic(x, 'text')} title={`${writeAbout} : ${x}`}><MessageCircle size={16} />{x}</button><button type="button" className="c5-iconbtn" aria-label={`${voiceAbout} : ${x}`} title={`${voiceAbout} : ${x}`} onClick={() => chat.current?.startTopic(x, 'voice')}><Mic size={15} /></button></div>)}</div>
    <p className="c5-note">{L('L’assistant explique et prépare ; il ne remplace pas une validation juridique ou fiscale.')} <a href="/whatsapp">WhatsApp →</a></p>
    <section className="c5-panel c5-djeli-chat"><DjeliChat ref={chat} preferredLang={chosen} country={country} /></section>
  </C5Shell>;
}
