import { SiteFooter } from '@/one/SiteFooter';
import { createFileRoute, Link } from '@tanstack/react-router';
import logoImage from '@/assets/sankofa-one-logo-deep.png';
import eagle from '@/assets/djeli-aigle.png';
import { DjeliChat } from '@/one/Djeli';
import '@/one/simulator.css';

export const Route = createFileRoute('/djeli')({
  head: () => ({
    meta: [
      { title: 'Djeli, l’aigle IA de Sankofa One' },
      { name: 'description', content: 'Djeli, l’IA vocale de Sankofa One, vous guide pour créer, gérer, sécuriser et développer votre entreprise, dans votre langue.' },
      { property: 'og:title', content: 'Djeli, l’aigle IA de Sankofa One' },
      { property: 'og:description', content: 'Posez vos questions à Djeli, à l’écrit ou à la voix, sur toute la vie de votre entreprise.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: DjeliPage,
});

const topics = ['Créer mon entreprise', 'Factures et caisse', 'Échéances fiscales', 'Contrats Kora', 'Financement', 'Mon abonnement'];

function DjeliPage() {
  return <div className="sim djeli-page">
    <header className="sim-top sim-top-light"><Link to="/"><img src={logoImage} alt="Sankofa One by Legalis Africa" width={1146} height={226} /></Link></header>
    <section className="djeli-hero">
      <img src={eagle} alt="Djeli, l’aigle mascotte de Sankofa One" width={1024} height={1024} />
      <div>
        <span className="djeli-chip">Votre aigle IA · à l’écrit et à la voix</span>
        <h1>Bonjour, je suis <b>Djeli</b>.</h1>
        <p>Je vois loin pour votre entreprise : je vous guide pour la créer, la gérer, la sécuriser et la développer, dans votre langue.</p>
        <ul>{topics.map(t => <li key={t}>{t}</li>)}</ul>
      </div>
    </section>
    <main className="sim-main sim-solo djeli-chat-wrap"><DjeliChat /></main>
  <SiteFooter />
  </div>;
}
