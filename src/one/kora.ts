// Kora — automated contract drafts (browser-safe). Templates are drafts based on OHADA uniform acts
// and Ivorian law; each carries its legal references and requires professional review before signature.
export const KORA_VERSION = 'KORA-CI-OHADA-2026-1';
type Field = { key: string; label: string; type?: 'text' | 'number' | 'date' | 'area' };
type Ctx = { business: { name: string; legalForm: string; city: string; activity: string }; d: Record<string, unknown> };
export type KoraTemplate = { id: string; label: string; legal: string[]; fields: Field[]; clauses: (c: Ctx) => [string, string][] };

const v = (d: Record<string, unknown>, k: string, fb = '…') => (d[k] === undefined || d[k] === '' ? fb : String(d[k]));
const money = (d: Record<string, unknown>, k: string) => `${Number(d[k] || 0).toLocaleString('fr-FR')} FCFA`;
const common = (c: Ctx): [string, string][] => [
  ['Droit applicable et litiges', 'Le présent contrat est régi par les Actes uniformes OHADA applicables et par le droit ivoirien. Les parties recherchent d’abord une solution amiable ; à défaut, le litige est porté devant le Tribunal de commerce d’Abidjan, ou soumis à l’arbitrage selon l’Acte uniforme relatif au droit de l’arbitrage si les parties le conviennent par écrit.'],
  ['Données personnelles', 'Chaque partie traite les données personnelles échangées conformément à la loi n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel.'],
  ['Preuve et signature', 'Les parties peuvent recourir à l’écrit électronique dans les conditions de la loi n° 2013-546 du 30 juillet 2013 relative aux transactions électroniques. Fait en autant d’exemplaires que de parties.'],
];

