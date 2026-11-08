import { createFileRoute } from '@tanstack/react-router';
import { LegalPage } from '@/one/LegalPage';
import { COMPANY } from '@/one/legal';

export const Route = createFileRoute('/mentions-legales')({
  head: () => ({ meta: [
    { title: 'Mentions légales · Sankofa One' },
    { name: 'description', content: 'Éditeur, hébergement et protection des données de Sankofa One, édité par Legalis Africa.' },
    { property: 'og:title', content: 'Mentions légales · Sankofa One' },
    { property: 'og:description', content: 'Informations légales sur l’éditeur de Sankofa One, Legalis Africa.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: () => <LegalPage title="Mentions légales" updated="3 novembre 2026">
    <h2>Éditeur</h2>
    <p>Sankofa One est édité par <b>{COMPANY.name}</b>, {COMPANY.form} au capital de {COMPANY.capital}, immatriculée au RCCM sous le n° {COMPANY.rccm} le {COMPANY.registeredOn}.<br />Siège social : {COMPANY.seat}<br />Adresse postale : {COMPANY.postal}<br />Téléphone : <a href={COMPANY.phoneHref}>{COMPANY.phone}</a> · E-mail : <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a><br />Gérant : {COMPANY.manager}<br />Site : <a href={COMPANY.site}>{COMPANY.site}</a></p>
    <h2>Directeur de la publication</h2><p>{COMPANY.publisher}.</p>
    <h2>Hébergement</h2><p>L’application est hébergée par Lovable (Lovable Labs Incorporated) sur une infrastructure Cloudflare, Inc. (101 Townsend St, San Francisco, CA 94107, États-Unis). Les données sont stockées par l’infrastructure Lovable Cloud.</p>
    <h2>Propriété intellectuelle</h2><p>La marque Sankofa One, son logo, ses textes, modèles de documents et illustrations sont la propriété de {COMPANY.name}. Toute reproduction sans autorisation écrite est interdite.</p>
    <h2>Données personnelles</h2><p>Les données sont traitées conformément à la loi ivoirienne n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel, sous le contrôle de l’ARTCI. Tu disposes d’un droit d’accès, de rectification, d’opposition et de suppression en écrivant à <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>, ou directement depuis Paramètres → Mes données. Voir la <a href="/confidentialite">politique de confidentialité</a>.</p>
    <h2>Nature du service</h2><p>Sankofa One prépare tes démarches et documents. Les immatriculations et actes officiels sont délivrés par les administrations compétentes (CEPICI, greffes, DGI…). Les résultats du simulateur et les réponses de Djeli sont indicatifs.</p>
  </LegalPage>,
});
