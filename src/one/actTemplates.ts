// Lot C1 : modèles d'actes à valider par un juriste local de Legalis Africa avant tout usage pour de vrais clients.
// Un modèle = un pays × un type de modification ; son empreinte couvre la version du socle et le texte de chaque variante
// d'exemple (formes, modes, cas). Toute modification du texte change l'empreinte : la validation précédente ne vaut plus.
// Module pur, partagé par l'espace Relecture (lecture des variantes) et le serveur (contrôle avant de produire des actes).
import { ACTS_BASIS, actsFor, type ActDoc } from './corporateActs';
import { NATIONAL_LAW, autoActsCountry } from './nationalLaw';
import { answersFor, CHANGE_LABEL, openTypesFor, type ChangeAnswers, type ChangeType } from './corporateChange';
import { sha256Hex } from './hash';
import { checklistFor } from './actChecklist';
import { GLOBAL_ACTS_BASIS, isGlobalChangeCountry } from './corporateGlobal';
import { findCountry } from './countrySearch';

const DAY = '2026-11-16';
const RCCM = 'RCCM-EXEMPLE-0001';
const CITY = 'Ville du siège';
type Variant = { label: string; legalForm: 'SARL' | 'SARLU'; input: Record<string, unknown> };

const VARIANTS: Partial<Record<ChangeType, Variant[]>> = {
  SIEGE: [
    { label: 'SARL · même ville (décision du gérant)', legalForm: 'SARL', input: { sameCountry: true, rccm: RCCM, currentAddress: 'Ancienne adresse, lot 1', newAddress: 'Nouvelle adresse, lot 2', newCity: CITY, effectiveDate: '2026-12-01', premises: 'LEASE' } },
    { label: 'SARL · autre ville (décision des associés)', legalForm: 'SARL', input: { sameCountry: true, rccm: RCCM, currentAddress: 'Ancienne adresse, lot 1', newAddress: 'Nouvelle adresse, lot 2', newCity: 'Autre ville', effectiveDate: '2026-12-01', premises: 'OWNED' } },
    { label: 'SARLU · autre ville', legalForm: 'SARLU', input: { sameCountry: true, rccm: RCCM, currentAddress: 'Ancienne adresse, lot 1', newAddress: 'Nouvelle adresse, lot 2', newCity: 'Autre ville', effectiveDate: '2026-12-01', premises: 'DOMICILIATION' } },
  ],
  GERANT: [
    { label: 'SARL · démission, gérant dans les statuts', legalForm: 'SARL', input: { rccm: RCCM, mode: 'REPLACE', outgoingName: 'Ancien Gérant', departure: 'RESIGNATION', firstName: 'Nouveau', lastName: 'Gérant', birthDate: '1985-05-05', birthPlace: 'Lieu de naissance', nationality: 'CI', address: 'Adresse du gérant', idType: 'CNI', idNumber: 'ID000001', isAssociate: false, inStatutes: 'YES', effectiveDate: '2026-12-01' } },
    { label: 'SARL · révocation', legalForm: 'SARL', input: { rccm: RCCM, mode: 'REPLACE', outgoingName: 'Ancien Gérant', departure: 'REVOCATION', firstName: 'Nouveau', lastName: 'Gérant', birthDate: '1985-05-05', birthPlace: 'Lieu de naissance', nationality: 'CI', address: 'Adresse du gérant', idType: 'PASSPORT', idNumber: 'ID000001', isAssociate: true, inStatutes: 'NO', effectiveDate: '2026-12-01' } },
    { label: 'SARL · ajout d’un co-gérant', legalForm: 'SARL', input: { rccm: RCCM, mode: 'ADD', firstName: 'Nouveau', lastName: 'Cogérant', birthDate: '1985-05-05', birthPlace: 'Lieu de naissance', nationality: 'CI', address: 'Adresse du gérant', idType: 'CNI', idNumber: 'ID000001', isAssociate: false, inStatutes: 'UNKNOWN', effectiveDate: '2026-12-01' } },
    { label: 'SARLU · fin de mandat', legalForm: 'SARLU', input: { rccm: RCCM, mode: 'REPLACE', outgoingName: 'Ancien Gérant', departure: 'END_OF_TERM', firstName: 'Nouveau', lastName: 'Gérant', birthDate: '1985-05-05', birthPlace: 'Lieu de naissance', nationality: 'CI', address: 'Adresse du gérant', idType: 'CNI', idNumber: 'ID000001', isAssociate: false, inStatutes: 'YES', effectiveDate: '2026-12-01' } },
  ],
  CAPITAL: [
    { label: 'SARL · apport en argent, 50 % versés', legalForm: 'SARL', input: { mode: 'CASH', rccm: RCCM, currentCapital: '1000000', currentParts: '100', amount: '500000', effectiveDate: '2026-12-01', subscribers: [{ name: 'Associé A', parts: '30', isAssociate: true }, { name: 'Nouvel associé B', parts: '20', isAssociate: false }], paidPercent: '50', depositary: 'Banque dépositaire' } },
    { label: 'SARLU · apport en argent d’un nouvel associé', legalForm: 'SARLU', input: { mode: 'CASH', rccm: RCCM, currentCapital: '1000000', currentParts: '100', amount: '200000', effectiveDate: '2026-12-01', subscribers: [{ name: 'Nouvel associé B', parts: '20', isAssociate: false }], paidPercent: '100', depositary: 'Notaire dépositaire' } },
    { label: 'SARL · bien apporté au-delà de 5 000 000 FCFA', legalForm: 'SARL', input: { mode: 'IN_KIND', rccm: RCCM, currentCapital: '1000000', currentParts: '100', amount: '6000000', effectiveDate: '2026-12-01', subscribers: [{ name: 'Associé A', parts: '600', isAssociate: true, contribution: 'Un véhicule utilitaire' }], commissaire: 'Commissaire aux apports' } },
    { label: 'SARL · bien apporté jusqu’à 5 000 000 FCFA', legalForm: 'SARL', input: { mode: 'IN_KIND', rccm: RCCM, currentCapital: '1000000', currentParts: '100', amount: '500000', effectiveDate: '2026-12-01', subscribers: [{ name: 'Associé A', parts: '50', isAssociate: true, contribution: 'Du matériel informatique' }] } },
    { label: 'SARL · réserves incorporées', legalForm: 'SARL', input: { mode: 'RESERVES', rccm: RCCM, currentCapital: '1000000', currentParts: '100', amount: '500000', effectiveDate: '2026-12-01', reserveSource: 'RESERVES' } },
  ],
  CESSION: [
    { label: 'SARL · vente à une personne extérieure', legalForm: 'SARL', input: { buyerKind: 'THIRD', rccm: RCCM, totalParts: '100', nominal: '10000', statutesClause: 'NONE', sellerName: 'Associé vendeur', sellerParts: '40', buyerName: 'Acheteur extérieur', partsSold: '20', price: '300000', paymentTerms: 'PAID', effectiveDate: '2026-12-01' } },
    { label: 'SARL · vente à un autre associé', legalForm: 'SARL', input: { buyerKind: 'ASSOCIATE', rccm: RCCM, totalParts: '100', nominal: '10000', statutesClause: 'UNKNOWN', sellerName: 'Associé vendeur', sellerParts: '40', buyerName: 'Associé acheteur', buyerParts: '10', partsSold: '40', price: '450000', paymentTerms: 'LATER', effectiveDate: '2026-12-01' } },
    { label: 'SARL · vente en famille', legalForm: 'SARL', input: { buyerKind: 'FAMILY', rccm: RCCM, totalParts: '100', nominal: '10000', statutesClause: 'YES', sellerName: 'Associé vendeur', sellerParts: '40', buyerName: 'Enfant du vendeur', partsSold: '10', price: '100000', paymentTerms: 'PAID', effectiveDate: '2026-12-01' } },
    { label: 'SARLU · l’associé unique vend une partie de ses parts', legalForm: 'SARLU', input: { buyerKind: 'THIRD', rccm: RCCM, totalParts: '100', nominal: '10000', statutesClause: 'NONE', sellerName: 'Associé unique', sellerParts: '100', buyerName: 'Acheteur extérieur', partsSold: '30', price: '450000', paymentTerms: 'LATER', effectiveDate: '2026-12-01' } },
    { label: 'SARLU · l’associé unique vend toutes ses parts', legalForm: 'SARLU', input: { buyerKind: 'THIRD', rccm: RCCM, totalParts: '100', nominal: '10000', statutesClause: 'NONE', sellerName: 'Associé unique', sellerParts: '100', buyerName: 'Acheteur extérieur', partsSold: '100', price: '1500000', paymentTerms: 'PAID', effectiveDate: '2026-12-01' } },
  ],
  ACTIVITE: [
    { label: 'SARL · activité remplacée, sans autorisation', legalForm: 'SARL', input: { mode: 'REPLACE', rccm: RCCM, currentActivity: 'Commerce général', newActivity: 'Conseil et formation en gestion des entreprises', regulated: 'NO', effectiveDate: '2026-12-01' } },
    { label: 'SARL · activité ajoutée, réglementée', legalForm: 'SARL', input: { mode: 'ADD', rccm: RCCM, currentActivity: 'Commerce général', newActivity: 'Transport de marchandises par route', regulated: 'YES', effectiveDate: '2026-12-01' } },
    { label: 'SARLU · activité ajoutée, autorisation à vérifier', legalForm: 'SARLU', input: { mode: 'ADD', rccm: RCCM, currentActivity: 'Commerce général', newActivity: 'Vente de produits cosmétiques', regulated: 'UNKNOWN', effectiveDate: '2026-12-01' } },
  ],
  REDUCTION: [
    { label: 'SARL · pertes effacées, valeur des parts baissée', legalForm: 'SARL', input: { cause: 'LOSSES', method: 'NOMINAL', rccm: RCCM, currentCapital: '2000000', currentParts: '100', amount: '500000', lossesAmount: '800000', accountsDate: '2026-06-30', hasAuditor: false, effectiveDate: '2026-12-01' } },
    { label: 'SARL · pertes effacées, parts annulées', legalForm: 'SARL', input: { cause: 'LOSSES', method: 'PARTS', rccm: RCCM, currentCapital: '2000000', currentParts: '200', amount: '400000', lossesAmount: '400000', accountsDate: '2026-06-30', hasAuditor: false, effectiveDate: '2026-12-01' } },
    { label: 'SARL · argent rendu, parts rachetées et annulées, commissaire aux comptes', legalForm: 'SARL', input: { cause: 'REFUND', method: 'PARTS', rccm: RCCM, currentCapital: '5000000', currentParts: '500', amount: '1000000', hasAuditor: true, effectiveDate: '2026-12-01' } },
    { label: 'SARLU · argent rendu, valeur des parts baissée', legalForm: 'SARLU', input: { cause: 'REFUND', method: 'NOMINAL', rccm: RCCM, currentCapital: '3000000', currentParts: '100', amount: '1000000', hasAuditor: false, effectiveDate: '2026-12-01' } },
  ],
  DISSOLUTION: [
    { label: 'SARL · liquidation, liquidateur associé sans rémunération', legalForm: 'SARL', input: { canPayDebts: true, reason: 'STOPPED', rccm: RCCM, liquidatorName: 'Associé liquidateur', liquidatorAddress: 'Adresse du liquidateur', liquidatorIsAssociate: true, liquidatorPaid: false, correspondence: 'Adresse du siège de la liquidation', hasAuditor: false, effectiveDate: '2026-12-01' } },
    { label: 'SARL · pertes, liquidateur extérieur rémunéré, commissaire aux comptes', legalForm: 'SARL', input: { canPayDebts: true, reason: 'LOSSES', rccm: RCCM, liquidatorName: 'Liquidateur extérieur', liquidatorAddress: 'Adresse du liquidateur', liquidatorIsAssociate: false, liquidatorPaid: true, liquidatorFee: '500000', correspondence: 'Adresse du siège de la liquidation', hasAuditor: true, effectiveDate: '2026-12-01' } },
    { label: 'SARLU · associé unique personne : liquidation', legalForm: 'SARLU', input: { canPayDebts: true, reason: 'DONE', soleOwner: 'PERSON', rccm: RCCM, liquidatorName: 'Associé unique', liquidatorAddress: 'Adresse du liquidateur', liquidatorIsAssociate: true, liquidatorPaid: false, correspondence: 'Adresse du siège de la liquidation', hasAuditor: false, effectiveDate: '2026-12-01' } },
    { label: 'SARLU · associé unique société : transmission du patrimoine sans liquidation', legalForm: 'SARLU', input: { canPayDebts: true, reason: 'STOPPED', soleOwner: 'COMPANY', rccm: RCCM, ownerName: 'SOCIÉTÉ MÈRE EXEMPLE', hasAuditor: false, effectiveDate: '2026-12-01' } },
  ],
  CLOTURE: [
    { label: 'SARL · il reste de l’argent à partager', legalForm: 'SARL', input: { dissolution: { date: '2026-06-01', transfer: false, liquidatorName: 'Associé liquidateur', ownerName: null, rccm: RCCM }, rccm: RCCM, outcome: 'BALANCE', balance: '2500000', accountsDate: '2026-11-10', closingDate: '2026-11-14' } },
    { label: 'SARL · rien à partager', legalForm: 'SARL', input: { dissolution: { date: '2026-06-01', transfer: false, liquidatorName: 'Liquidateur extérieur', ownerName: null, rccm: RCCM }, rccm: RCCM, outcome: 'NONE', accountsDate: '2026-11-10', closingDate: '2026-11-14' } },
    { label: 'SARLU · associé unique personne, il reste de l’argent', legalForm: 'SARLU', input: { dissolution: { date: '2026-06-01', transfer: false, liquidatorName: 'Associé unique', ownerName: null, rccm: RCCM }, rccm: RCCM, outcome: 'BALANCE', balance: '800000', accountsDate: '2026-11-10', closingDate: '2026-11-14' } },
    { label: 'SARLU · associé unique société : radiation après transmission', legalForm: 'SARLU', input: { dissolution: { date: '2026-06-01', transfer: true, liquidatorName: null, ownerName: 'SOCIÉTÉ MÈRE EXEMPLE', rccm: RCCM }, rccm: RCCM, oppositions: 'NONE', closingDate: '2026-07-15' } },
  ],
  NOM: [
    { label: 'SARL · nouveau nom avec sigle, nom déjà vérifié', legalForm: 'SARL', input: { rccm: RCCM, currentName: 'SOCIÉTÉ EXEMPLE', newName: 'NOUVEAU NOM EXEMPLE', acronym: 'NNE', nameChecked: 'YES', effectiveDate: '2026-12-01' } },
    { label: 'SARLU · nouveau nom sans sigle, nom à vérifier', legalForm: 'SARLU', input: { rccm: RCCM, currentName: 'SOCIÉTÉ EXEMPLE', newName: 'NOUVEAU NOM EXEMPLE', nameChecked: 'NO', effectiveDate: '2026-12-01' } },
  ],
};

