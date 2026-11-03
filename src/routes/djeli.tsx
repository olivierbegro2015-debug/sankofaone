import { createFileRoute, Link } from '@tanstack/react-router';
import logoImage from '@/assets/sankofa-one-logo-deep.png';
import { DjeliChat } from '@/one/Djeli';
import '@/one/simulator.css';

export const Route = createFileRoute('/djeli')({
  head: () => ({
    meta: [
      { title: 'Djeli, l’IA de Sankofa One' },
      { name: 'description', content: 'Djeli, l’IA vocale de Sankofa One, vous guide dans la création et la gestion de votre entreprise, en français, anglais, arabe et langues africaines.' },
      { property: 'og:title', content: 'Djeli, l’IA de Sankofa One' },
      { property: 'og:description', content: 'Posez vos questions à Djeli, dans votre langue, à l’écrit ou à la voix.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: DjeliPage,
});

function DjeliPage() {
  return <div className="sim">
    <header className="sim-top sim-top-light"><Link to="/"><img src={logoImage} alt="Sankofa One by Legalis Africa" width={1146} height={226} /></Link></header>
    <section className="sim-pitch"><b>Djeli</b>, votre IA vocale et guide Sankofa One — dans votre langue.</section>
    <main className="sim-main sim-solo"><DjeliChat /></main>
  </div>;
}
