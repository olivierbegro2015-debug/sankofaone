import { createFileRoute } from '@tanstack/react-router';
import { LegalPage } from '@/one/LegalPage';
import { COMPANY } from '@/one/legal';
import '@/one/legalPagesTerms';

export const Route = createFileRoute('/cgv')({
  head: () => ({ meta: [
    { title: 'Conditions générales de vente · SANKOFA ONE' },
    { name: 'description', content: 'Tarifs, paiement, abonnements et domiciliation des services SANKOFA ONE.' },
    { property: 'og:title', content: 'CGV · SANKOFA ONE' },
    { property: 'og:description', content: 'Conditions générales de vente des services SANKOFA ONE.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: () => <LegalPage title="Conditions générales de vente" updated="4 novembre 2026">
    <h2>1. Prestataire</h2><p>{COMPANY.name}, {COMPANY.form}, RCCM {COMPANY.rccm}, {COMPANY.seat}. Contact : {COMPANY.phone} · {COMPANY.email}.</p>
    <h2>2. Services et prix</h2><ul>
      <li><b>Formalisation :</b> 20 000 FCFA d’honoraires Sankofa, <b>hors frais réglementaires</b> (CEPICI, enregistrement du bail, timbres, notaire le cas échéant), qui sont refacturés à l’identique.</li>
      <li><b>Domiciliation d’entreprise (option) :</b> 25 000 FCFA par mois, pour une durée de 3, 6 ou 12 mois au choix du client, payable d’avance.</li>
      <li><b>Frais du bail (Côte d’Ivoire) :</b> l’enregistrement coûte 2,5 % des loyers d’une année (loyer mensuel × 12), avec un minimum de 25 000 FCFA. Les timbres s’ajoutent : 500 FCFA × 4 pages × 4 exemplaires. Les frais réellement exigés sont confirmés au dépôt.</li>
      <li><b>Abonnement TPE :</b> 5 000 FCFA par mois (espace Gérer).</li>
      <li><b>Abonnement PME :</b> 15 000 FCFA par mois (espaces Gérer, Sécuriser, Développer).</li>
      <li><b>Grandes entreprises :</b> sur devis.</li>
    </ul><p>Les prix sont exprimés en francs CFA (XOF).</p>
    <h2>3. Commande et paiement</h2><p>Le paiement s’effectue en ligne par Mobile Money ou carte via notre prestataire de paiement. La commande est confirmée après validation du paiement par ce prestataire.</p>
    <h2>4. Durée des abonnements</h2><p>Chaque abonnement couvre 30 jours à compter du paiement, sans engagement. Il peut être renouvelé à tout moment ; à défaut, l’accès aux fonctions concernées est suspendu à l’échéance.</p>
    <h2>5. Exécution de la formalisation</h2><p>Pour une création simple, la CNI ou le passeport est la seule pièce que le client doit fournir. Le pays, la forme de l’entreprise ou une activité réglementée peuvent exiger d’autres pièces : elles sont indiquées au client avant le paiement. Le dossier est prêt sous 1 heure si toutes les pièces sont fournies, sous 12 heures si les pièces personnelles sont fournies mais qu’il manque des pièces administratives, et entre 24 et 72 heures s’il manque des pièces personnelles et administratives. Quand une pièce manquante doit être délivrée par un tiers (tribunal, mairie, bailleur…), ce délai est indicatif et dépend aussi de ce tiers. Ces délais ne s’appliquent pas aux activités réglementées. Les délais de l’administration ne dépendent pas de {COMPANY.name}.</p>
    <h2>6. Annulation et remboursement</h2><p>Avant le début du traitement du dossier, le client peut annuler et être remboursé des honoraires. Une fois le dossier déposé, les honoraires et les frais réglementaires engagés restent dus.</p>
    <h2>7. Responsabilité</h2><p>{COMPANY.name} est tenue d’une obligation de moyens. Elle ne répond pas des décisions des administrations ni des conséquences d’informations inexactes fournies par le client.</p>
    <h2>8. Réclamations et droit applicable</h2><p>Toute réclamation est à adresser à {COMPANY.email}. Les présentes conditions sont régies par le droit ivoirien ; à défaut d’accord amiable, les juridictions compétentes de Côte d’Ivoire seront saisies.</p>
  </LegalPage>,
});
