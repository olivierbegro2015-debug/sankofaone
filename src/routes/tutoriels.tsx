import { createFileRoute } from '@tanstack/react-router';
import { Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicShell } from '@/one/v5/PublicShell';
import { L } from '@/one/appI18n';
import { useLangRefresh } from '@/one/useUiLang';
import '@/one/tutorialTerms';
import '@/one/tutorials.css';
import { TutorialCountries } from '@/one/TutorialCountries';
import diasporaPhoto from '@/assets/tutorials/diaspora-entrepreneur.jpg';
import { TutorialLibrary } from '@/one/TutorialLibrary';
import { tutorialGuides } from '@/one/tutorialAssets';
import { appLang } from '@/one/appI18n';

export const Route = createFileRoute('/tutoriels')({
  head: () => ({ meta: [
    { title: '61 fonctionnalités : vidéos et guide complet · SANKOFA ONE' },
    { name: 'description', content: 'Tutoriel complet SANKOFA ONE : une vidéo et un guide Word par langue, 61 fonctionnalités, création, gestion, WhatsApp, partenaires et guichets.' },
    { property: 'og:title', content: 'Tutoriels par fonctionnalité · SANKOFA ONE' },
    { property: 'og:description', content: 'Une vidéo complète et un guide dans chacune des cinq langues, avec 61 parcours et leurs conditions d’accès.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Tutorials,
});

function Tutorials() {
  useLangRefresh();
  const guide = tutorialGuides[appLang()];
  return <PublicShell active="tutorials"><div className="tutorial-page">
    <header className="tutorial-heading">
      <p className="c5-eyebrow">{L('Édition du 11 décembre 2026')}</p>
      <h1>{L('Tutoriels SANKOFA ONE')}</h1>
      <p>{L('Créer, gérer, sécuriser et développer ton entreprise, sur les différents canaux de SANKOFA ONE.')}</p>
      <p className="tutorial-meta">{L('54 pays prévus, avec un déploiement progressif. La diaspora peut préparer et suivre une création à distance, selon les formalités du pays.')}</p>
    </header>
    <TutorialLibrary />
    <section className="tutorial-section tutorial-guide" aria-label={L('Guide complet')}>
      <FileText size={32} aria-hidden />
      <div><h2>{L('Guide complet')}</h2>
        <p className="tutorial-meta">{L('61 fonctionnalités · Guide Word dans la langue choisie')}</p>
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