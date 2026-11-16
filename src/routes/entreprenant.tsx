import { useLangRefresh } from '@/one/useUiLang';
import '@/one/apiTerms';
import '@/one/entreprenantTerms';
import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { L } from '@/one/appI18n';
import { COUNTRIES } from '@/one/countries';
import { EntreprenantOrientation } from '@/one/EntreprenantOrientation';
import { NATIONAL_CONFIGS } from '@/one/entrepreneurStatus';
import { EntreprenantSources } from '@/one/EntreprenantSources';
import { EEntreprenantGuide } from '@/one/EEntreprenantGuide';
import { redirectOnlyEntreprenant } from '@/one/eEntreprenant';
import { PublicShell, usePublicCountry } from '@/one/v5/PublicShell';
import { C5Head } from '@/one/v5/Shell';

export const Route = createFileRoute('/entreprenant')({
  head: () => ({ meta: [
    { title: 'Statut d’entreprenant et e-Entreprenant · Sankofa One' },
    { name: 'description', content: 'Déclare gratuitement ton activité d’entreprenant sur e-Entreprenant, guidé par l’IA Sankofa One.' },
    { property: 'og:title', content: 'Statut d’entreprenant : déclare-toi sur e-Entreprenant' },
    { property: 'og:description', content: 'La déclaration est gratuite sur la plateforme de Côte d’Ivoire PME ; l’IA Sankofa One répond à tes questions avant d’y aller.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: EntreprenantPage,
});

function EntreprenantPage() {
  useLangRefresh();
  const publicCountry = usePublicCountry();
  const [country, setCountry] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('pays')?.toUpperCase();
    setCountry(q && COUNTRIES.some(c => c.code === q) ? q : publicCountry || 'CI');
  }, [publicCountry]);
  const cfg = NATIONAL_CONFIGS['CI']!;
  return <PublicShell active="create">
    <C5Head eyebrow={L('Formaliser mon activité')} title={L('Le statut d’entreprenant te convient-il ?')} sub={L(country && redirectOnlyEntreprenant(country) ? 'Tu te déclares toi-même, gratuitement, sur e-Entreprenant. Sankofa One t’y emmène et répond à tes questions.' : 'Cinq questions simples, une à la fois. Tes réponses restent sur ton téléphone tant que tu ne crées pas ton compte.')} />
    {country && redirectOnlyEntreprenant(country) && <EEntreprenantGuide />}
    {country && !redirectOnlyEntreprenant(country) && <EntreprenantOrientation key={country} initialCountry={country} onPrepare={() => { window.location.href = '/?structure=ENTREPRENANT'; }} />}
    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Bon à savoir')}</h2>
      <ul className="ent-list">
        <li>{L('L’entreprenant est une personne physique qui déclare son activité ; ce n’est pas une société.')}</li>
        <li>{L('En Côte d’Ivoire, la déclaration est gratuite et se fait auprès de Côte d’Ivoire PME, qui délivre une attestation de déclaration (décret n° 2017-409, art. 3 et 4).')}</li>
        <li>{L('La déclaration d’activité de l’entreprenant prévue par l’Acte uniforme OHADA est sans frais. Les prestations d’assistance de SANKOFA ONE, lorsqu’elles sont proposées, sont facultatives, distinctes et tarifées de manière transparente.')}</li>
        <li>{L('Sankofa One ne prépare pas de dossier pour ce statut : il t’oriente vers e-Entreprenant (pde.ci), qui te délivre ta carte d’entreprenant.')}</li>
      </ul>
      <p className="c5-note">{L('Site officiel')} : <a href={cfg.officialUrl} target="_blank" rel="noopener noreferrer">{L(cfg.officialLabel)}</a> · {L('si le site ne répond pas')} : <a href={cfg.fallbackUrl} target="_blank" rel="noopener noreferrer">{L(cfg.fallbackLabel)}</a></p>
      <EntreprenantSources country="CI" />
    </section>
  </PublicShell>;
}