export const KORA_TEMPLATES: KoraTemplate[] = [
  {
    id: 'SERVICES', label: 'Contrat de prestation de services',
    legal: ['Code civil applicable en Côte d’Ivoire (contrats et obligations)', 'AUDCG (OHADA, 15/12/2010) pour les actes de commerce'],
    fields: [{ key: 'counterparty', label: 'Client / prestataire' }, { key: 'counterpartyAddress', label: 'Adresse du cocontractant' }, { key: 'scope', label: 'Description des prestations', type: 'area' }, { key: 'price', label: 'Prix (FCFA)', type: 'number' }, { key: 'paymentDays', label: 'Délai de paiement (jours)', type: 'number' }, { key: 'startDate', label: 'Date de début', type: 'date' }, { key: 'durationMonths', label: 'Durée (mois)', type: 'number' }],
    clauses: c => [
      ['Parties', `${c.business.name}, ${c.business.legalForm}, ${c.business.city}, ci-après « le Prestataire », et ${v(c.d, 'counterparty')}, ${v(c.d, 'counterpartyAddress')}, ci-après « le Client ».`],
      ['Objet', `Le Prestataire s’engage à réaliser les prestations suivantes : ${v(c.d, 'scope')}.`],
      ['Durée', `Le contrat prend effet le ${v(c.d, 'startDate')} pour ${v(c.d, 'durationMonths')} mois.`],
      ['Prix et paiement', `Prix convenu : ${money(c.d, 'price')} hors taxes. Paiement à ${v(c.d, 'paymentDays', '30')} jours à compter de la facture. Tout retard ouvre droit à des pénalités au taux légal.`],
      ['Obligations', 'Le Prestataire est tenu d’une obligation de moyens et d’un devoir de conseil. Le Client fournit les informations nécessaires et paie le prix.'],
      ['Résiliation', 'En cas de manquement grave non réparé 15 jours après mise en demeure écrite, l’autre partie peut résilier le contrat de plein droit.'],
      ...common(c),
    ],
  },
  {
    id: 'LEASE', label: 'Bail à usage professionnel',
    legal: ['AUDCG (OHADA) art. 101 à 134 — bail à usage professionnel', 'Enregistrement : 2,5 % des loyers annuels + timbres (500 FCFA × 4 pages × 4 exemplaires — barème CEPICI 2026)'],
    fields: [{ key: 'counterparty', label: 'Bailleur' }, { key: 'premises', label: 'Adresse et description des locaux', type: 'area' }, { key: 'rent', label: 'Loyer mensuel (FCFA)', type: 'number' }, { key: 'deposit', label: 'Dépôt de garantie (FCFA)', type: 'number' }, { key: 'startDate', label: 'Date de prise d’effet', type: 'date' }, { key: 'durationMonths', label: 'Durée (mois)', type: 'number' }],
    clauses: c => [
      ['Parties', `${v(c.d, 'counterparty')}, ci-après « le Bailleur », et ${c.business.name}, ${c.business.legalForm}, ci-après « le Preneur ».`],
      ['Désignation', `Locaux : ${v(c.d, 'premises')}, destinés à l’activité : ${c.business.activity}.`],
      ['Durée', `Bail consenti à compter du ${v(c.d, 'startDate')} pour ${v(c.d, 'durationMonths')} mois. Le Preneur bénéficie du droit au renouvellement dans les conditions des articles 123 et suivants de l’AUDCG.`],
      ['Loyer', `Loyer mensuel : ${money(c.d, 'rent')}, payable d’avance. Révision selon l’article 116 de l’AUDCG. Dépôt de garantie : ${money(c.d, 'deposit')}.`],
      ['Obligations', 'Le Bailleur délivre les locaux en bon état et assure les grosses réparations ; le Preneur paie le loyer et exploite les lieux conformément à leur destination.'],
      ['Enregistrement', `Le bail est enregistré auprès de l’administration fiscale. Droits indicatifs : ${(Number(c.d['rent'] || 0) * 12 * 0.025).toLocaleString('fr-FR')} FCFA (2,5 % des loyers annuels), plus 500 FCFA × 4 pages × 4 exemplaires de timbres, à confirmer.`],
      ...common(c),
    ],
  },
  {
    id: 'EMPLOYMENT', label: 'Contrat de travail (CDI / CDD)',
    legal: ['Loi n° 2015-532 du 20 juillet 2015 portant Code du travail ivoirien', 'Convention collective interprofessionnelle applicable'],
    fields: [{ key: 'counterparty', label: 'Salarié(e)' }, { key: 'jobTitle', label: 'Poste' }, { key: 'contractType', label: 'Type (CDI ou CDD)' }, { key: 'salary', label: 'Salaire brut mensuel (FCFA)', type: 'number' }, { key: 'startDate', label: 'Date d’embauche', type: 'date' }, { key: 'trialMonths', label: 'Période d’essai (mois)', type: 'number' }, { key: 'workplace', label: 'Lieu de travail' }],
    clauses: c => [
      ['Parties', `${c.business.name}, ${c.business.legalForm}, ci-après « l’Employeur », et ${v(c.d, 'counterparty')}, ci-après « le Salarié ».`],
      ['Engagement', `Le Salarié est engagé en ${v(c.d, 'contractType', 'CDI')} au poste de ${v(c.d, 'jobTitle')} à compter du ${v(c.d, 'startDate')}, à ${v(c.d, 'workplace', c.business.city)}.`],
      ['Période d’essai', `Période d’essai de ${v(c.d, 'trialMonths', '1')} mois, dans les limites fixées par le Code du travail et la convention collective selon la catégorie professionnelle.`],
      ['Rémunération', `Salaire brut mensuel : ${money(c.d, 'salary')}, qui ne peut être inférieur au SMIG ni au minimum conventionnel de la catégorie.`],
      ['Durée du travail et congés', 'Durée légale de 40 heures par semaine ; congés payés selon le Code du travail.'],
      ['Protection sociale', 'L’Employeur déclare le Salarié à la CNPS dès l’embauche.'],
      ...common(c),
    ],
  },
  {
    id: 'NDA', label: 'Accord de confidentialité',
    legal: ['Code civil applicable en Côte d’Ivoire', 'Loi n° 2013-450 (données personnelles)'],
    fields: [{ key: 'counterparty', label: 'Autre partie' }, { key: 'purpose', label: 'Projet concerné', type: 'area' }, { key: 'durationMonths', label: 'Durée de confidentialité (mois)', type: 'number' }],
    clauses: c => [
      ['Parties', `${c.business.name} et ${v(c.d, 'counterparty')}.`],
      ['Objet', `Protéger les informations échangées dans le cadre de : ${v(c.d, 'purpose')}.`],
      ['Engagements', 'Chaque partie n’utilise les informations confidentielles que pour le projet, ne les divulgue pas sans accord écrit, et les restitue ou détruit à première demande.'],
      ['Durée', `Obligations maintenues ${v(c.d, 'durationMonths', '24')} mois après la fin des échanges.`],
      ...common(c),
    ],
  },
  {
    id: 'SALE', label: 'Contrat de vente commerciale',
    legal: ['AUDCG (OHADA) art. 234 à 302 — vente commerciale'],
    fields: [{ key: 'counterparty', label: 'Acheteur' }, { key: 'goods', label: 'Marchandises (nature, quantité, qualité)', type: 'area' }, { key: 'price', label: 'Prix total (FCFA)', type: 'number' }, { key: 'deliveryDate', label: 'Date de livraison', type: 'date' }, { key: 'deliveryPlace', label: 'Lieu de livraison' }],
    clauses: c => [
      ['Parties', `${c.business.name}, « le Vendeur », et ${v(c.d, 'counterparty')}, « l’Acheteur ».`],
      ['Objet', `Vente de : ${v(c.d, 'goods')}.`],
      ['Prix', `Prix total : ${money(c.d, 'price')}, payable à la livraison sauf accord écrit contraire.`],
      ['Livraison', `Livraison le ${v(c.d, 'deliveryDate')} à ${v(c.d, 'deliveryPlace')}. Le transfert des risques intervient à la prise de livraison (AUDCG art. 277).`],
      ['Conformité', 'L’Acheteur examine les marchandises et dénonce tout défaut de conformité dans un délai raisonnable (AUDCG art. 258 et 259).'],
      ...common(c),
    ],
  },
];
export const koraTemplate = (id: unknown) => KORA_TEMPLATES.find(t => t.id === id);
export function koraMissing(t: KoraTemplate, d: Record<string, unknown>) {
  return t.fields.filter(f => d[f.key] === undefined || String(d[f.key]).trim() === '').map(f => f.label);
}