export type TemplateVariant = { label: string; acts: ActDoc[] };
/** Variantes d'exemple d'un modèle (pays × type), rendues par le même code que les vrais actes. */
export function templateVariants(country: string, type: ChangeType): TemplateVariant[] {
  const national = !autoActsCountry(country) && isGlobalChangeCountry(country);
  if (!autoActsCountry(country) && !national) return [];
  // Outside OHADA the national private company form is the only one opened (internal code SARL).
  return (VARIANTS[type] ?? []).filter(v => !national || v.legalForm === 'SARL').map(v => {
    const parsed = answersFor(type, type === 'GERANT' ? { ...v.input, nationality: country } : v.input, DAY, v.legalForm);
    if ('error' in parsed) throw new Error(`template sample ${type}/${v.label}: ${parsed.error}`);
    return { label: national ? v.label.replace(/^SARL · /, 'Société · ').replace(/\s*\([^)]*\)$/, '') : v.label, acts: actsFor(type, parsed.value as ChangeAnswers, { name: 'SOCIÉTÉ EXEMPLE', legalForm: v.legalForm, country, city: CITY }) };
  });
}
/** Empreinte SHA-256 du modèle : version du socle + texte de chaque variante + liste de contrôle du juriste. */
export async function templateFingerprint(country: string, type: ChangeType): Promise<string> {
  return sha256Hex(new TextEncoder().encode(JSON.stringify({ basis: autoActsCountry(country) ? ACTS_BASIS : GLOBAL_ACTS_BASIS, country, type, variants: templateVariants(country, type), checklist: checklistFor(country, type) })));
}
export type TemplateKey = { country: string; type: ChangeType; label: string };
/** Modèles à valider pour une liste de pays (États OHADA seulement, types ouverts). */
export function templatesFor(countries: readonly string[]): TemplateKey[] {
  return countries.filter(c => autoActsCountry(c) || isGlobalChangeCountry(c)).flatMap(country => openTypesFor(country).map(type => ({ country, type, label: `${CHANGE_LABEL[type]} · ${NATIONAL_LAW[country]?.name ?? findCountry(country)?.names.fr ?? country}` })));
}
export type ValidationRow = { country: string; changeType: string; fingerprint: string; decision: 'APPROVED' | 'CHANGES_REQUESTED'; reviewerName: string; comment: string; createdAt: string };
/** État d'un modèle : seule la dernière décision sur l'empreinte actuelle compte. */
export function templateStatus(rows: readonly ValidationRow[], country: string, type: ChangeType, fingerprint: string): { validated: boolean; last: ValidationRow | null } {
  const last = rows.filter(r => r.country === country && r.changeType === type && r.fingerprint === fingerprint).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
  return { validated: last?.decision === 'APPROVED', last };
}
