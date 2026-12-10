import '@/one/legalPagesTerms';
import { createFileRoute } from '@tanstack/react-router';
import { LegalPage } from '@/one/LegalPage';
import { COMPANY } from '@/one/legal';
import { usePublicCountry } from '@/one/v5/PublicShell';
import { OHADA_STATES } from '@/one/legalStructures';

export const Route = createFileRoute('/cgu')({
  head: () => ({ meta: [
    { title: 'Conditions générales d’utilisation · SANKOFA ONE' },
    { name: 'description', content: 'Règles d’utilisation de SANKOFA ONE, le guichet numérique de l’entrepreneur africain.' },
    { property: 'og:title', content: 'CGU · SANKOFA ONE' },
    { property: 'og:description', content: 'Conditions générales d’utilisation de SANKOFA ONE.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: CguPage,
});
function CguPage() {
  const ohada = OHADA_STATES.includes(usePublicCountry());
  return <LegalPage title="Conditions générales d’utilisation" updated="3 novembre 2026">
    <h2>1. Objet</h2><p>Les présentes conditions encadrent l’utilisation de SANKOFA ONE, plateforme éditée par {COMPANY.name}, qui permet de simuler, préparer et suivre la création et la gestion d’une entreprise.</p>
    <h2>2. Compte</h2><p>L’accès à l’espace client nécessite un compte personnel. Tu es responsable de la confidentialité de tes identifiants et de l’exactitude des informations fournies. Toute utilisation frauduleuse peut entraîner la suspension du compte.</p>
    <h2>3. Pièces d’identité</h2><p>La lecture automatique de ta CNI ou passeport propose des valeurs que tu dois vérifier et confirmer. Elle ne constitue pas une vérification officielle d’identité.</p>
    <h2>4. Signature électronique</h2><p>La signature proposée est une signature électronique simple au sens de la loi n° 2013-546 relative aux transactions électroniques. Elle est horodatée et rattachée à une empreinte du document.</p>
    <h2>5. Djeli et simulateur</h2><p>Djeli, l’assistant IA, et le simulateur juridique fournissent des informations indicatives. Ils ne remplacent pas le conseil d’un professionnel ; les dossiers sont revus par l’équipe Legalis Africa avant dépôt.</p>
    <h2>6. Engagements de l’utilisateur</h2><p>Tu t’engages à ne déposer que des documents authentiques, à ne pas porter atteinte au fonctionnement de la plateforme et à respecter les droits des tiers.</p>
    <h2>7. Disponibilité</h2><p>{COMPANY.name} s’efforce d’assurer l’accès continu au service, sans garantie d’absence d’interruption, notamment pour maintenance.</p>
    <h2>8. Données personnelles</h2><p>Voir la <a href="/confidentialite">politique de confidentialité</a> et les <a href="/mentions-legales">mentions légales</a>. Tes documents sont conservés dans un coffre sécurisé et leur intégrité est tracée.</p>
    <h2>9. Droit applicable</h2><p>{ohada ? 'Les présentes conditions sont soumises au droit ivoirien et aux Actes uniformes OHADA. À défaut d’accord amiable, les juridictions compétentes de Côte d’Ivoire seront saisies.' : 'Les présentes conditions sont soumises au droit ivoirien. À défaut d’accord amiable, les juridictions compétentes de Côte d’Ivoire seront saisies.'}</p>
  </LegalPage>;
}
