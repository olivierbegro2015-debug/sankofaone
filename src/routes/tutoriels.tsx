import { createFileRoute } from '@tanstack/react-router';
import { Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicShell } from '@/one/v5/PublicShell';
import { L } from '@/one/appI18n';
import { useLangRefresh } from '@/one/useUiLang';
import tutorial from '@/assets/tutorials/tutorial.mp4.asset.json';
import demo from '@/assets/tutorials/demo.mp4.asset.json';
import guide from '@/assets/tutorials/guide.docx.asset.json';
import poster from '@/assets/tutorials/poster.png.asset.json';
import '@/one/tutorialTerms';
import '@/one/tutorials.css';

export const Route = createFileRoute('/tutoriels')({
  head: () => ({ meta: [
    { title: 'Tutoriels vidéo et guide complet · Sankofa One' },
    { name: 'description', content: 'Regarde et télécharge les tutoriels Sankofa One : vidéos et guide Word complet, multicanal, 54 pays prévus et création à distance pour la diaspora africaine.' },
    { property: 'og:title', content: 'Tutoriels Sankofa One : vidéos et guide complet' },
    { property: 'og:description', content: 'Les parcours entrepreneurs, diaspora, équipe, guichets et investisseurs en vidéos et dans un guide Word téléchargeable.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Tutorials,
});

function Tutorials() {
  useLangRefresh();
  return <PublicShell active="tutorials"><div className="tutorial-page">
    <header className="tutorial-heading">
      <p className="c5-eyebrow">{L('Édition du 28 novembre 2026')}</p>
      <h1>{L('Tutoriels Sankofa One')}</h1>
      <p>{L('Créer, gérer, sécuriser et développer ton entreprise, sur les différents canaux de Sankofa One.')}</p>
      <p className="tutorial-meta">{L('54 pays prévus, avec un déploiement progressif. La diaspora peut préparer et suivre une création à distance, selon les formalités du pays.')}</p>
    </header>
    {[
      { title: 'Vidéo du tutoriel', asset: tutorial, label: 'Télécharger la vidéo', name: 'sankofa-one-tutoriel.mp4' },
      { title: 'Version de démonstration', asset: demo, label: 'Télécharger la démonstration', name: 'sankofa-one-demonstration.mp4' },
    ].map(item => <section className="tutorial-section" key={item.name} aria-label={L(item.title)}>
      <h2>{L(item.title)}</h2>
      <p className="tutorial-meta">{L('Français · 1 min 36 · MP4')} · {L('Données fictives · sans données clients')}</p>
      <video className="tutorial-player" controls playsInline preload="none" poster={poster.url} aria-label={L(item.title)}>
        <source src={item.asset.url} type="video/mp4" />
        <a href={item.asset.url} download={item.name}>{L(item.label)}</a>
      </video>
      <Button asChild className="tutorial-download"><a href={item.asset.url} download={item.name}><Download aria-hidden />{L(item.label)}</a></Button>
    </section>)}
    <section className="tutorial-section tutorial-guide" aria-label={L('Guide complet')}>
      <FileText size={32} aria-hidden />
      <div><h2>{L('Guide complet')}</h2>
        <p className="tutorial-meta">{L('Français · 23 pages · Word')}</p>
        <p>{L('Entrepreneurs, diaspora, équipe, agents de guichet et investisseurs.')}</p>
        <Button asChild className="tutorial-download"><a href={guide.url} download="sankofa-one-guide-complet.docx"><Download aria-hidden />{L('Télécharger le guide Word')}</a></Button>
      </div>
    </section>
  </div></PublicShell>;
}