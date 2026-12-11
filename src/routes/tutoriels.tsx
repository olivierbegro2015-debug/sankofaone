import { createFileRoute } from '@tanstack/react-router';
import { Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicShell } from '@/one/v5/PublicShell';
import { L } from '@/one/appI18n';
import { useLangRefresh } from '@/one/useUiLang';
import tutorial from '@/assets/tutorials/tutorial-2026-12-10.mp4.asset.json';
import guide from '@/assets/tutorials/guide-fonctionnalites-2026-12-11-v2.docx.asset.json';
import poster from '@/assets/tutorials/poster-2026-12-10.webp.asset.json';
import '@/one/tutorialTerms';
import '@/one/tutorials.css';
import { TutorialCountries } from '@/one/TutorialCountries';
import diasporaPhoto from '@/assets/tutorials/diaspora-entrepreneur.jpg';
import { TutorialLibrary } from '@/one/TutorialLibrary';

export const Route = createFileRoute('/tutoriels')({
  head: () => ({ links: [{ rel: 'preload', as: 'image', href: poster.url, fetchpriority: 'high' }], meta: [
    { title: '61 fonctionnalités : vidéos et guide complet · SANKOFA ONE' },
    { name: 'description', content: 'Tutoriels SANKOFA ONE par fonctionnalité : sept vidéos, guide Word, création, gestion, signatures, WhatsApp, partenaires et guichets, avec conditions et limites.' },
    { property: 'og:title', content: 'Tutoriels par fonctionnalité · SANKOFA ONE' },
    { property: 'og:description', content: '61 parcours expliqués étape par étape, sept vidéos et un guide Word pour les entrepreneurs, partenaires et agents autorisés.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Tutorials,
});

function Tutorials() {
  useLangRefresh();
  return <PublicShell active="tutorials"><div className="tutorial-page">
    <header className="tutorial-heading">
      <p className="c5-eyebrow">{L('Édition du 11 décembre 2026')}</p>
      <h1>{L('Tutoriels SANKOFA ONE')}</h1>
      <p>{L('Créer, gérer, sécuriser et développer ton entreprise, sur les différents canaux de SANKOFA ONE.')}</p>
      <p className="tutorial-meta">{L('54 pays prévus, avec un déploiement progressif. La diaspora peut préparer et suivre une création à distance, selon les formalités du pays.')}</p>
    </header>
    <TutorialLibrary />
    <details className="tutorial-section"><summary>{L('Vue d’ensemble en vidéo')}</summary>
    {[
      { title: 'Vidéo du tutoriel', asset: tutorial, label: 'Télécharger la vidéo', name: 'sankofa-one-tutoriel.mp4' },
    ].map(item => <section className="tutorial-section" key={item.name} aria-label={L(item.title)}>
      <h2>{L(item.title)}</h2>
      <p className="tutorial-meta">{L('Français · 4 min 08 · MP4')} · {L('Musique et textes à l’écran · sans narration')} · {L('Données fictives · sans données clients')}</p>
      <video className="tutorial-player" controls playsInline preload="none" poster={poster.url} aria-label={L(item.title)}>
        <source src={item.asset.url} type="video/mp4" />
        <a href={item.asset.url} download={item.name}>{L(item.label)}</a>
      </video>
      <Button asChild className="tutorial-download"><a href={item.asset.url} download={item.name}><Download aria-hidden />{L(item.label)}</a></Button>
    </section>)}
    </details>
    <section className="tutorial-section tutorial-guide" aria-label={L('Guide complet')}>
      <FileText size={32} aria-hidden />
      <div><h2>{L('Guide complet')}</h2>
        <p className="tutorial-meta">{L('Français · 61 fonctionnalités · 64 pages · Word')}</p>
        <p>{L('Entrepreneurs, diaspora et agents de guichet.')}</p>
        <Button asChild className="tutorial-download"><a href={guide.url} download="sankofa-one-guide-complet.docx"><Download aria-hidden />{L('Télécharger le guide Word')}</a></Button>
      </div>
    </section>
    <TutorialCountries />
    <section className="tutorial-diaspora" aria-label={L('Diaspora africaine')}>
      <img src={diasporaPhoto} alt={L('Diaspora africaine')} width={1536} height={1024} loading="lazy" />
      <div className="tutorial-diaspora-copy"><p className="c5-eyebrow">{L('Diaspora africaine')}</p><h2>{L('Ton projet en Afrique. Depuis là où tu vis.')}</h2>
        <ol><li>{L('Choisis le pays de ton projet')}</li><li>{L('Prépare et envoie tes pièces')}</li><li>{L('Suis ton dossier à distance')}</li></ol>
        <p>{L('Un relais local si nécessaire. Une preuve officielle vérifiée.')}</p>
      </div>
    </section>
  </div></PublicShell>;
}