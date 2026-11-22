import { SiteFooter } from '@/one/SiteFooter';
import { createFileRoute, Link } from '@tanstack/react-router';
import logoImage from '@/assets/sankofa-one-logo-bright.webp';
import mande from '@/assets/djeli-griot.webp';
import arab from '@/assets/persona-arab.webp';
import hausa from '@/assets/persona-hausa.webp';
import akan from '@/assets/persona-akan.webp';
import fonEwe from '@/assets/persona-fon-ewe.webp';
import fang from '@/assets/persona-fang.webp';
import kongo from '@/assets/persona-kongo.webp';
import swahili from '@/assets/persona-swahili.webp';
import horn from '@/assets/persona-horn.webp';
import somali from '@/assets/persona-somali.webp';
import southern from '@/assets/persona-southern.webp';
import malagasy from '@/assets/persona-malagasy.webp';
import creole from '@/assets/persona-creole.webp';
import dinka from '@/assets/persona-dinka.webp';
import ganda from '@/assets/persona-ganda.webp';
import ovambo from '@/assets/persona-ovambo.webp';
import makhuwa from '@/assets/persona-makhuwa.webp';
import ovimbundu from '@/assets/persona-ovimbundu.webp';
import bamileke from '@/assets/persona-bamileke.webp';
import { aiLabel, localizePersona, persona, personaSpoken, type PersonaImage } from '@/one/djeliPersona';
const PERSONA_IMG: Record<PersonaImage, string> = { mande, arab, hausa, akan, fonEwe, fang, kongo, swahili, horn, somali, southern, malagasy, creole, dinka, ganda, ovambo, makhuwa, ovimbundu, bamileke };
import { DjeliChat, useDjeliTradUi, type DjeliChatHandle } from '@/one/Djeli';
import { useEffect, useRef, useState } from 'react';
import { djeliCopy, djeliChat, COUNTRY_KEY } from '@/one/djeliCopy';
import { flagBand } from '@/one/flags';
import { COUNTRY_LANGUAGES, INTERNATIONAL_LANGS, languageName, officialLang } from '@/one/simulator';
import { djeliStart } from '@/one/djeliStart';
import { COUNTRIES } from '@/one/countries';
import { ArrowLeft, Mic, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import '@/one/simulator.css';
import { C5Shell, publicNav } from '@/one/v5/Shell';
import { L } from '@/one/appI18n';
import { useUiLang } from '@/one/useUiLang';
import { CountrySearchSelect } from '@/one/CountrySearchSelect';
import { useVisitorPrefs } from '@/one/visitorPrefs';

export const Route = createFileRoute('/djeli')({
  validateSearch: (s: Record<string, unknown>): { country?: string; lang?: string } => ({
    ...(typeof s['country'] === 'string' ? { country: s['country'].toUpperCase() } : {}),
    ...(typeof s['lang'] === 'string' ? { lang: s['lang'] } : {}),
  }),
  head: ({ match }) => {
    const c = match.search.country && COUNTRIES.some(x => x.code === match.search.country) ? match.search.country : undefined;
    const n = aiLabel(c);
    const pays = c ? ` — ${COUNTRIES.find(x => x.code === c)?.name ?? c}` : '';
    const title = `${n}${pays}`;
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
  // Le pays et la langue de l'adresse sont lus au rendu serveur comme dans le navigateur : aucun passage par la Côte d'Ivoire.
  const search = Route.useSearch();
  const urlCountry = search.country && COUNTRIES.some(x => x.code === search.country) ? search.country : undefined;
  const start = djeliStart(urlCountry ?? 'CI', search.lang);
  const visitor = useVisitorPrefs();
  const [country, setCountry] = useState(urlCountry ?? visitor.country ?? 'CI');
  const [fixedCountry, setFixedCountry] = useState(Boolean(urlCountry));
  const [kind, setKind] = useState<'fr' | 'modern' | 'trad'>(start.kind);
  const [lang, setLang] = useState(start.lang);
  // Menus et pied de page dans la langue officielle du pays (ou celle choisie pour ce pays).
  const { lang: uiLang, setLang: setUiLang } = useUiLang(undefined, country);
  useEffect(() => {
    // Sans pays dans l'adresse : dernier pays consulté dans cet onglet.
    if (!urlCountry) { let c: string | undefined; try { c = sessionStorage.getItem(COUNTRY_KEY)?.toUpperCase() ?? undefined; } catch { /* stockage indisponible */ } if (c && c !== 'CI' && COUNTRIES.some(x => x.code === c)) { const st = djeliStart(c, search.lang); setCountry(c); setLang(st.lang); setKind(st.kind); setFixedCountry(true); } }
    if (search.lang) setTimeout(() => document.getElementById('djeli-start')?.scrollIntoView({ block: 'start' }), 300);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const trad = COUNTRY_LANGUAGES[country] ?? [];
  const official = officialLang(country);
  const t = localizePersona(djeliCopy(official), country, personaSpoken(country, official), official);
  const chatCopy = djeliChat(official, official);
  const who = persona(country);
  useEffect(() => { const root = document.documentElement; root.style.setProperty('--one-kente', flagBand(country)); try { sessionStorage.setItem(COUNTRY_KEY, country); } catch { /* ignore */ } return () => { root.style.removeProperty('--one-kente'); }; }, [country]);
  const options = kind === 'fr' ? [official] : kind === 'modern' ? INTERNATIONAL_LANGS.filter(l => l !== official) : trad;
  const chosen = options.includes(lang) ? lang : options[0] ?? 'fr';
  const tu = useDjeliTradUi(kind === 'trad' ? chosen : undefined);
  const topics = tu ? [tu.topic1, tu.topic2, tu.topic3, tu.topic4, tu.topic5, tu.topic6] : t.topics;
  const writeAbout = tu?.writeAbout ?? t.writeAbout, voiceAbout = tu?.voiceAbout ?? t.voiceAbout;
  return <C5Shell active="djeli" country={country} onNav={id => publicNav(id, country)} lang={uiLang} setLang={setUiLang} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
    <section className="c5-panel c5-djeli-hero" style={{ ['--one-kente' as string]: flagBand(country) }}>
      <img src={PERSONA_IMG[who.image]} alt={`${who.name}, ${who.role} (tradition ${who.people})`} width={640} height={640} loading="lazy" decoding="async" />
      <div lang={official} dir={official === 'ar' ? 'rtl' : undefined}>
        <p className="c5-eyebrow">{t.chip}</p>
        <h1 className="c5-headline">{t.hello} <em>{personaSpoken(country, official)}</em>.</h1>
        <p className="c5-sub">{t.sub}</p>
      </div>
    </section>
    <section id="djeli-start" className="c5-panel c5-djeli-merged" aria-labelledby="djeli-start-title">
      <h2 id="djeli-start-title" className="c5-panel-title">{t.start}</h2>
      <div className="c5-chips-row" role="group" aria-label={chatCopy.language}>
        {[official, ...trad].map(l => <button key={l} type="button" className="c5-opt c5-opt-sm" aria-pressed={chosen === l} onClick={() => { setLang(l); setKind(l === official ? 'fr' : 'trad'); }}>{languageName(l)}{l !== official ? <small> · {chatCopy.pilot}</small> : null}</button>)}
      </div>
      <details className="c5-more"><summary>{t.modern}</summary><div className="c5-chips-row">{INTERNATIONAL_LANGS.filter(l => l !== official).map(l => <button key={l} type="button" className="c5-opt c5-opt-sm" aria-pressed={chosen === l} onClick={() => { setLang(l); setKind('modern'); }}>{languageName(l)}</button>)}</div></details>
      {!fixedCountry && <label className="c5-field">{t.country}<CountrySearchSelect kind="operating" label={t.country} value={country} onChange={c => { setCountry(c); setLang(officialLang(c)); if (!(COUNTRY_LANGUAGES[c] ?? []).length && kind === 'trad') setKind('fr'); }} /></label>}
      <div className="c5-actions">
        <button type="button" className="c5-btn c5-btn-lg" onClick={() => chat.current?.begin(chosen, 'voice')}><Mic size={22} />{tu?.speak ?? t.voice}</button>
        <button type="button" className="c5-btn secondary c5-btn-lg" onClick={() => chat.current?.begin(chosen, 'text')}><MessageCircle size={19} />{tu?.writeAbout ?? t.write}</button>
      </div>
      <div className="c5-opts c5-topics" aria-label={t.topicsLabel} lang={tu ? chosen : undefined}>{topics.map(x => <div key={x} className="c5-opt c5-topic"><button type="button" className="c5-topic-text" onClick={() => chat.current?.startTopic(x, 'text')} title={`${writeAbout} : ${x}`}><MessageCircle size={16} />{x}</button><button type="button" className="c5-iconbtn" aria-label={`${voiceAbout} : ${x}`} title={`${voiceAbout} : ${x}`} onClick={() => chat.current?.startTopic(x, 'voice')}><Mic size={15} /></button></div>)}</div>
      <DjeliChat ref={chat} preferredLang={chosen} country={country} embedded />
    </section>
  </C5Shell>;
}
