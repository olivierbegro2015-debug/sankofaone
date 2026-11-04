import { SiteFooter } from '@/one/SiteFooter';
import { createFileRoute, Link } from '@tanstack/react-router';
import logoImage from '@/assets/sankofa-one-logo-deep.png';
import griot from '@/assets/djeli-griot.jpg';
import { DjeliChat, type DjeliChatHandle } from '@/one/Djeli';
import { useRef } from 'react';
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
    <main className="sim-main sim-solo djeli-chat-wrap"><DjeliChat ref={chat} /></main>
  <SiteFooter />
  </div>;
}
