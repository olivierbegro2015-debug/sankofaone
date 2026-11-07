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
import '@/one/noir.css';
import '@/one/v5.css';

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
  return <div className="sim djeli-page" style={{ ['--one-kente' as string]: flagBand(country) }}>
    <header className="sim-top sim-top-light"><Link to="/" aria-label="Accueil Sankofa One"><img src={logoImage} alt="Sankofa One by Legalis Africa" width={1146} height={226} /></Link><Button asChild variant="ghost"><Link to="/"><ArrowLeft size={16} />{t.home}</Link></Button></header>
    <section className="djeli-hero">
      <img src={PERSONA_IMG[who.image]} alt={`${who.name}, ${who.role} (tradition ${who.people})`} width={1024} height={1024} />
      <div lang={official} dir={official === 'ar' ? 'rtl' : undefined}>
        <span className="djeli-chip">{t.chip}</span>
        <h1>{t.hello} <b>{personaName(country, official)}</b>.</h1>
        <p>{t.sub}</p>
      </div>
    </section>
    <section id="djeli-start" className="djeli-start" aria-labelledby="djeli-start-title">
      <h2 id="djeli-start-title">{t.start}</h2>
      <div className="djeli-start-row" role="group" aria-label="Langue">
        {[official, ...trad].map(l => <Button key={l} type="button" variant={chosen === l ? 'default' : 'outline'} aria-pressed={chosen === l} onClick={() => { setLang(l); setKind(l === official ? 'fr' : 'trad'); }}>{languageName(l)}</Button>)}
      </div>
      <details><summary className="cursor-pointer py-2">{t.modern}</summary><div className="djeli-start-row">{INTERNATIONAL_LANGS.filter(l => l !== official).map(l => <Button key={l} type="button" size="sm" variant={chosen === l ? 'default' : 'outline'} onClick={() => { setLang(l); setKind('modern'); }}>{languageName(l)}</Button>)}</div></details>
      {!fixedCountry && <label className="djeli-start-field">{t.country}<select value={country} onChange={e => { const c = e.target.value; setCountry(c); setLang(officialLang(c)); if (!(COUNTRY_LANGUAGES[c] ?? []).length && kind === 'trad') setKind('fr'); }}>{[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>}
      <div className="djeli-start-row">
        <Button type="button" className="min-h-14" onClick={() => chat.current?.begin(chosen, 'voice')}><Mic size={24} />{tu?.speak ?? t.voice}</Button>
        <Button type="button" variant="outline" className="min-h-14" onClick={() => chat.current?.begin(chosen, 'text')}><MessageCircle size={20} />{tu?.writeAbout ?? t.write}</Button>
      </div>
      <div className="djeli-topics" aria-label={t.topicsLabel} lang={tu ? chosen : undefined}>{topics.map(x => <div key={x} className="djeli-topic"><Button variant="outline" className="djeli-topic-text" onClick={() => chat.current?.startTopic(x, 'text')} title={`${writeAbout} : ${x}`}><MessageCircle size={16} />{x}</Button><Button variant="ghost" size="icon" aria-label={`${voiceAbout} : ${x}`} title={`${voiceAbout} : ${x}`} onClick={() => chat.current?.startTopic(x, 'voice')}><Mic size={16} /></Button></div>)}</div>
    </section>
    <main className="sim-main sim-solo djeli-chat-wrap"><DjeliChat ref={chat} preferredLang={chosen} country={country} /></main>
  <SiteFooter />
  </div>;
}
