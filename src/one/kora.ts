// Kora — automated contract drafts (browser-safe). Templates are drafts based on OHADA uniform acts
// and Ivorian law; each carries its legal references and requires professional review before signature.
import { leaseFees, fcfa } from './simulator';
export const KORA_VERSION = 'KORA-CI-OHADA-2026-2';
type Field = { key: string; label: string; type?: 'text' | 'number' | 'date' | 'area'; min?: number };
type Ctx = { business: { name: string; legalForm: string; city: string; activity: string }; d: Record<string, unknown> };
export type KoraTemplate = { id: string; label: string; legal: string[]; fields: Field[]; clauses: (c: Ctx) => [string, string][] };

// ISO dates (YYYY-MM-DD) are written out in French in the contract text (« 1 décembre 2026 »).
export const frDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(value)) : value;
const v = (d: Record<string, unknown>, k: string, fb = '…') => (d[k] === undefined || d[k] === '' ? fb : frDate(String(d[k])));
const money = (d: Record<string, unknown>, k: string) => fcfa(Number(d[k] || 0));
const common = (c: Ctx): [string, string][] => [
  ['Droit applicable et litiges', 'Le présent contrat est régi par le droit ivoirien et les Actes uniformes OHADA dans leur champ d’application. Les dispositions impératives propres à la matière restent applicables. Les parties recherchent d’abord une solution amiable ; à défaut, le litige relève de la juridiction légalement compétente. Un arbitrage ne peut être prévu que par un accord écrit valide pour la matière concernée.'],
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
      ['Enregistrement', `Le bail est enregistré auprès de l’administration fiscale. Estimation Sankofa : ${fcfa(leaseFees(Number(c.d['rent'] || 0)).total)}, comprenant ${fcfa(leaseFees(Number(c.d['rent'] || 0)).registration)} d’enregistrement (2,5 % des loyers annuels, minimum réglementaire 25 000 FCFA) et les timbres (500 FCFA × 4 pages × 4 exemplaires). Le montant applicable est confirmé lors du dépôt.`],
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

// Additional transactional models share only neutral obligations, not specialized formalities.
const commercialRefs = ['Code civil applicable en Côte d’Ivoire — contrats et obligations', 'AUDCG (OHADA) dans son champ d’application'];
const partyFields: Field[] = [{ key: 'counterparty', label: 'Autre partie' }, { key: 'counterpartyAddress', label: 'Adresse de l’autre partie' }];
const termFields: Field[] = [{ key: 'startDate', label: 'Date de début', type: 'date' }, { key: 'durationMonths', label: 'Durée (mois)', type: 'number', min: 1 }];
const parties = (c: Ctx): [string, string] => ['Parties', `${c.business.name}, ${c.business.legalForm}, ${c.business.city}, et ${v(c.d, 'counterparty')}, ${v(c.d, 'counterpartyAddress')}.`];
const term = (c: Ctx): [string, string] => ['Prise d’effet et durée', `À compter du ${v(c.d, 'startDate')}, pour ${v(c.d, 'durationMonths')} mois. Toute prolongation fait l’objet d’un accord écrit.`];
const ending: Section = ['Fin du contrat', 'Tout manquement est notifié par écrit. Les parties conviennent des mesures correctives et des modalités de fin dans le respect des dispositions impératives. Les sommes acquises et les obligations de confidentialité restent dues.'];
type Section = [string, string];
KORA_TEMPLATES.push(
  {
    id: 'SUBCONTRACT', label: 'Contrat de sous-traitance', legal: commercialRefs,
    fields: [...partyFields, { key: 'scope', label: 'Travaux et livrables', type: 'area' }, { key: 'acceptance', label: 'Critères de réception', type: 'area' }, { key: 'price', label: 'Prix (FCFA)', type: 'number', min: 1 }, { key: 'paymentTerms', label: 'Échéancier de paiement', type: 'area' }, ...termFields],
    clauses: c => [parties(c), ['Mission', v(c.d, 'scope')], ['Réception', v(c.d, 'acceptance')], ['Prix et échéancier', `${money(c.d, 'price')}. ${v(c.d, 'paymentTerms')}`], term(c), ['Responsabilités', 'Le sous-traitant demeure responsable de ses moyens et du respect des exigences contractuelles. Le contrat ne transfère pas les obligations réglementaires du donneur d’ordre. Les droits de propriété intellectuelle font l’objet d’un accord écrit distinct.'], ending, ...common(c)],
  },
  {
    id: 'DISTRIBUTION', label: 'Contrat de distribution', legal: commercialRefs,
    fields: [...partyFields, { key: 'goods', label: 'Produits distribués', type: 'area' }, { key: 'territory', label: 'Territoire' }, { key: 'exclusivity', label: 'Exclusivité (aucune ou périmètre précis)', type: 'area' }, { key: 'paymentTerms', label: 'Prix, commandes et paiement', type: 'area' }, ...termFields],
    clauses: c => [parties(c), ['Produits et territoire', `${v(c.d, 'goods')}. Territoire : ${v(c.d, 'territory')}.`], ['Exclusivité', v(c.d, 'exclusivity')], ['Commandes et règlement', v(c.d, 'paymentTerms')], term(c), ['Indépendance', 'Le distributeur agit pour son propre compte. Aucun pouvoir de représentation n’est conféré. Les autorisations sectorielles et règles de concurrence doivent être respectées.'], ending, ...common(c)],
  },
  {
    id: 'AGENCY', label: 'Contrat d’agence commerciale', legal: ['AUDCG (OHADA) — intermédiaires de commerce et agents commerciaux', ...commercialRefs],
    fields: [...partyFields, { key: 'scope', label: 'Mission et limites du mandat', type: 'area' }, { key: 'territory', label: 'Territoire' }, { key: 'commissionTerms', label: 'Commission et conditions de règlement', type: 'area' }, ...termFields],
    clauses: c => [parties(c), ['Mandat', v(c.d, 'scope')], ['Territoire', v(c.d, 'territory')], ['Rémunération', v(c.d, 'commissionTerms')], term(c), ['Obligations et fin de mandat', 'L’agent rend compte de son activité et agit loyalement dans les limites du mandat. Les préavis, commissions acquises et indemnités applicables restent régis par les dispositions impératives de l’AUDCG.'], ...common(c)],
  },
  {
    id: 'EQUIPMENT_LEASE', label: 'Location de matériel', legal: commercialRefs,
    fields: [...partyFields, { key: 'goods', label: 'Matériel et état initial', type: 'area' }, { key: 'rent', label: 'Loyer mensuel (FCFA)', type: 'number', min: 1 }, { key: 'deposit', label: 'Dépôt de garantie (FCFA)', type: 'number' }, { key: 'maintenance', label: 'Entretien, assurance et restitution', type: 'area' }, ...termFields],
    clauses: c => [parties(c), ['Matériel loué', v(c.d, 'goods')], ['Loyer et garantie', `${money(c.d, 'rent')} par mois ; garantie : ${money(c.d, 'deposit')}.`], term(c), ['Entretien et restitution', v(c.d, 'maintenance')], ['Usage', 'Le matériel ne peut être cédé ou sous-loué sans accord écrit. Un état contradictoire est établi à la remise et à la restitution.'], ending, ...common(c)],
  },
  {
    id: 'LOAN', label: 'Prêt entre entreprises / reconnaissance de dette', legal: commercialRefs,
    fields: [...partyFields, { key: 'price', label: 'Somme prêtée (FCFA)', type: 'number', min: 1 }, { key: 'startDate', label: 'Date de mise à disposition', type: 'date' }, { key: 'endDate', label: 'Échéance finale', type: 'date' }, { key: 'paymentTerms', label: 'Remboursements et intérêts convenus (ou sans intérêts)', type: 'area' }],
    clauses: c => [parties(c), ['Somme et versement', `Montant : ${money(c.d, 'price')}, mis à disposition le ${v(c.d, 'startDate')}. La réception des fonds doit être justifiée.`], ['Remboursement', `${v(c.d, 'paymentTerms')}. Échéance finale : ${v(c.d, 'endDate')}.`], ['Limites', 'Aucune sûreté n’est constituée par ce document. Les intérêts doivent respecter les limites légales et les activités de crédit réglementées ; aucun taux légal n’est présumé.'], ...common(c)],
  },
  {
    id: 'PARTNERSHIP', label: 'Convention de partenariat', legal: commercialRefs,
    fields: [...partyFields, { key: 'purpose', label: 'Projet commun', type: 'area' }, { key: 'obligations', label: 'Contributions et responsabilités de chaque partie', type: 'area' }, { key: 'paymentTerms', label: 'Répartition des coûts et revenus', type: 'area' }, ...termFields],
    clauses: c => [parties(c), ['Projet', v(c.d, 'purpose')], ['Contributions', v(c.d, 'obligations')], ['Organisation financière', v(c.d, 'paymentTerms')], term(c), ['Indépendance', 'Cette convention ne constitue pas, à elle seule, une société ni un pouvoir de représentation. Les droits sur les résultats sont précisés par écrit.'], ending, ...common(c)],
  },
  {
    id: 'MANDATE', label: 'Mandat / procuration', legal: commercialRefs,
    fields: [...partyFields, { key: 'scope', label: 'Actes autorisés et limites du mandat', type: 'area' }, { key: 'paymentTerms', label: 'Rémunération et frais (ou mandat gratuit)', type: 'area' }, ...termFields],
    clauses: c => [parties(c), ['Pouvoirs confiés', v(c.d, 'scope')], term(c), ['Frais et rémunération', v(c.d, 'paymentTerms')], ['Compte rendu et révocation', 'Le mandataire rend compte et conserve les justificatifs. Le mandat peut être révoqué dans les conditions du droit applicable. Les actes soumis à une forme spéciale nécessitent une procuration conforme à cette forme.'], ...common(c)],
  },
  {
    id: 'CUSTOM', label: 'Autre contrat — rédaction personnalisée', legal: commercialRefs,
    fields: [...partyFields, { key: 'contractName', label: 'Type et intitulé du contrat' }, { key: 'scope', label: 'Objet du contrat', type: 'area' }, { key: 'obligations', label: 'Obligations de chaque partie', type: 'area' }, { key: 'paymentTerms', label: 'Conditions financières (ou gratuité)', type: 'area' }, { key: 'specialTerms', label: 'Clauses particulières et conditions de fin', type: 'area' }, ...termFields],
    clauses: c => [parties(c), ['Nature du contrat', v(c.d, 'contractName')], ['Objet', v(c.d, 'scope')], ['Obligations', v(c.d, 'obligations')], ['Conditions financières', v(c.d, 'paymentTerms')], term(c), ['Conditions particulières', v(c.d, 'specialTerms')], ['Formalités spécifiques', 'Ce projet doit être adapté à la matière concernée. Il ne remplace pas un acte notarié, une autorisation administrative ou les formalités d’une opération réglementée.'], ...common(c)],
  },
);
export const koraTemplate = (id: unknown) => KORA_TEMPLATES.find(t => t.id === id);
export function koraMissing(t: KoraTemplate, d: Record<string, unknown>) {
  return t.fields.filter(f => d[f.key] === undefined || String(d[f.key]).trim() === '').map(f => f.label);
}

/** Authoritative value checks; incomplete drafts remain editable until submission. */
export function contractError(d: Record<string, unknown>, complete = false): string {
  const t = koraTemplate(d['template']);
  if (!t) return 'Choisis un modèle de contrat valide.';
  if (complete) { const missing = koraMissing(t, d); if (missing.length) return `Complète : ${missing.join(', ')}.`; }
  for (const f of t.fields) {
    const value = d[f.key];
    if (value === undefined || value === '') continue;
    if (f.type === 'number' && (typeof value !== 'number' || !Number.isSafeInteger(value) || value < (f.min ?? 0) || value > 1e12)) return `${f.label} : nombre entier invalide.`;
    if (f.type === 'date' && (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) return `${f.label} : date invalide.`;
  }
  if (d['startDate'] && d['endDate'] && String(d['endDate']) < String(d['startDate'])) return 'La date de fin doit suivre la date de début.';
  if (t.id === 'EMPLOYMENT' && d['contractType'] && !['CDI', 'CDD'].includes(String(d['contractType']))) return 'Choisis CDI ou CDD.';
  return '';
}
