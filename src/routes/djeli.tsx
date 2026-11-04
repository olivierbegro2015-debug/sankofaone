import { SiteFooter } from '@/one/SiteFooter';
import { createFileRoute, Link } from '@tanstack/react-router';
import logoImage from '@/assets/sankofa-one-logo-deep.png';
import griot from '@/assets/djeli-griot.jpg';
import { DjeliChat, type DjeliChatHandle } from '@/one/Djeli';
import { useEffect, useRef, useState } from 'react';
import { COUNTRY_LANGUAGES, INTERNATIONAL_LANGS, languageName } from '@/one/simulator';
import { COUNTRIES } from '@/one/countries';
import { Mic, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import '@/one/simulator.css';
import '@/one/noir.css';

export const Route = createFileRoute('/djeli')({
  head: () => ({
    meta: [
      { title: 'Djeli, le griot IA de Sankofa One' },
      { name: 'description', content: 'Djeli, l’IA vocale de Sankofa One, vous guide pour créer, gérer, sécuriser et développer votre entreprise, dans votre langue.' },
      { property: 'og:title', content: 'Djeli, le griot IA de Sankofa One' },
      { property: 'og:description', content: 'Posez vos questions à Djeli, à l’écrit ou à la voix, sur toute la vie de votre entreprise.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: DjeliPage,
});

const topics = ['Créer mon entreprise', 'Factures et caisse', 'Échéances fiscales', 'Contrats', 'Financement', 'Mon abonnement'];

function DjeliPage() {
  const chat = useRef<DjeliChatHandle>(null);
  const [country, setCountry] = useState('CI');
  const [kind, setKind] = useState<'fr' | 'modern' | 'trad'>('fr');
  const [lang, setLang] = useState('fr');
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const c = q.get('country')?.toUpperCase(); if (c && COUNTRY_LANGUAGES[c]) setCountry(c);
    const l = q.get('lang'); if (l) { setLang(l); setKind(l === 'fr' ? 'fr' : INTERNATIONAL_LANGS.includes(l) ? 'modern' : 'trad'); setTimeout(() => document.getElementById('djeli-start')?.scrollIntoView({ block: 'start' }), 300); }
  }, []);
  const trad = COUNTRY_LANGUAGES[country] ?? [];
  const options = kind === 'fr' ? ['fr'] : kind === 'modern' ? INTERNATIONAL_LANGS.filter(l => l !== 'fr') : trad;
  const chosen = options.includes(lang) ? lang : options[0] ?? 'fr';
  return <div className="sim djeli-page">
    <header className="sim-top sim-top-light"><Link to="/"><img src={logoImage} alt="Sankofa One by Legalis Africa" width={1146} height={226} /></Link></header>
    <section className="djeli-hero">
      <img src={griot} alt="Djeli, griot malinké jouant de la kora" width={1024} height={1024} />
      <div>
        <span className="djeli-chip">Votre griot IA · à l’écrit et à la voix</span>
        <h1>Bonjour, je suis <b>Djeli</b>.</h1>
        <p>À vos côtés pour votre entreprise : je vous guide pour la créer, la gérer, la sécuriser et la développer, dans votre langue.</p>
        <div className="flex flex-wrap gap-2" aria-label="Sujets de discussion">{topics.map(t => <div key={t} className="flex items-center"><Button variant="outline" className="max-w-full whitespace-normal" onClick={() => chat.current?.startTopic(t, 'text')} title={`Discuter par écrit : ${t}`}><MessageCircle size={16} />{t}</Button><Button variant="ghost" size="icon" aria-label={`Parler de ${t}`} title={`Discuter à la voix : ${t}`} onClick={() => chat.current?.startTopic(t, 'voice')}><Mic size={16} /></Button></div>)}</div>
      </div>
    </section>
    <section id="djeli-start" className="djeli-start" aria-labelledby="djeli-start-title">
      <h2 id="djeli-start-title">Comment voulez-vous discuter avec Djeli ?</h2>
      <div className="djeli-start-row" role="radiogroup" aria-label="Type de langue">
        {([['fr', 'En français'], ['modern', 'Autre langue moderne'], ['trad', 'Langue traditionnelle']] as const).map(([k, l]) => <Button key={k} type="button" variant={kind === k ? 'default' : 'outline'} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</Button>)}
      </div>
      {kind === 'trad' && <label className="djeli-start-field">Pays<select value={country} onChange={e => setCountry(e.target.value)}>{[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>}
      {kind !== 'fr' && <div className="djeli-start-row" role="radiogroup" aria-label="Langue">{options.map(l => <Button key={l} type="button" size="sm" variant={chosen === l ? 'default' : 'outline'} aria-pressed={chosen === l} onClick={() => setLang(l)}>{languageName(l)}</Button>)}</div>}
      <div className="djeli-start-row">
        <Button type="button" onClick={() => chat.current?.begin(chosen, 'text')}><MessageCircle size={16} />Discuter par écrit</Button>
        <Button type="button" variant="outline" onClick={() => chat.current?.begin(chosen, 'voice')}><Mic size={16} />Discuter à la voix</Button>
      </div>
    </section>
    <main className="sim-main sim-solo djeli-chat-wrap"><DjeliChat ref={chat} preferredLang={chosen} /></main>
  <SiteFooter />
  </div>;
}
